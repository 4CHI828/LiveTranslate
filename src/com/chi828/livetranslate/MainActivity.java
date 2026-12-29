package com.chi828.livetranslate;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.database.Cursor;
import android.graphics.BitmapFactory;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.SpeechRecognizer;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** App 的主畫面。共用功能在 Core，這裡是只有主畫面才做得到的事：要權限、拍照、存檔、接收分享、開懸浮視窗。 */
public class MainActivity extends Activity {
    private static final int ASK_MIC = 1, FIX_MIC = 2, CAMERA = 3, GALLERY = 4, SCREEN = 5, SAVE = 6, LOAD = 7, NOTIFY = 8, DOC = 9;

    private static final int SIDE = 2400;

    private Core core;
    private Intent incoming;
    private String overlayMode;
    private byte[] saveData;
    private boolean saveDocx; // saveData 是 Word 的內文，要和原本的檔案合起來
    private volatile int pdfWant; // 最後按的那一頁
    private final Object pdfLock = new Object();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state == null) incoming = getIntent();
        final long born = SystemClock.elapsedRealtime();
        core = new Core(this, "index.html", new Runnable() {
            @Override
            public void run() {
                if (SystemClock.elapsedRealtime() - born > 10000) recreate();
                else finish(); // 一打開就壞，重開也沒用
            }
        });
        core.web.addJavascriptInterface(new App(), "App");
        setContentView(core.web);
    }

    /** 手機切換深淺色時不重開畫面，正在聽的才不會中斷；顏色由網頁自己換。 */
    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        core.emit("night", (c.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES ? 1 : 0);
    }

    // ---- 從別的 App 選字、分享，或長按桌面圖示進來 ----

    /** 拍照時系統可能為了省記憶體把 App 關掉，回來時網頁還沒載入好；照片先留著，等 ready() 再交給它。 */
    private boolean ready, photoWaiting;

    private void photoDone() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (ready) core.emit("photo", null);
                else photoWaiting = true;
            }
        });
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        incoming = i;
        core.js("window.ev&&App.ready()");
    }

    private void deliver() {
        final Intent i = incoming;
        incoming = null;
        if (i == null || i.getAction() == null) return;
        CharSequence text = i.getCharSequenceExtra(Intent.ACTION_PROCESS_TEXT.equals(i.getAction()) ? Intent.EXTRA_PROCESS_TEXT : Intent.EXTRA_TEXT);
        final Uri image = Intent.ACTION_SEND.equals(i.getAction()) && String.valueOf(i.getType()).startsWith("image/") ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        if (image != null) loadPhoto(image);
        else if (text != null) core.emit("text", text.toString());
        else if (i.getStringExtra("go") != null) core.emit("go", i.getStringExtra("go"));
    }

    // ---- 拍照 ----

    /** from 是相簿或分享來的圖；null 代表相機剛拍好的那張。 */
    private void loadPhoto(final Uri from) {
        core.net.execute(new Runnable() {
            @Override
            public void run() {
                File shot = PhotoProvider.shot(MainActivity.this);
                try {
                    if (from != null) Core.copy(getContentResolver().openInputStream(from), new FileOutputStream(shot));
                    preparePhoto(shot);
                    photoDone();
                } catch (Exception | OutOfMemoryError e) {
                    core.log("圖片打不開：" + e.getClass().getSimpleName() + " " + e.getMessage());
                    core.emit("photoErr", null);
                } finally {
                    shot.delete();
                }
            }
        });
    }

    /** 轉正、縮到 2400 像素以內：放大看得清小字，也不會吃光記憶體。 */
    private void preparePhoto(File shot) throws IOException {
        String path = shot.getPath();
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(path, o);
        if (o.outWidth <= 0) throw new IOException("not an image");
        int max = Math.max(o.outWidth, o.outHeight);
        o.inJustDecodeBounds = false;
        o.inSampleSize = Math.max(1, Integer.highestOneBit(max / SIDE));
        Bitmap b = BitmapFactory.decodeFile(path, o);
        Matrix m = new Matrix();
        float k = Math.min(1f, (float) SIDE / Math.max(b.getWidth(), b.getHeight()));
        m.setScale(k, k);
        int turn = new ExifInterface(path).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
        m.postRotate(turn == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : turn == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : turn == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0);
        savePhoto(this, Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true));
    }

    static void savePhoto(android.content.Context c, Bitmap b) throws IOException {
        try (OutputStream out = new FileOutputStream(new File(c.getCacheDir(), "photo.jpg"))) {
            b.compress(Bitmap.CompressFormat.JPEG, 92, out);
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (result != RESULT_OK) {
            core.log((code == CAMERA ? "相機" : code == GALLERY ? "相簿" : code == SCREEN ? "螢幕擷取授權" : "檔案") + " 取消，代碼 " + result + (code == CAMERA ? "，照片檔 " + PhotoProvider.shot(this).length() + " 位元組" : ""));
            return;
        }
        if (code == CAMERA) {
            core.log("拍好了，照片檔 " + PhotoProvider.shot(this).length() + " 位元組");
            loadPhoto(null);
        }
        else if (code == GALLERY) loadPhoto(data.getData());
        else if (code == SCREEN) {
            startForegroundService(new Intent(this, OverlayService.class).putExtra("mode", overlayMode).putExtra("code", result).putExtra("data", data));
            moveTaskToBack(true);
        } else if (code == LOAD) {
            final Uri u = data.getData();
            core.net.execute(new Runnable() {
                @Override
                public void run() {
                    try {
                        core.emit("restore", Core.read(getContentResolver().openInputStream(u)));
                    } catch (IOException | RuntimeException | OutOfMemoryError e) {
                        core.emit("restore", "");
                    }
                }
            });
        } else if (code == DOC) readDoc(data.getData());
        else if (code == SAVE) {
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                if (saveDocx) Docx.write(doc(), saveData, out);
                else out.write(saveData);
                saveData = null;
                core.emit("saved", null);
            } catch (IOException | RuntimeException e) {
                core.emit("saveErr", null);
            }
        }
    }

    private static final String DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    private static final int DOC_MAX = 60 << 20;

    private File doc() {
        return new File(getCacheDir(), "doc.bin");
    }

    private void saveAs(String name, String mime, byte[] data) {
        saveData = data;
        saveDocx = mime.equals(DOCX);
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE);
        } catch (ActivityNotFoundException e) {
            core.emit("saveErr", null);
        }
    }

    /** 文件先複製一份再讀，類型看內容判斷，不看副檔名。 */
    private void readDoc(final Uri u) {
        core.net.execute(new Runnable() {
            @Override
            public void run() {
                String name = "文件";
                try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                } catch (RuntimeException e) {
                    core.log("讀不到檔名");
                }
                byte[] head = new byte[4];
                try (InputStream in = getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(doc())) {
                    byte[] buf = new byte[65536];
                    long all = 0;
                    for (int n; (n = in.read(buf)) > 0; all += n) {
                        if (all < 4) System.arraycopy(buf, 0, head, (int) all, Math.min(n, 4 - (int) all));
                        out.write(buf, 0, n);
                        if (all + n > DOC_MAX) {
                            core.emit("docErr", "檔案太大，最多 60 MB");
                            return;
                        }
                    }
                } catch (IOException | RuntimeException e) {
                    core.log("文件打不開：" + e.getClass().getSimpleName());
                    core.emit("docErr", "檔案打不開");
                    return;
                }
                String kind = head[0] == '%' && head[1] == 'P' && head[2] == 'D' && head[3] == 'F' ? "pdf" : head[0] == 'P' && head[1] == 'K' ? "docx" : "text";
                int pages = 0;
                if (kind.equals("pdf")) try (PdfRenderer pdf = new PdfRenderer(ParcelFileDescriptor.open(doc(), ParcelFileDescriptor.MODE_READ_ONLY))) {
                    pages = pdf.getPageCount();
                } catch (SecurityException e) {
                    core.emit("docErr", "這份 PDF 有密碼，打不開");
                    return;
                } catch (IOException | RuntimeException e) {
                    core.emit("docErr", "這份 PDF 壞了，打不開");
                    return;
                }
                core.log("打開文件，" + kind + " " + pages + " 頁");
                try {
                    core.emit("doc", new JSONObject().put("name", name).put("kind", kind).put("pages", pages));
                } catch (JSONException e) {
                    core.emit("docErr", "檔案打不開");
                }
            }
        });
    }

    // ---- 給網頁呼叫 ----

    private class App {
        /** 網頁載入好了，可以處理分享進來的內容。 */
        @JavascriptInterface
        public void ready() {
            ui(new Runnable() {
                @Override
                public void run() {
                    ready = true;
                    if (photoWaiting) photoDone();
                    photoWaiting = false;
                    deliver();
                }
            });
        }

        @JavascriptInterface
        public void askMic() {
            ui(new Runnable() {
                @Override
                public void run() {
                    if (core.hasMic(getPackageName())) core.emit("granted", null);
                    else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, ASK_MIC);
                }
            });
        }

        @JavascriptInterface
        public void fixMic() {
            ui(new Runnable() { @Override public void run() { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, FIX_MIC); } });
        }

        @JavascriptInterface
        public void photo(final boolean camera) {
            ui(new Runnable() {
                @Override
                public void run() {
                    Intent i;
                    if (camera) {
                        PhotoProvider.shot(MainActivity.this).delete(); // 才分得出這次有沒有拍到
                        i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, PhotoProvider.URI)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        i.setClipData(ClipData.newRawUri("", PhotoProvider.URI)); // 有些相機 App 只看這裡的授權
                    } else {
                        i = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
                    }
                    try {
                        startActivityForResult(i, camera ? CAMERA : GALLERY);
                        core.log(camera ? "打開相機" : "打開相簿");
                    } catch (ActivityNotFoundException e) {
                        core.emit("photoErr", null);
                    }
                }
            });
        }

        /** 狀態列和導覽列跟著畫面底色走。 */
        @JavascriptInterface
        public void tint(final int color, final boolean darkIcons) {
            ui(new Runnable() {
                @Override
                public void run() {
                    getWindow().setStatusBarColor(color);
                    getWindow().setNavigationBarColor(color);
                    getWindow().getDecorView().setBackgroundColor(color);
                    // 0x10 = SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR（API 26）
                    getWindow().getDecorView().setSystemUiVisibility(darkIcons ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10 : 0);
                }
            });
        }

        @JavascriptInterface
        public void awake(final boolean on) {
            ui(new Runnable() {
                @Override
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        /** 在地圖上找店名或地址。 */
        @JavascriptInterface
        public void map(final String text) {
            ui(new Runnable() {
                @Override
                public void run() {
                    String q = Uri.encode(text);
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + q)));
                    } catch (ActivityNotFoundException e) { // 沒有地圖 App 就用網頁
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=" + q)));
                    }
                }
            });
        }

        /** 把照片留在紀錄裡，並刪掉已經沒有紀錄的照片。 */
        @JavascriptInterface
        public void keepPhoto(final String id, final String alive) {
            core.net.execute(new Runnable() { @Override public void run() { core.keepPhoto(id, alive); } });
        }

        /** 分享翻好的照片。 */
        @JavascriptInterface
        public void shareImage(final String base64) {
            core.net.execute(new Runnable() {
                @Override
                public void run() {
                    try (OutputStream out = new FileOutputStream(PhotoProvider.done(MainActivity.this))) {
                        out.write(android.util.Base64.decode(base64, android.util.Base64.DEFAULT));
                    } catch (IOException | IllegalArgumentException e) {
                        core.log("分享圖片失敗：" + e);
                        core.emit("note", "圖片存不進去，請檢查手機空間");
                        return;
                    }
                    ui(new Runnable() {
                        @Override
                        public void run() {
                            Intent i = new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, PhotoProvider.DONE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            i.setClipData(ClipData.newRawUri("", PhotoProvider.DONE)); // 分享選單也要這個才讀得到縮圖
                            startActivity(Intent.createChooser(i, null));
                        }
                    });
                }
            });
        }

        /** 懸浮視窗正在做什麼：screen、caption 或空字串。 */
        @JavascriptInterface
        public String overlayMode() {
            return OverlayService.running;
        }

        @JavascriptInterface
        public void stopOverlay() {
            stopService(new Intent(MainActivity.this, OverlayService.class));
        }

        /** mode：screen = 螢幕翻譯，caption = 內部聲音字幕，mic = 麥克風字幕。 */
        @JavascriptInterface
        public void startOverlay(final String mode) {
            ui(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT < 29) {
                        core.emit("note", "這個功能需要 Android 10 以上");
                    } else if (!Settings.canDrawOverlays(MainActivity.this)) {
                        core.log("懸浮視窗還沒允許");
                        core.emit("note", "請允許「顯示在其他應用程式上層」，再回來按一次");
                        core.open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())), new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
                    } else if (mode.equals("mic")) {
                        startForegroundService(new Intent(MainActivity.this, OverlayService.class).putExtra("mode", mode));
                        moveTaskToBack(true);
                    } else {
                        overlayMode = mode;
                        MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
                        startActivityForResult(Build.VERSION.SDK_INT >= 34 ? m.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : m.createScreenCaptureIntent(), SCREEN);
                    }
                }
            });
        }

        @JavascriptInterface
        public void save(final String name, final String text) {
            ui(new Runnable() {
                @Override
                public void run() {
                    saveAs(name, "text/plain", text.getBytes(StandardCharsets.UTF_8));
                }
            });
        }

        /** 存成 Word 檔：網頁只給翻好的內文，其他從原本的檔案照抄。 */
        @JavascriptInterface
        public void saveDocx(final String name, final String xml) {
            final byte[] b = xml.getBytes(StandardCharsets.UTF_8);
            ui(new Runnable() { @Override public void run() { saveAs(name, DOCX, b); } });
        }

        /** 選要翻譯的文件，結果用 ev('doc', …) 交給網頁。 */
        @JavascriptInterface
        public void openDoc() {
            ui(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                                .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", DOCX, "text/plain"}), DOC);
                    } catch (ActivityNotFoundException e) {
                        core.emit("docErr", "手機沒有選檔案的 App");
                    }
                }
            });
        }

        /** 把 PDF 的某一頁（從 0 開始）畫成圖，畫好用 ev('pdfPage', 頁) 通知網頁，接著走拍照翻譯。 */
        @JavascriptInterface
        public void pdfPage(final int page) {
            pdfWant = page;
            core.net.execute(new Runnable() {
                @Override
                public void run() {
                    synchronized (pdfLock) { // 連按下一頁時一次畫一頁，中間的跳過
                        if (page == pdfWant) draw();
                    }
                }

                private void draw() {
                    try (PdfRenderer pdf = new PdfRenderer(ParcelFileDescriptor.open(doc(), ParcelFileDescriptor.MODE_READ_ONLY)); PdfRenderer.Page p = pdf.openPage(page)) {
                        float k = (float) SIDE / Math.max(p.getWidth(), p.getHeight());
                        Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(p.getWidth() * k)), Math.max(1, Math.round(p.getHeight() * k)), Bitmap.Config.ARGB_8888);
                        b.eraseColor(0xffffffff); // PDF 的底是透明的
                        p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                        savePhoto(MainActivity.this, b);
                        core.emit("pdfPage", page);
                    } catch (IOException | RuntimeException | OutOfMemoryError e) {
                        core.log("PDF 第 " + (page + 1) + " 頁打不開：" + e.getClass().getSimpleName());
                        if (page == pdfWant) core.emit("docErr", "這一頁打不開");
                    }
                }
            });
        }

        /** 選備份檔，內容用 ev('restore', …) 交給網頁。 */
        @JavascriptInterface
        public void load() {
            ui(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), LOAD);
                    } catch (ActivityNotFoundException e) {
                        core.emit("saveErr", null);
                    }
                }
            });
        }

        /** 第一次下載模型時問一次，才看得到通知列的進度；不給也能下載。 */
        @JavascriptInterface
        public void askNotify() {
            ui(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
                }
            });
        }

        /** 下載新版並打開安裝畫面；系統會核對簽章，不是同一把金鑰簽的裝不進來。 */
        @JavascriptInterface
        public void update(final String url) {
            core.net.execute(new Runnable() {
                @Override
                public void run() {
                    try {
                        final File apk = PhotoProvider.update(MainActivity.this);
                        apk.delete();
                        Models.fetch(url, apk, 0, new Models.Progress() {
                            long last;

                            @Override
                            public void on(long done, long total) {
                                long now = SystemClock.elapsedRealtime();
                                if (now - last < 300 && done != total) return;
                                last = now;
                                core.emit("update", new JSONArray().put(done).put(total)); // 速度在畫面那邊算
                            }
                        });
                        core.emit("update", 100);
                        core.open(new Intent(Intent.ACTION_VIEW).setDataAndType(PhotoProvider.UPDATE, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                    } catch (IOException e) {
                        core.log("更新下載失敗：" + e.getMessage());
                        core.emit("update", -1);
                    }
                }
            });
        }

        private void ui(Runnable r) {
            runOnUiThread(r);
        }
    }

    // ---- 生命週期 ----

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code == NOTIFY) return;
        boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        core.log("麥克風權限 " + (ok ? "允許" : "拒絕"));
        if (code == FIX_MIC) {
            // 拒絕過兩次後系統不會再問，只能到設定頁開
            if (!ok && !shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) core.openAppSettings(getPackageName());
            core.sendCheck();
        } else if (ok) core.emit("granted", null);
        else core.emit("err", SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS);
    }

    @Override
    protected void onResume() {
        super.onResume();
        core.refreshTts();
        core.emit("resume", null);
    }

    @Override
    protected void onPause() {
        super.onPause();
        core.unlisten(); // 系統不讓背景 App 用麥克風
        core.stopCue();
        core.emit("pause", null);
    }

    @Override
    public void onBackPressed() {
        core.web.evaluateJavascript("back()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_UI_HIDDEN) Cue.unload(); // 離開畫面就把模型佔的記憶體還給手機
    }

    @Override
    protected void onDestroy() {
        core.shutdown();
        super.onDestroy();
    }
}
