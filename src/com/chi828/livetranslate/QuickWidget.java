package com.chi828.livetranslate;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

/** 桌面小工具：四個功能，按一下直接打開。 */
public class QuickWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setOnClickPendingIntent(R.id.w_text, GoTile.open(c, "text"));
        v.setOnClickPendingIntent(R.id.w_photo, GoTile.open(c, "photo"));
        v.setOnClickPendingIntent(R.id.w_voice, GoTile.open(c, "voice"));
        v.setOnClickPendingIntent(R.id.w_talk, GoTile.open(c, "talk"));
        m.updateAppWidget(ids, v);
    }
}
