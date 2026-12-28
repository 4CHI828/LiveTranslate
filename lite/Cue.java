package com.chi828.livetranslate;

import android.media.projection.MediaProjection;

/** 精簡版：沒有離線語音模型。介面和 full/Cue.java 一樣，畫面上用得到它的地方都會收起來。 */
class Cue extends Thread {
    static final String EDITION = "lite";
    volatile boolean paused, drop;
    private final Core core;

    Cue(Core core, MediaProjection projection, String language) {
        this.core = core;
    }

    void quit() {
    }

    static void unload() {
    }

    static String once(Core core, String language, float[] s, int rate, long[] took) {
        throw new IllegalStateException("精簡版沒有離線語音模型");
    }

    @Override
    public void run() {
        core.emit("cueErr", "精簡版沒有離線語音模型");
    }
}
