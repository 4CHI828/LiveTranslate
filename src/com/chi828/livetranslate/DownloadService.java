package com.chi828.livetranslate;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/** 下載模型時的前景服務：離開 App 也繼續，通知列顯示進度。真正的下載在 Models。 */
public class DownloadService extends Service {
    private static final int ID = 2;
    private static volatile DownloadService self;

    static void begin(Context c) {
        try {
            c.startForegroundService(new Intent(c, DownloadService.class));
        } catch (RuntimeException e) { // 系統不准在背景啟動；下載照常，只是離開 App 可能中斷
            Log.add(c, "下載服務啟動失敗：" + e.getClass().getSimpleName());
        }
    }

    static void show(Context c, String text, int pct) {
        if (self != null) manager(c).notify(ID, note(c, text, pct));
    }

    /** 全部下載完了。服務可能還沒啟動完，onStartCommand 會自己再檢查一次。 */
    static void end() {
        DownloadService s = self;
        if (s != null) s.stopSelf();
    }

    private static NotificationManager manager(Context c) {
        return (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
    }

    private static Notification note(Context c, String text, int pct) {
        manager(c).createNotificationChannel(new NotificationChannel("download", "下載模型", NotificationManager.IMPORTANCE_LOW));
        Notification.Builder b = new Notification.Builder(c, "download").setSmallIcon(android.R.drawable.stat_sys_download).setContentTitle(text)
                .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).setOnlyAlertOnce(true).setOngoing(true);
        return b.setProgress(100, pct, pct < 0).build();
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        self = this;
        Notification n = note(this, "正在下載", -1);
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else startForeground(ID, n);
        if (!Models.get(this).busy()) stopSelf();
        return START_NOT_STICKY;
    }

    /** Android 15 以上：系統限制一天最多 6 小時，時間到要自己停。（編譯用的 SDK 沒有這個方法，所以沒有 @Override） */
    public void onTimeout(int startId, int type) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        self = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
