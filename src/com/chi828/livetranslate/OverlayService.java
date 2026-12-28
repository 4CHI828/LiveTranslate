package com.chi828.livetranslate;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.view.WindowManager.LayoutParams;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.IOException;

/**
 * 蓋在其他 App 上面的兩個功能：
 * screen = 螢幕翻譯（按懸浮按鈕，擷取畫面後翻譯）；caption／mic = 即時字幕（手機內部聲音／麥克風）。
 */
public class OverlayService extends Service {
    /** 正在做什麼，給主畫面顯示；沒在跑是空字串。 */
    static volatile String running = "";
    private static final int BLUE = 0xFF0059B3;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private Core core;
    private View bubble, panel;
    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private Cue cue;
    private String mode;

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        if (i == null || i.getStringExtra("mode") == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        clear();
        mode = i.getStringExtra("mode");
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        Intent grant = i.getParcelableExtra("data");
        try {
            startForeground(1, notification(), (grant == null ? 0 : ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION) | (mode.equals("screen") ? 0 : ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE));
            if (grant != null) {
                final MediaProjection p = ((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)).getMediaProjection(i.getIntExtra("code", Activity.RESULT_CANCELED), grant);
                projection = p;
                p.registerCallback(new MediaProjection.Callback() {
                    @Override
                    public void onStop() {
                        if (projection == p) stopSelf(); // 換功能時舊的也會停，不能把新的一起關掉
                    }
                }, handler);
            }
            core = new Core(new ContextThemeWrapper(this, getResources().getIdentifier("App", "style", getPackageName())), "overlay.html#" + mode, new Runnable() { @Override public void run() { stopSelf(); } });
            core.keepSound = true;
            core.web.addJavascriptInterface(new Page(), "Ov");
            if (mode.equals("screen")) showBubble();
            else showCaption();
            running = mode.equals("mic") ? "caption" : mode;
            Log.add(this, "懸浮視窗啟動：" + mode);
        } catch (RuntimeException e) {
            Log.add(this, "懸浮視窗失敗：" + e);
            Toast.makeText(this, "沒辦法啟動：" + e.getMessage(), Toast.LENGTH_LONG).show();
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private Notification notification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("overlay", "懸浮翻譯", NotificationManager.IMPORTANCE_LOW));
        PendingIntent stop = PendingIntent.getService(this, 0, new Intent(this, OverlayService.class), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "overlay").setSmallIcon(getResources().getIdentifier("ic_note", "drawable", getPackageName()))
                .setContentTitle(mode.equals("screen") ? "螢幕翻譯使用中" : "即時字幕使用中").setContentText("點這裡關閉").setContentIntent(stop).setOngoing(true).build();
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private LayoutParams window(int w, int h, int flags) {
        LayoutParams p = new LayoutParams(w, h, LayoutParams.TYPE_APPLICATION_OVERLAY, flags | LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        return p;
    }

    private Point screen() {
        Point p = new Point();
        wm.getDefaultDisplay().getRealSize(p);
        return p;
    }

    private TextView label(String text, int size) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextColor(0xFFFFFFFF);
        t.setTextSize(size);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    // ---- 螢幕翻譯 ----

    private void showBubble() {
        final TextView b = label("翻", 22);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(BLUE);
        bg.setStroke(dp(3), 0xFFFFFFFF);
        b.setBackground(bg);
        b.setContentDescription("翻譯目前畫面，長按關閉");
        final LayoutParams p = window(dp(56), dp(56), LayoutParams.FLAG_NOT_FOCUSABLE | LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        p.x = screen().x - dp(68);
        p.y = screen().y / 3;
        b.setOnTouchListener(new Drag(b, p, new Runnable() {
            @Override
            public void run() {
                capture();
            }
        }, new Runnable() {
            @Override
            public void run() {
                Toast.makeText(OverlayService.this, "已關閉螢幕翻譯", Toast.LENGTH_SHORT).show();
                stopSelf();
            }
        }));
        bubble = b;
        wm.addView(b, p);

        // 結果畫面先建好藏著，按下去才不用等
        FrameLayout f = new FrameLayout(this) {
            @Override
            public boolean dispatchKeyEvent(KeyEvent e) {
                if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && e.getAction() == KeyEvent.ACTION_UP) hidePanel();
                return super.dispatchKeyEvent(e);
            }
        };
        f.addView(core.web);
        f.setVisibility(View.GONE);
        panel = f;
        wm.addView(f, window(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT, LayoutParams.FLAG_LAYOUT_IN_SCREEN | LayoutParams.FLAG_LAYOUT_NO_LIMITS));
        Toast.makeText(this, "切到要翻的畫面，點「翻」；長按可以關閉", Toast.LENGTH_LONG).show();
    }

    private void hidePanel() {
        if (panel != null) panel.setVisibility(View.GONE);
        if (bubble != null) bubble.setVisibility(View.VISIBLE);
    }

    /** 平常不擷取，按下按鈕才接上畫面拿一張，省電也避免一直錄。 */
    private void capture() {
        bubble.setVisibility(View.GONE); // 自己的按鈕不要拍進去
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                try {
                    final Point s = screen();
                    reader = ImageReader.newInstance(s.x, s.y, PixelFormat.RGBA_8888, 2);
                    reader.setOnImageAvailableListener(new ImageReader.OnImageAvailableListener() {
                        boolean done;

                        @Override
                        public void onImageAvailable(ImageReader r) {
                            Image i = done ? null : r.acquireLatestImage();
                            if (i == null) return;
                            done = true;
                            Bitmap b = null;
                            try {
                                b = bitmap(i, s);
                            } catch (RuntimeException | OutOfMemoryError e) {
                                // 下面會提示失敗
                            }
                            i.close();
                            if (display != null) display.setSurface(null);
                            r.close();
                            if (b == null) captureFailed();
                            else if (panel != null) showShot(b);
                        }
                    }, handler);
                    int dpi = getResources().getDisplayMetrics().densityDpi;
                    // 一次授權只能建立一個虛擬螢幕，所以留著重複用
                    if (display == null) display = projection.createVirtualDisplay("translate", s.x, s.y, dpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, handler);
                    else {
                        display.resize(s.x, s.y, dpi);
                        display.setSurface(reader.getSurface());
                    }
                } catch (RuntimeException e) {
                    captureFailed();
                }
            }
        }, 120);
    }

    private void captureFailed() {
        Log.add(this, "擷取畫面失敗");
        hidePanel();
        Toast.makeText(this, "擷取畫面失敗，請重新開啟螢幕翻譯", Toast.LENGTH_LONG).show();
    }

    private static Bitmap bitmap(Image i, Point s) {
        Image.Plane p = i.getPlanes()[0];
        int stride = p.getRowStride() / p.getPixelStride();
        Bitmap b = Bitmap.createBitmap(stride, s.y, Bitmap.Config.ARGB_8888);
        b.copyPixelsFromBuffer(p.getBuffer());
        float k = Math.min(1f, 2400f / Math.max(s.x, s.y));
        return Bitmap.createScaledBitmap(Bitmap.createBitmap(b, 0, 0, s.x, s.y), Math.round(s.x * k), Math.round(s.y * k), true);
    }

    private void showShot(final Bitmap b) {
        core.net.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    MainActivity.savePhoto(OverlayService.this, b);
                    core.emit("shot", null);
                } catch (IOException e) {
                    core.emit("photoErr", null);
                }
            }
        });
        panel.setVisibility(View.VISIBLE);
    }

    // ---- 即時字幕 ----

    private void showCaption() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        LinearLayout bar = new LinearLayout(this);
        bar.setBackgroundColor(BLUE);
        TextView name = label("⠿ 拖曳", 14), smaller = label("A-", 16), bigger = label("A+", 16), close = label("✕", 20);
        smaller.setContentDescription("字幕縮小");
        bigger.setContentDescription("字幕放大");
        smaller.setOnClickListener(sizer(-1));
        bigger.setOnClickListener(sizer(1));
        close.setContentDescription("關閉字幕");
        close.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                stopSelf();
            }
        });
        bar.addView(name, new LinearLayout.LayoutParams(0, dp(40), 1));
        bar.addView(smaller, new LinearLayout.LayoutParams(dp(56), dp(40)));
        bar.addView(bigger, new LinearLayout.LayoutParams(dp(56), dp(40)));
        bar.addView(close, new LinearLayout.LayoutParams(dp(56), dp(40)));
        box.addView(bar);
        final android.content.SharedPreferences prefs = getSharedPreferences("overlay", MODE_PRIVATE);
        box.addView(core.web, new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, dp(prefs.getInt("height", 150))));
        TextView grip = label("━━━", 12); // 按住上下拉，調整字幕框高度
        grip.setBackgroundColor(0xF0101418);
        grip.setContentDescription("上下拉動調整高度");
        grip.setOnTouchListener(new View.OnTouchListener() {
            private float y0;
            private int h0;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (core == null) return true;
                android.view.ViewGroup.LayoutParams lp = core.web.getLayoutParams();
                if (e.getAction() == MotionEvent.ACTION_DOWN) {
                    y0 = e.getRawY();
                    h0 = lp.height;
                } else if (e.getAction() == MotionEvent.ACTION_MOVE) {
                    lp.height = Math.max(dp(70), Math.min(screen().y * 2 / 3, h0 + (int) (e.getRawY() - y0)));
                    core.web.setLayoutParams(lp);
                } else prefs.edit().putInt("height", Math.round(lp.height / getResources().getDisplayMetrics().density)).apply();
                return true;
            }
        });
        box.addView(grip, new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, dp(26)));
        LayoutParams p = window(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, LayoutParams.FLAG_NOT_FOCUSABLE | LayoutParams.FLAG_LAYOUT_NO_LIMITS | LayoutParams.FLAG_KEEP_SCREEN_ON);
        p.y = Math.max(0, screen().y - dp(170 + prefs.getInt("height", 150)));
        name.setOnTouchListener(new Drag(box, p, null, null));
        panel = box;
        wm.addView(box, p);
    }

    private View.OnClickListener sizer(final int step) {
        return new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (core != null) core.emit("size", step);
            }
        };
    }

    /** 拖曳視窗；沒有移動就算點一下或長按。 */
    private class Drag implements View.OnTouchListener {
        private final View window;
        private final LayoutParams p;
        private final Runnable tap, hold;
        private float x0, y0;
        private int px, py;
        private boolean moved;

        Drag(View window, LayoutParams p, Runnable tap, Runnable hold) {
            this.window = window;
            this.p = p;
            this.tap = tap;
            this.hold = hold;
        }

        @Override
        public boolean onTouch(View v, MotionEvent e) {
            switch (e.getAction()) {
                case MotionEvent.ACTION_DOWN:
                    x0 = e.getRawX();
                    y0 = e.getRawY();
                    px = p.x;
                    py = p.y;
                    moved = false;
                    if (hold != null) handler.postDelayed(hold, 600);
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
                    if (!moved && Math.hypot(dx, dy) < ViewConfiguration.get(OverlayService.this).getScaledTouchSlop()) return true;
                    moved = true;
                    if (hold != null) handler.removeCallbacks(hold);
                    Point s = screen();
                    if (p.width != LayoutParams.MATCH_PARENT) p.x = Math.max(0, Math.min(s.x - window.getWidth(), px + (int) dx));
                    p.y = Math.max(0, Math.min(s.y - window.getHeight(), py + (int) dy));
                    if (window.isAttachedToWindow()) wm.updateViewLayout(window, p);
                    return true;
                case MotionEvent.ACTION_UP:
                    if (hold != null) handler.removeCallbacks(hold);
                    if (!moved && tap != null && e.getEventTime() - e.getDownTime() < 600) tap.run();
                    return true;
                default:
                    if (hold != null) handler.removeCallbacks(hold);
                    return true;
            }
        }
    }

    // ---- 給 overlay.html 呼叫 ----

    private class Page {
        @JavascriptInterface
        public void close() {
            handler.post(new Runnable() { @Override public void run() { hidePanel(); } });
        }

        /** 字幕畫面準備好了，開始聽手機內部的聲音。 */
        @JavascriptInterface
        public void hear(final String language) {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    if (projection != null && cue == null && core != null) (cue = new Cue(core, projection, language)).start();
                }
            });
        }
    }

    private void clear() {
        running = "";
        if (cue != null) cue.quit();
        cue = null;
        if (bubble != null) wm.removeView(bubble);
        if (panel != null) wm.removeView(panel);
        bubble = panel = null;
        if (display != null) display.release();
        display = null;
        if (projection != null) {
            MediaProjection p = projection;
            projection = null;
            p.stop();
        }
        if (core != null) core.shutdown();
        core = null;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        clear();
        super.onDestroy();
    }
}
