package com.chi828.livetranslate;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineQwen3AsrModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizerResult;
import com.k2fsa.sherpa.onnx.OfflineSenseVoiceModelConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import com.k2fsa.sherpa.onnx.SileroVadModelConfig;
import com.k2fsa.sherpa.onnx.Vad;
import com.k2fsa.sherpa.onnx.VadModelConfig;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;

/**
 * 一直聽手機播放的聲音（有 projection）或麥克風（沒有），用離線模型辨識成文字。人聲偵測切句，還沒講完也會先給目前聽到的內容。
 * language 是「模型/語言」：asr/ja、asr/auto 用快速模型（SenseVoice）；big/Japanese 用多語言模型（Qwen3-ASR），big/ 是讓它自己分辨。
 * 精簡版不含這個檔案，換成 lite/Cue.java。
 */
class Cue extends Thread {
    static final String EDITION = "full";
    private static final int RATE = 16000, STEP = RATE / 10;
    /** 多語言模型聽到雜音時會編出來的字。 */
    private static final String NOISE = "(?i)(system|システム|系[统統]|시스템)[.。]?";

    private final Core core;
    private final MediaProjection projection;
    private final String language;
    private volatile boolean quit;
    volatile boolean paused, drop; // drop：剩下的不用辨識了
    private final boolean big;
    private int lag; // 辨識得比說話慢的次數
    private long heard; // 以下只給運作紀錄看，不含內容
    private float loudest;
    private int lines, chars;
    private long work, audio;

    Cue(Core core, MediaProjection projection, String language) {
        super("cue");
        this.core = core;
        this.projection = projection;
        this.language = language;
        big = big(language);
    }

    private static boolean big(String language) {
        return language.startsWith("big/");
    }

    // ---- 載入模型 ----
    // 載入要好幾秒，用完先留 45 秒，接著說下一句就不用重新載入。只留一個，也盡量不同時開兩個：多語言模型一個就要約 2 GB 記憶體。

    private static final int KEEP = 45000;
    private static final ReentrantLock BUSY = new ReentrantLock();
    private static OfflineRecognizer kept;
    private static String keptKey;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Runnable UNLOAD = new Runnable() {
        @Override
        public void run() {
            unload();
        }
    };

    private static OfflineRecognizer swap(OfflineRecognizer next, String key) {
        synchronized (Cue.class) {
            OfflineRecognizer old = kept;
            kept = next;
            if (key != null) keptKey = key;
            return old;
        }
    }

    /** 把留著的模型放掉。 */
    static void unload() {
        OfflineRecognizer old = swap(null, null);
        if (old != null) old.release();
    }

    private static OfflineRecognizer take(Core core, String language) {
        MAIN.removeCallbacks(UNLOAD);
        OfflineRecognizer old = swap(null, null);
        if (old != null) {
            if (key(language).equals(keptKey)) return old;
            old.release();
        }
        return model(core, language);
    }

    private static void give(OfflineRecognizer asr, String language) {
        OfflineRecognizer old = swap(asr, key(language));
        if (old != null) old.release();
        MAIN.removeCallbacks(UNLOAD);
        MAIN.postDelayed(UNLOAD, KEEP);
    }

    /** 快速模型的語言是載入時決定的，多語言模型是每一句另外指定。 */
    private static String key(String language) {
        return big(language) ? "big" : language;
    }

    private static OfflineRecognizer model(Core core, String language) {
        File dir = Models.asr(core, big(language) ? Models.BIG : Models.ASR);
        if (dir == null) throw new IllegalStateException("還沒下載語音模型");
        OfflineModelConfig mc = new OfflineModelConfig();
        if (big(language)) {
            OfflineQwen3AsrModelConfig q = new OfflineQwen3AsrModelConfig();
            q.setConvFrontend(new File(dir, "conv_frontend.onnx").getPath());
            q.setEncoder(new File(dir, "encoder.int8.onnx").getPath());
            q.setDecoder(new File(dir, "decoder.int8.onnx").getPath());
            q.setTokenizer(dir.getPath());
            q.setMaxTotalLen(384); // 一段最長 9 秒，用不到預設的 512
            q.setMaxNewTokens(160);
            mc.setQwen3Asr(q);
        } else {
            OfflineSenseVoiceModelConfig sv = new OfflineSenseVoiceModelConfig();
            sv.setModel(new File(dir, "model.int8.onnx").getPath());
            sv.setLanguage(language.substring(4));
            sv.setUseInverseTextNormalization(true);
            mc.setSenseVoice(sv);
            mc.setTokens(new File(dir, "tokens.txt").getPath());
        }
        mc.setNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors())));
        OfflineRecognizerConfig rc = new OfflineRecognizerConfig();
        rc.setModelConfig(mc);
        return new OfflineRecognizer(null, rc);
    }

    /** 一鍵測試用：辨識一段聲音，took 放載入和辨識各花幾毫秒。 */
    static String once(Core core, String language, float[] s, int rate, long[] took) {
        unload();
        long t = SystemClock.elapsedRealtime();
        OfflineRecognizer asr = model(core, language);
        try {
            took[0] = SystemClock.elapsedRealtime() - t;
            t = SystemClock.elapsedRealtime();
            String text = read(asr, language, s, rate).getText().trim();
            took[1] = SystemClock.elapsedRealtime() - t;
            return text;
        } finally {
            asr.release();
        }
    }

    private static OfflineRecognizerResult read(OfflineRecognizer asr, String language, float[] s, int rate) {
        OfflineStream st = asr.createStream();
        try {
            if (big(language) && language.length() > 4) st.setOption("language", language.substring(4));
            st.acceptWaveform(s, rate);
            asr.decode(st);
            return asr.getResult(st);
        } finally {
            st.release();
        }
    }

    // ---- 聽 ----

    void quit() {
        quit = true;
        interrupt();
    }

    @Override
    public void run() {
        AudioRecord rec = null;
        Vad vad = null;
        OfflineRecognizer asr = null;
        boolean mine = false, fine = false;
        try {
            if (Models.asr(core, big ? Models.BIG : Models.ASR) == null) throw new IllegalStateException("還沒下載語音模型");
            core.emit("cueState", "load");
            AudioFormat format = new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_IN_MONO).build();
            AudioRecord.Builder b = new AudioRecord.Builder().setAudioFormat(format).setBufferSizeInBytes(RATE * 2 * 10); // 10 秒，辨識時不會漏掉聲音
            if (projection == null) b.setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION);
            else b.setAudioPlaybackCaptureConfig(new AudioPlaybackCaptureConfiguration.Builder(projection)
                    .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).build());
            rec = b.build();
            rec.startRecording(); // 先錄音再載入模型（要 1 秒以上），一開始說的話才不會漏掉
            core.log("開始聽" + (projection == null ? "麥克風" : "手機聲音") + "，語言 " + language);
            core.emit("cueState", "on");
            SileroVadModelConfig sc = new SileroVadModelConfig();
            sc.setModel("vad/silero_vad.onnx");
            sc.setMinSilenceDuration(0.35f);
            sc.setMaxSpeechDuration(9f); // 講不停的時候也要切開
            VadModelConfig vc = new VadModelConfig();
            vc.setSileroVadModelConfig(sc);
            vc.setSampleRate(RATE);
            vad = new Vad(core.getAssets(), vc);

            // 上一次的可能還在辨識最後一段，等它放掉模型；另一個畫面一直在用的話就不等了
            for (int i = 0; i < 20 && !mine && !drop; i++) try {
                mine = BUSY.tryLock(300, TimeUnit.MILLISECONDS);
            } catch (InterruptedException e) {
                // 按了停止，已經錄到的還是要辨識，所以繼續等
            }
            if (drop || quit && projection != null) return;
            long t = SystemClock.elapsedRealtime();
            asr = take(core, language);
            core.log("語音模型準備好了，" + (SystemClock.elapsedRealtime() - t) + " 毫秒");
            listen(rec, vad, asr);
            fine = true;
            core.emit("cueState", "end"); // 停止之後，最後一段也辨識完了
        } catch (Throwable e) { // 包含載入不了 .so 的 Error
            core.log("離線語音停止：" + e.getClass().getSimpleName() + " " + e.getMessage());
            if (!quit) core.emit("cueErr", String.valueOf(e.getMessage()));
        } finally {
            if (rec != null) {
                rec.release();
                core.log("離線語音結束：聽了 " + heard / RATE + " 秒，最大音量 " + Math.round(loudest * 100) + "%，" + lines + " 句 " + chars + " 字" + (audio == 0 ? "" : "，每秒聲音要辨識 " + work * RATE / audio + " 毫秒"));
            }
            if (asr != null && fine) give(asr, language);
            else if (asr != null) asr.release();
            if (mine) BUSY.unlock();
            if (vad != null) vad.release();
        }
    }

    private void listen(AudioRecord rec, Vad vad, OfflineRecognizer asr) {
        short[] pcm = new short[STEP];
        float[] now = new float[RATE * 12]; // 這句目前為止的聲音，開頭先留一點避免漏掉字頭
        int n = 0, tried = 0, quiet = 0, left = RATE * 10;
        long spent = 0;
        boolean talking = false;
        while (true) {
            boolean end = quit;
            if (end && (drop || projection != null || left <= 0)) break;
            int got = end ? rec.read(pcm, 0, STEP, AudioRecord.READ_NON_BLOCKING) : rec.read(pcm, 0, STEP); // 按了停止，已經錄到的還是要聽完
            if (end) {
                if (got < STEP) break;
                left -= got;
            }
            if (got <= 0) {
                if (quit) continue;
                throw new IllegalStateException(projection == null ? "麥克風打不開，可能被其他 App 佔用" : "擷取不到手機的聲音");
            }
            heard += got;
            if (paused) {
                vad.reset();
                talking = false;
                n = tried = 0;
                continue;
            }
            float[] f = new float[got];
            float peak = 0;
            for (int i = 0; i < got; i++) {
                f[i] = pcm[i] / 32768f;
                peak = Math.max(peak, Math.abs(f[i]));
            }
            loudest = Math.max(loudest, peak);
            if (projection == null) core.emit("level", Math.min(1f, peak * 3));
            quiet = peak == 0 ? quiet + got : 0;
            if (quiet >= RATE * 8) { // 完全沒有聲音：沒在播放，或那個 App 不給擷取
                core.emit("cueState", "silent");
                quiet = -RATE * 60;
            }
            vad.acceptWaveform(f);
            talking = vad.isSpeechDetected();
            int keep = talking ? now.length - got : RATE * 3 / 10;
            if (n > keep) {
                System.arraycopy(now, n - keep, now, 0, keep);
                n = keep;
            }
            System.arraycopy(f, 0, now, n, got);
            n += got;
            if (!talking) tried = 0;
            boolean ended = false;
            while (!vad.empty()) {
                float[] s = vad.front().getSamples();
                vad.pop();
                decode(asr, s, s.length, true);
                ended = true;
            }
            if (ended) {
                n = tried = 0;
                spent = 0;
            } else if (talking && !quit && lag < 2 && n - tried >= Math.max(RATE, spent * 4 * RATE / 1000)) { // 每多一秒就先辨識一次；模型慢的話隔久一點
                tried = n;
                spent = decode(asr, now, n, false);
            }
        }
        if (projection == null && !drop && talking && n > 0) decode(asr, now, n, true); // 話還沒說完就按停止，把剩下的也辨識完
    }

    /** 前後各補一點靜音，字頭字尾比較不會漏。回傳花了幾毫秒。 */
    private long decode(OfflineRecognizer asr, float[] s, int n, boolean last) {
        float[] x = new float[n + RATE * 6 / 10];
        System.arraycopy(s, 0, x, RATE / 5, n);
        long t = SystemClock.elapsedRealtime();
        OfflineRecognizerResult r = read(asr, language, x, RATE);
        t = SystemClock.elapsedRealtime() - t;
        String text = r.getText().trim();
        say(big && text.matches(NOISE) ? "" : text, r.getLang(), last);
        if (last && n >= RATE * 2) {
            work += t;
            audio += n;
            if (t * RATE > n * 800L && ++lag == 2) core.emit("cueState", "slow"); // 跟不上說話的速度，會越差越多
        }
        return t;
    }

    /** lang 是模型判斷的語言，像 <|ja|>，整理成 ja。 */
    private void say(String text, String lang, boolean last) {
        boolean tail = quit; // 停止之後才辨識完的
        if (paused || (text.isEmpty() && !last) || (tail && !last)) return;
        if (last && !text.isEmpty()) {
            lines++;
            chars += text.length();
        }
        try {
            core.emit("cue", new JSONObject().put("s", text).put("last", last).put("tail", tail).put("lang", lang.replaceAll("[^a-z]", "")));
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }
}
