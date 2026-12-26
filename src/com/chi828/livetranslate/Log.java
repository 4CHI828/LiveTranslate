package com.chi828.livetranslate;

import android.content.Context;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** 運作紀錄：只記步驟、狀態和錯誤代碼，不記翻譯的內容。最多留 150 KB。 */
final class Log {
    private static final int MAX = 150000, KEEP = 100000;

    private Log() {
    }

    static File file(Context c) {
        return new File(c.getFilesDir(), "log.txt");
    }

    static synchronized void add(Context c, String line) {
        try {
            File f = file(c);
            if (f.length() > MAX) {
                String old = read(c);
                old = old.substring(Math.max(0, old.length() - KEEP));
                try (FileOutputStream out = new FileOutputStream(f)) {
                    out.write(old.substring(old.indexOf('\n') + 1).getBytes("UTF-8"));
                }
            }
            try (FileOutputStream out = new FileOutputStream(f, true)) {
                out.write((new SimpleDateFormat("MM-dd HH:mm:ss.SSS", Locale.US).format(new Date()) + "  " + line.replace('\n', '⏎') + "\n").getBytes("UTF-8"));
            }
        } catch (IOException | RuntimeException e) {
            // 記不到就算了，不能影響功能
        }
    }

    static synchronized String read(Context c) {
        try {
            return Core.read(new FileInputStream(file(c)));
        } catch (IOException e) {
            return "";
        }
    }

    /** 閃退時把原因寫下來，再交給系統處理。 */
    static void watch(final Context c) {
        final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
        if (old instanceof Watcher) return;
        Thread.setDefaultUncaughtExceptionHandler(new Watcher(c.getApplicationContext(), old));
    }

    private static class Watcher implements Thread.UncaughtExceptionHandler {
        private final Context c;
        private final Thread.UncaughtExceptionHandler old;

        Watcher(Context c, Thread.UncaughtExceptionHandler old) {
            this.c = c;
            this.old = old;
        }

        @Override
        public void uncaughtException(Thread t, Throwable e) {
            StringWriter w = new StringWriter();
            e.printStackTrace(new PrintWriter(w));
            String s = w.toString();
            add(c, "✖ 閃退 " + t.getName() + "：" + s.substring(0, Math.min(3000, s.length())));
            if (old != null) old.uncaughtException(t, e);
        }
    }
}
