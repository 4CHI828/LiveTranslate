package com.chi828.livetranslate;

import android.Manifest;
import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * App 畫面和懸浮視窗共用的系統功能：麥克風、朗讀、網路、檔案、剪貼簿。
 * 畫面和流程都在 assets 的網頁裡，網頁用 N.xxx() 呼叫這裡，這裡用 ev(類型, 資料) 回報。
 */
class Core extends ContextWrapper implements RecognitionListener {
    static final String GOOGLE_TTS = "com.google.android.tts";
    private static final String GOOGLE_APP = "com.google.android.googlequicksearchbox";

    final ExecutorService net = Executors.newFixedThreadPool(4);
    final Handler handler = new Handler(Looper.getMainLooper());
    final Models models;
    private Cue cue;
    WebView web;
    private final AudioManager audio;
    private SpeechRecognizer sr, packSr;
    private ComponentName srService, packService;
    private String ttsEngine;
    private TextToSpeech tts;
    private boolean ttsReady, muted, listening;
    private long lastLevel;
    private String checked;
    boolean keepSound; // 字幕用麥克風聽影片時，不能把影片靜音

    /** broken：網頁的程序被系統關掉時要做的事，這個 WebView 已經不能用了。 */
    Core(Context base, String page, final Runnable broken) {
        super(base);
        audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        models = Models.get(this);
        models.join(this);
        Log.watch(this);
        web = new WebView(base);
        web.setBackgroundColor(0);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return true; // 這個畫面只載入 App 自己的檔案
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                log("畫面被系統關掉" + (d.didCrash() ? "（當掉）" : "（記憶體不足）"));
                stopCue();
                broken.run();
                return true; // 不處理的話，整個 App 會跟著關閉
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return "appassets.androidplatform.net".equals(req.getUrl().getHost()) ? localFile(req.getUrl().getPath()) : null;
            }
        });
        web.addJavascriptInterface(new Bridge(), "N");
        startTts();
        web.loadUrl("file:///android_asset/" + page);
    }

    void log(String s) {
        Log.add(this, s);
    }

    void runOnUiThread(Runnable r) {
        if (Looper.myLooper() == Looper.getMainLooper()) r.run();
        else handler.post(r);
    }

    /** 剛裝好 Google 的語音時換過去。 */
    void refreshTts() {
        if (ttsEngine == null && installed(GOOGLE_TTS)) {
            tts.shutdown();
            startTts();
        }
    }

    void shutdown() {
        models.leave(this);
        stopCue();
        unlisten();
        dropRecognizer();
        if (packSr != null) packSr.destroy();
        tts.shutdown();
        net.shutdownNow();
        web.destroy();
        web = null;
    }

    /** 紀錄裡保留的照片；放在不會被系統備份到雲端的資料夾。 */
    private File photos() {
        return new File(getNoBackupFilesDir(), "photos");
    }

    /** 把剛拍的照片留下來；不在 alive（逗號分隔的編號）裡的舊照片一起刪掉。id 空白代表只清理。 */
    synchronized void keepPhoto(String id, String alive) {
        File dir = photos();
        dir.mkdirs();
        Set<String> keep = new HashSet<>(Arrays.asList(alive.split(",")));
        if (id.matches("\\d+")) try {
            copy(new FileInputStream(new File(getCacheDir(), "photo.jpg")), new FileOutputStream(new File(dir, id + ".jpg")));
            keep.add(id);
        } catch (IOException e) {
            log("照片沒有留下來：" + e.getMessage());
        }
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) if (!keep.contains(f.getName().replace(".jpg", ""))) f.delete();
    }

    /** 模型和照片太大，不能直接塞進網頁，改由這裡以固定網址提供。 */
    WebResourceResponse localFile(String path) {
        String type = path.endsWith("js") ? "text/javascript" : path.endsWith(".wasm") ? "application/wasm" : path.endsWith(".jpg") ? "image/jpeg"
                : path.endsWith(".txt") ? "text/plain" : "application/octet-stream";
        try {
            InputStream in = path.equals("/doc.bin") ? new FileInputStream(new File(getCacheDir(), "doc.bin"))
                    : path.equals("/photo.jpg") ? new FileInputStream(new File(getCacheDir(), "photo.jpg"))
                    : path.matches("/photos/\\d+\\.jpg") ? new FileInputStream(new File(photos(), path.substring(8)))
                    : path.startsWith("/model/") && !path.contains("..") ? new FileInputStream(new File(Models.dir(this), path.substring(7)))
                    : getAssets().open(path.substring(1));
            return new WebResourceResponse(type, path.endsWith(".txt") || path.endsWith("js") ? "UTF-8" : null, 200, "OK",
                    Collections.singletonMap("Access-Control-Allow-Origin", "*"), in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    boolean installed(String pkg) {
        try {
            return getPackageManager().getApplicationInfo(pkg, 0).enabled;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private final BlockingQueue<String> spokenFile = new ArrayBlockingQueue<>(1);

    private boolean fileDone(String id, String bad) {
        if (!"test".equals(id)) return false;
        spokenFile.offer(bad == null ? "" : bad);
        return true;
    }

    /** 把一句話唸成檔案，等它做完。成功回傳 null，失敗回傳原因。不能在主執行緒呼叫。 */
    String speakToFile(String text, String locale, File f) throws InterruptedException {
        if (!ttsReady) return "朗讀引擎沒有啟動";
        if (tts.setLanguage(Locale.forLanguageTag(locale)) < TextToSpeech.LANG_AVAILABLE) return "沒有中文語音，到「語音套件」下載";
        tts.setSpeechRate(1);
        spokenFile.clear();
        if (tts.synthesizeToFile(text, null, f, "test") != TextToSpeech.SUCCESS) return "唸不出來";
        String bad = spokenFile.poll(20, TimeUnit.SECONDS);
        return bad == null ? "等太久沒有回應" : bad.isEmpty() ? null : bad;
    }

    void startTts() {
        ttsEngine = installed(GOOGLE_TTS) ? GOOGLE_TTS : null;
        ttsReady = false;
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                ttsReady = status == TextToSpeech.SUCCESS;
                log("朗讀引擎 " + (ttsEngine == null ? "系統預設" : ttsEngine) + (ttsReady ? " 就緒" : " 啟動失敗 " + status));
                sendVoices();
                sendCheck();
            }
        }, ttsEngine);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { if (!fileDone(id, null)) emit("spoken", null); }
            @Override public void onError(String id) { if (!fileDone(id, "唸不出來")) emit("spoken", null); }
        });
    }

    /** 把事件交給網頁。data 可以是 null、數字或文字。 */
    void emit(String type, Object data) {
        js("window.ev&&ev('" + type + "'," + (data instanceof String ? JSONObject.quote((String) data) : String.valueOf(data)) + ")");
    }

    void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(code, null);
            }
        });
    }

    // ---- 語音辨識 ----

    /** 小米內建的辨識服務多半只懂中文，所以優先找 Google 的。 */
    private List<ComponentName> recognizers(String... order) {
        List<ComponentName> found = new ArrayList<>();
        List<ResolveInfo> all = getPackageManager().queryIntentServices(new Intent("android.speech.RecognitionService"), 0);
        for (String pkg : order)
            for (ResolveInfo r : all)
                if (r.serviceInfo.packageName.equals(pkg)) found.add(new ComponentName(pkg, r.serviceInfo.name));
        return found;
    }

    /** 手機上所有的語音辨識服務，寫進紀錄用。 */
    private String services() {
        StringBuilder s = new StringBuilder();
        for (ResolveInfo r : getPackageManager().queryIntentServices(new Intent("android.speech.RecognitionService"), 0)) s.append(r.serviceInfo.packageName).append(' ');
        return s.length() == 0 ? "（一個都沒有）" : s.toString().trim();
    }

    /** 代表「裝置內建的離線辨識」，不是真的套件。有些手機用套件名稱查不到語言，要從這裡查。 */
    private static final ComponentName ON_DEVICE = new ComponentName("裝置內建辨識", "on-device");

    private boolean hasOnDevice() {
        return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this);
    }

    private SpeechRecognizer create(ComponentName c) {
        if (c == null) return SpeechRecognizer.createSpeechRecognizer(this);
        return c.equals(ON_DEVICE) ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this) : SpeechRecognizer.createSpeechRecognizer(this, c);
    }

    private ComponentName recognizer() {
        List<ComponentName> l = recognizers(GOOGLE_APP, GOOGLE_TTS, "com.google.android.as");
        return l.isEmpty() ? null : l.get(0);
    }

    void listen(String locale, boolean pack) {
        ComponentName c = pack && packService != null ? packService : recognizer();
        if (sr != null && c != null && !c.equals(srService)) dropRecognizer();
        if (sr == null) {
            if (c == null && !SpeechRecognizer.isRecognitionAvailable(this)) {
                emit("err", "none");
                return;
            }
            sr = create(c);
            sr.setRecognitionListener(this);
            srService = c;
        }
        // 每句重新開始聽時系統會「叮」一聲，連續聽會很吵；手機正在播放聲音時就不關
        if (!muted && !keepSound && !audio.isMusicActive()) mute(true);
        listening = true;
        loudest = -99;
        partials = 0;
        log("聽 " + locale + " 用 " + (srService == null ? "系統預設" : srService.getPackageName()) + (pack ? "（離線套件）" : ""));
        sr.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, locale)
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName())
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, pack)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1));
    }

    void unlisten() {
        if (listening) log("停止聽，還沒有結果，最大音量 " + Math.round(loudest) + " dB，" + (partials > 0 ? "有" : "沒有") + "聽到字");
        listening = false;
        if (sr != null) sr.cancel();
        mute(false);
    }

    private void mute(boolean on) {
        if (on == muted) return;
        muted = on;
        try {
            audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, on ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE, 0);
        } catch (SecurityException e) {
            muted = false; // 勿擾模式不給改音量，不影響辨識
        }
    }

    private static String first(Bundle b) {
        ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0);
    }

    private float loudest; // 這兩個只給運作紀錄看
    private int partials;

    @Override
    public void onPartialResults(Bundle b) {
        if (!listening) return;
        if (!first(b).isEmpty()) partials++;
        emit("partial", first(b));
    }

    @Override
    public void onResults(Bundle b) {
        if (!listening) return;
        listening = false;
        log("聽到 " + first(b).length() + " 字");
        emit("final", first(b));
    }

    @Override
    public void onError(int code) {
        if (!listening) return;
        listening = false;
        log("語音辨識代碼 " + code);
        if (code != SpeechRecognizer.ERROR_NO_MATCH && code != SpeechRecognizer.ERROR_SPEECH_TIMEOUT) dropRecognizer();
        emit("err", code);
    }

    /** 出錯後換一個新的，舊的常常會卡在「忙碌中」。 */
    private void dropRecognizer() {
        if (sr != null) sr.destroy();
        sr = null;
    }

    @Override
    public void onRmsChanged(float db) {
        loudest = Math.max(loudest, db);
        long now = System.currentTimeMillis();
        if (!listening || now - lastLevel < 100) return;
        lastLevel = now;
        emit("level", Math.max(0f, Math.min(1f, (db + 2) / 12)));
    }

    @Override public void onReadyForSpeech(Bundle b) { }
    @Override public void onBeginningOfSpeech() { }
    @Override public void onBufferReceived(byte[] b) { }
    @Override public void onEndOfSpeech() { }
    @Override public void onEvent(int t, Bundle b) { }

    // ---- 語音套件（Android 13 以上） ----

    private final Executor main = new Executor() {
        @Override
        public void execute(Runnable r) {
            runOnUiThread(r);
        }
    };

    /** 查哪些語言的辨識套件已安裝、可下載。編譯用的 SDK 較舊，Android 13 的新功能用反射呼叫。 */
    private void sendPacks() {
        if (Build.VERSION.SDK_INT < 33) {
            log("語音套件：Android 13 以下不支援查詢");
            emit("asr", error(14));
            return;
        }
        if (packSr != null) askPacks(packSr, packService, new ArrayList<ComponentName>());
        else {
            List<ComponentName> l = recognizers(GOOGLE_TTS, "com.google.android.as", GOOGLE_APP);
            if (hasOnDevice()) l.add(ON_DEVICE);
            nextPack(l);
        }
    }

    private void nextPack(List<ComponentName> left) {
        if (left.isEmpty()) {
            log("語音套件：沒有服務可以查詢，手機上的辨識服務有 " + services() + "，裝置內建辨識" + (hasOnDevice() ? "有" : "沒有"));
            emit("asr", error(14));
            return;
        }
        ComponentName c = left.remove(0);
        SpeechRecognizer r;
        try {
            r = create(c);
        } catch (RuntimeException e) { // 系統說有、實際上建不起來
            log("語音套件：" + c.getPackageName() + " " + e);
            nextPack(left);
            return;
        }
        askPacks(r, c, left);
    }

    private void askPacks(final SpeechRecognizer r, final ComponentName c, final List<ComponentName> left) {
        final boolean[] done = {false};
        final Runnable failed = new Runnable() {
            @Override
            public void run() {
                if (done[0] || web == null) return;
                done[0] = true;
                log("語音套件：" + c.getPackageName() + " 不能用，換下一個");
                r.destroy();
                if (r == packSr) packSr = null;
                nextPack(left);
            }
        };
        web.postDelayed(failed, 6000); // 有些服務不會回應
        try {
            Class<?> cb = Class.forName("android.speech.RecognitionSupportCallback");
            Object listener = proxy(cb, new Callback() {
                @Override
                public void on(String method, Object arg) throws Exception {
                    if (!method.equals("onSupportResult")) {
                        log("語音套件：" + c.getPackageName() + " 回應代碼 " + arg);
                        failed.run();
                        return;
                    }
                    if (done[0]) return;
                    JSONObject o = new JSONObject();
                    int local = 0;
                    for (String k : new String[]{"Installed", "Pending", "Supported"}) {
                        List<?> l = (List<?>) arg.getClass().getMethod("get" + k + "OnDeviceLanguages").invoke(arg);
                        local += l.size();
                        o.put(k.toLowerCase(Locale.ROOT), new JSONArray(l));
                    }
                    o.put("online", new JSONArray((List<?>) arg.getClass().getMethod("getOnlineLanguages").invoke(arg)));
                    if (local == 0 && !left.isEmpty()) {
                        failed.run();
                        return;
                    }
                    done[0] = true;
                    log("語音套件來自 " + c.getPackageName() + "，已裝 " + o.getJSONArray("installed").length() + "、可下載 " + o.getJSONArray("supported").length());
                    packSr = r;
                    packService = c;
                    emit("asr", o);
                }
            });
            SpeechRecognizer.class.getMethod("checkRecognitionSupport", Intent.class, Executor.class, cb).invoke(r, packIntent("en-US"), main, listener);
        } catch (Exception e) {
            log("語音套件：" + c.getPackageName() + " " + e);
            failed.run();
        }
    }

    private static Intent packIntent(String tag) {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag);
    }

    private void downloadPack(final String tag) {
        if (packSr == null) {
            sendPack(tag, "error", 14);
            return;
        }
        try {
            if (Build.VERSION.SDK_INT < 34) {
                downloadQuietly(tag);
                return;
            }
            Class<?> cb = Class.forName("android.speech.ModelDownloadListener");
            Object listener = proxy(cb, new Callback() {
                @Override
                public void on(String method, Object arg) throws Exception {
                    if (method.equals("onError") && (Integer) arg == 15) downloadQuietly(tag); // 15 = 服務不提供進度，但可以下載
                    else if (method.equals("onProgress")) sendPack(tag, "progress", (Integer) arg);
                    else if (method.equals("onSuccess")) sendPack(tag, "done", 100);
                    else if (method.equals("onScheduled")) sendPack(tag, "scheduled", 0);
                    else if (method.equals("onError")) sendPack(tag, "error", (Integer) arg);
                }
            });
            SpeechRecognizer.class.getMethod("triggerModelDownload", Intent.class, Executor.class, cb).invoke(packSr, packIntent(tag), main, listener);
        } catch (Exception e) {
            sendPack(tag, "error", 5);
        }
    }

    /** 沒有進度回報的下載方式，由網頁定時查有沒有裝好。 */
    private void downloadQuietly(String tag) throws Exception {
        if (packSr == null) return;
        SpeechRecognizer.class.getMethod("triggerModelDownload", Intent.class).invoke(packSr, packIntent(tag));
        sendPack(tag, "scheduled", 0);
    }

    private void sendPack(String tag, String state, int pct) {
        if (!state.equals("progress")) log("語音套件 " + tag + " " + state + " " + pct);
        try {
            emit("pack", new JSONObject().put("tag", tag).put("state", state).put("pct", pct));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private static JSONObject error(int code) {
        try {
            return new JSONObject().put("error", code);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private interface Callback {
        void on(String method, Object arg) throws Exception;
    }

    private static Object proxy(Class<?> type, final Callback cb) {
        return Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, new InvocationHandler() {
            @Override
            public Object invoke(Object self, Method m, Object[] args) throws Throwable {
                if (m.getName().equals("hashCode")) return System.identityHashCode(self);
                if (m.getName().equals("equals")) return self == args[0];
                if (m.getName().equals("toString")) return "callback";
                try {
                    cb.on(m.getName(), args == null ? null : args[0]);
                } catch (Exception e) {
                    // 各家語音服務的回傳不一定照規矩，不能讓 App 閃退；查詢會由逾時接手
                }
                return null;
            }
        });
    }

    /** 朗讀語音清單：[語言, 已在手機裡, 可以下載, 名稱]。 */
    private void sendVoices() {
        final TextToSpeech t = tts;
        net.execute(new Runnable() {
            @Override
            public void run() {
                JSONArray out = new JSONArray();
                try {
                    if (ttsReady && t.getVoices() != null)
                        for (Voice v : t.getVoices()) {
                            boolean missing = v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
                            out.put(new JSONArray().put(v.getLocale().toLanguageTag()).put(!missing && !v.isNetworkConnectionRequired()).put(missing).put(v.getName()));
                        }
                } catch (RuntimeException e) {
                    // 有些廠商的朗讀引擎查詢清單會直接出錯，當作沒有
                }
                emit("voices", out);
            }
        });
    }

    void sendCheck() {
        PackageManager pm = getPackageManager();
        JSONObject o = new JSONObject();
        try {
            o.put("mic", hasMic(getPackageName()));
            ComponentName c = recognizer();
            if (c == null) {
                String s = Settings.Secure.getString(getContentResolver(), "voice_recognition_service");
                c = s == null ? null : ComponentName.unflattenFromString(s);
            }
            if (c != null) o.put("recog", new JSONObject().put("label", label(pm, c.getPackageName())).put("pkg", c.getPackageName()).put("mic", hasMic(c.getPackageName())));
            if (ttsReady) {
                String e = ttsEngine != null ? ttsEngine : tts.getDefaultEngine();
                o.put("tts", new JSONObject().put("label", label(pm, e)).put("google", GOOGLE_TTS.equals(e)));
            }
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        String now = o.toString();
        if (!now.equals(checked)) log("檢查 " + (checked = now)); // 有變才記
        emit("check", o);
    }

    boolean hasMic(String pkg) {
        return getPackageManager().checkPermission(Manifest.permission.RECORD_AUDIO, pkg) == PackageManager.PERMISSION_GRANTED;
    }

    private static String label(PackageManager pm, String pkg) {
        try {
            return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
        } catch (PackageManager.NameNotFoundException | NullPointerException e) {
            return String.valueOf(pkg);
        }
    }

    void open(Intent... choices) {
        for (Intent i : choices)
            try {
                startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (ActivityNotFoundException | SecurityException e) {
                // 這支手機沒有這個畫面，試下一個
            }
    }

    void openAppSettings(String pkg) {
        open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)));
    }

    // ---- 給網頁呼叫 ----

    class Bridge {
        @JavascriptInterface
        public void http(final int id, final String url, final String body) {
            net.execute(new Runnable() {
                @Override
                public void run() {
                    request(id, url, body);
                }
            });
        }

        @JavascriptInterface
        public void listen(final String locale, final boolean pack) {
            ui(new Runnable() { @Override public void run() { Core.this.listen(locale, pack); } });
        }

        @JavascriptInterface
        public void check() {
            ui(new Runnable() { @Override public void run() { sendCheck(); } });
        }

        @JavascriptInterface
        public void packs() {
            ui(new Runnable() { @Override public void run() { sendPacks(); sendVoices(); } });
        }

        @JavascriptInterface
        public void getPack(final String tag) {
            ui(new Runnable() { @Override public void run() { downloadPack(tag); } });
        }

        /** 選用還沒安裝的語音，朗讀引擎就會自己開始下載（KEY_FEATURE_NOT_INSTALLED 的正式用法）。 */
        @JavascriptInterface
        public void getVoice(final String name) {
            final TextToSpeech t = tts;
            net.execute(new Runnable() {
                @Override
                public void run() {
                    try {
                        for (Voice v : t.getVoices()) if (v.getName().equals(name)) t.setVoice(v);
                    } catch (RuntimeException e) {
                        // 引擎沒有回應；網頁等不到下載完成會改給清單按鈕
                    }
                }
            });
        }

        @JavascriptInterface
        public void voiceList() {
            ui(new Runnable() {
                @Override
                public void run() {
                    open(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA).setPackage(ttsEngine != null ? ttsEngine : tts.getDefaultEngine()),
                            new Intent("com.android.settings.TTS_SETTINGS"), new Intent(Settings.ACTION_SETTINGS));
                }
            });
        }

        @JavascriptInterface
        public void openApp(final String pkg) {
            ui(new Runnable() { @Override public void run() { openAppSettings(pkg); } });
        }

        /** 用瀏覽器打開網頁。 */
        @JavascriptInterface
        public void web(final String url) {
            ui(new Runnable() { @Override public void run() { open(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } });
        }

        @JavascriptInterface
        public void ttsSettings() {
            ui(new Runnable() { @Override public void run() { open(new Intent("com.android.settings.TTS_SETTINGS"), new Intent(Settings.ACTION_SETTINGS)); } });
        }

        @JavascriptInterface
        public void voiceSettings() {
            ui(new Runnable() { @Override public void run() { open(new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS), new Intent(Settings.ACTION_SETTINGS)); } });
        }

        @JavascriptInterface
        public void store(final String pkg) {
            ui(new Runnable() {
                @Override
                public void run() {
                    open(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)),
                            new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)));
                }
            });
        }

        @JavascriptInterface
        public void unlisten() {
            ui(new Runnable() { @Override public void run() { Core.this.unlisten(); } });
        }

        @JavascriptInterface
        public void speak(final String text, final String locale, final float rate) {
            ui(new Runnable() {
                @Override
                public void run() {
                    mute(false);
                    if (!ttsReady || tts.setLanguage(Locale.forLanguageTag(locale)) < TextToSpeech.LANG_AVAILABLE) {
                        log("沒有朗讀語音 " + locale);
                        emit("noTts", locale);
                        return;
                    }
                    tts.setSpeechRate(rate);
                    String s = text.substring(0, Math.min(text.length(), TextToSpeech.getMaxSpeechInputLength() - 1));
                    if (tts.speak(s, TextToSpeech.QUEUE_FLUSH, null, "t") != TextToSpeech.SUCCESS) emit("spoken", null);
                }
            });
        }

        @JavascriptInterface
        public void hush() {
            ui(new Runnable() { @Override public void run() { tts.stop(); } });
        }

        @JavascriptInterface
        public void copy(final String text) {
            ui(new Runnable() { @Override public void run() { clip().setPrimaryClip(ClipData.newPlainText("翻譯", text)); } });
        }

        @JavascriptInterface
        public String paste() {
            ClipData d = clip().getPrimaryClip();
            CharSequence s = d == null || d.getItemCount() == 0 ? null : d.getItemAt(0).coerceToText(Core.this);
            return s == null ? "" : s.toString();
        }

        @JavascriptInterface
        public void share(final String text) {
            ui(new Runnable() {
                @Override
                public void run() {
                    startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null));
                }
            });
        }

        private ClipboardManager clip() {
            return (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        }

        private void ui(Runnable r) {
            runOnUiThread(r);
        }

        /** 完整版是 full；沒有離線語音模型的精簡版是 lite。 */
        @JavascriptInterface
        public String edition() {
            return Cue.EDITION;
        }

        /** 手機的記憶體，單位 MB。 */
        @JavascriptInterface
        public int ram() {
            return Core.this.ram();
        }

        /** 用離線語音模型一直聽麥克風，不會每句中斷。language 是「模型/語言」，見 Cue。結果用 ev('cue', …) 回報。 */
        @JavascriptInterface
        public void hearMic(final String language) {
            ui(new Runnable() {
                @Override
                public void run() {
                    if (cue != null) cue.drop = true; // 換語言重新開始，前一次剩下的不用等
                    stopCue();
                    if (hasMic(getPackageName())) (cue = new Cue(Core.this, null, language)).start();
                    else emit("err", SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS);
                }
            });
        }

        /** 朗讀的時候先不聽，不然會翻到自己的聲音。 */
        @JavascriptInterface
        public void hearPause(boolean on) {
            Cue c = cue;
            if (c != null) c.paused = on;
        }

        /** 停止，但是已經錄到的還是會辨識完。 */
        @JavascriptInterface
        public void hearStop() {
            ui(new Runnable() { @Override public void run() { stopCue(); } });
        }

        /** 停止，剩下的不要了。 */
        @JavascriptInterface
        public void hearDrop() {
            Cue c = cue;
            if (c != null) c.drop = true;
            hearStop();
        }

        /** 一鍵測試的其中一項，結果用 ev('test', …) 回報。 */
        @JavascriptInterface
        public void selfTest(final String kind) {
            net.execute(new Runnable() {
                @Override
                public void run() {
                    String state = "ok", note;
                    try {
                        note = SelfTest.run(Core.this, kind);
                    } catch (SelfTest.Skip e) {
                        state = "wait";
                        note = e.getMessage();
                    } catch (Throwable e) { // 包含載入不了 .so 的 Error
                        state = "bad";
                        note = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                    }
                    try {
                        emit("test", new JSONObject().put("kind", kind).put("state", state).put("note", note));
                    } catch (JSONException e) {
                        throw new IllegalStateException(e);
                    }
                }
            });
        }

        @JavascriptInterface
        public void log(String s) {
            Core.this.log(s.substring(0, Math.min(500, s.length())));
        }

        @JavascriptInterface
        public String readLog() {
            return Log.read(Core.this);
        }

        @JavascriptInterface
        public void clearLog() {
            Log.file(Core.this).delete();
        }

        @JavascriptInterface
        public String device() {
            android.content.pm.PackageInfo w = Build.VERSION.SDK_INT >= 26 ? WebView.getCurrentWebViewPackage() : null;
            return Build.MANUFACTURER + " " + Build.MODEL + "，Android " + Build.VERSION.RELEASE + "（" + Build.VERSION.SDK_INT + "），" + Build.DISPLAY + "，WebView " + (w == null ? "?" : w.versionName) + "，記憶體 " + Math.round(Core.this.ram() / 1000f) + " GB";
        }

        @JavascriptInterface
        public boolean setKey(String service, String key) {
            return Keys.set(Core.this, service, key.trim());
        }

        @JavascriptInterface
        public boolean hasKey(String service) {
            return Keys.has(Core.this, service);
        }

        /** 用使用者自己的金鑰呼叫官方翻譯服務。金鑰只在這裡加上去，網頁碰不到。 */
        @JavascriptInterface
        public void api(final int id, final String service, final String body) {
            new Thread(new Runnable() { // 不用 net：AI 可能要等幾十秒，不能擋到其他連線
                @Override
                public void run() {
                    String name = service.split("/")[0], key = Keys.get(Core.this, name); // Gemini 的模型寫在網址裡：gemini/模型
                    if (key == null) js("rx(" + id + ",401,'')");
                    else if (service.equals("deepl")) request(id, "https://" + (key.endsWith(":fx") ? "api-free" : "api") + ".deepl.com/v2/translate", body, "Authorization", "DeepL-Auth-Key " + key);
                    else if (name.equals("openai")) request(id, "https://api.openai.com/v1/chat/completions", body, "Authorization", "Bearer " + key);
                    else if (name.equals("claude")) request(id, "https://api.anthropic.com/v1/messages", body, "x-api-key", key, "anthropic-version", "2026-10-21");
                    else if (service.matches("gemini/[a-z0-9.-]+")) request(id, "https://generativelanguage.googleapis.com/v1beta/models/" + service.substring(7) + ":generateContent", body, "x-goog-api-key", key);
                    else request(id, "https://translation.googleapis.com/language/translate/v2", body, "X-goog-api-key", key);
                }
            }).start();
        }

        /** 下載離線模型。files 是 [[路徑, 網址, 大小, SHA-256], …]，進度用 ev('model', …) 回報。 */
        @JavascriptInterface
        public void getModel(String id, String files) {
            models.download(id, files);
        }

        @JavascriptInterface
        public void dropModel(String prefix) {
            Cue.unload();
            models.delete(prefix);
        }

        @JavascriptInterface
        public void listModels() {
            models.list();
        }
    }

    int ram() {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(m);
        return (int) (m.totalMem / 1000000);
    }

    void stopCue() {
        if (cue != null) cue.quit();
        cue = null;
    }

    /** 送出請求，結果用 rx(id, 狀態, 內容) 交給網頁；狀態 0 是斷網或逾時。body 是 { 開頭就當 JSON 送。 */
    /** headers 是一對一對的名稱和內容。有帶金鑰的連線可以等久一點，出錯時把服務說的原因也傳回去（不寫進紀錄，裡面可能有金鑰的一部分）。 */
    private void request(int id, String url, String body, String... headers) {
        int status = 0;
        String text = "", why = "";
        long t = System.currentTimeMillis();
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(6000);
            c.setReadTimeout(headers.length > 0 ? 50000 : 10000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0");
            for (int i = 0; i < headers.length; i += 2) c.setRequestProperty(headers[i], headers[i + 1]);
            if (!body.isEmpty()) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", body.startsWith("{") ? "application/json" : "application/x-www-form-urlencoded;charset=UTF-8");
                c.getOutputStream().write(body.getBytes("UTF-8"));
            }
            status = c.getResponseCode();
            if (status == 200) text = read(c.getInputStream());
            else if (headers.length > 0 && c.getErrorStream() != null) text = read(c.getErrorStream());
            if (status == 200) c = null; // 讀完了就不切斷，下一句沿用同一條連線，省下重新連線的時間
        } catch (Exception e) {
            status = 0;
            why = "，" + e.getClass().getSimpleName();
        } finally {
            if (c != null) c.disconnect();
        }
        if (status != 200 && !(status == 404 && url.contains("api.github.com"))) log( // 404 是還沒發布過版本
                "連線 " + url.split("[/?]")[2] + " 失敗 " + status + why + "，" + (System.currentTimeMillis() - t) + " 毫秒");
        js("rx(" + id + "," + status + "," + JSONObject.quote(text) + ")");
    }

    static void copy(InputStream from, OutputStream to) throws IOException {
        try (InputStream in = from; OutputStream out = to) {
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        }
    }

    static byte[] bytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        copy(in, out);
        return out.toByteArray();
    }

    static String read(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        try (InputStream s = in) {
            for (int n; (n = s.read(buf)) > 0; ) out.write(buf, 0, n);
        }
        return out.toString("UTF-8");
    }
}
