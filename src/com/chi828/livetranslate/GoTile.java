package com.chi828.livetranslate;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** 快速設定面板的按鈕：按一下直接打開某個功能。 */
public abstract class GoTile extends TileService {
    public static class Voice extends GoTile {
        @Override String go() { return "voice"; }
    }

    public static class Photo extends GoTile {
        @Override String go() { return "photo"; }
    }

    public static class Talk extends GoTile {
        @Override String go() { return "talk"; }
    }

    abstract String go();

    /** 打開 App 的某個功能，桌面小工具也用這個。每個功能要有自己的編號，不然系統會當成同一個。 */
    static PendingIntent open(Context c, String go) {
        Intent i = new Intent(c, MainActivity.class).setAction("com.chi828.livetranslate.OPEN").putExtra("go", go).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, go.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void onStartListening() {
        Tile t = getQsTile();
        if (t == null) return;
        t.setState(Tile.STATE_INACTIVE); // 這是捷徑，沒有開和關
        t.updateTile();
    }

    @Override
    public void onClick() {
        Runnable r = new Runnable() {
            @Override
            public void run() {
                if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(open(GoTile.this, go()));
                else startActivityAndCollapse(new Intent(GoTile.this, MainActivity.class).setAction("com.chi828.livetranslate.OPEN").putExtra("go", go()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        };
        if (isLocked()) unlockAndRun(r);
        else r.run();
    }
}
