package com.chi828.livetranslate;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.provider.Settings;

import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerResult;
import com.k2fsa.sherpa.onnx.OfflineStream;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** 「一鍵測試」裡要用到手機功能的部分。正常就回傳說明，有問題就丟出例外，訊息直接給使用者看。 */
class SelfTest {
    /** 不是壞掉，只是還沒下載或還沒允許。 */
    static class Skip extends RuntimeException {
        Skip(String s) { super(s); }
    }

    private static final String SAY = "今天天氣很好，我們去車站。";

    static String run(Core core, String kind) throws Exception {
        switch (kind) {
            case "camera": return camera(core);
            case "mic": return mic(core);
            case "say": return say(core);
            case "hear": return hear(core);
            case "float":
                if (!Settings.canDrawOverlays(core)) throw new Skip("還沒允許，第一次使用時會問");
                return "已允許";
            default: throw new IllegalArgumentException(kind);
        }
    }

    /** 相機 App 是透過 PhotoProvider 把照片寫進來的，寫寫看。 */
    private static String camera(Core core) throws IOException {
        File f = PhotoProvider.shot(core);
        f.delete();
        try (OutputStream out = core.getContentResolver().openOutputStream(PhotoProvider.URI)) {
            out.write(new byte[]{1, 2, 3});
        }
        long n = f.length();
        f.delete();
        if (n != 3) throw new IOException("照片存不進來");
        return "照片存得進來";
    }

    private static String mic(Core core) {
        if (!core.hasMic(core.getPackageName())) throw new IllegalStateException("沒有麥克風權限");
        int rate = 16000, size = Math.max(rate, AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT));
        AudioRecord r = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
        try {
            r.startRecording();
            short[] s = new short[rate];
            int n = 0, peak = 0;
            for (int got; n < s.length && (got = r.read(s, n, s.length - n)) > 0; ) n += got;
            for (int i = 0; i < n; i++) peak = Math.max(peak, Math.abs(s[i]));
            if (n == 0) throw new IllegalStateException("打不開，可能被其他 App 佔用");
            if (peak == 0) throw new IllegalStateException("打得開，但完全沒有聲音");
            return "收得到聲音，最大音量 " + Math.max(1, peak * 100 / 32768) + "%";
        } finally {
            r.release();
        }
    }

    private static File wav(Core core) {
        return new File(core.getCacheDir(), "test.wav");
    }

    /** 把一句話唸成檔案，不會出聲；下一項再拿這個檔案測離線語音。 */
    private static String say(Core core) throws Exception {
        File f = wav(core);
        f.delete();
        String bad = core.speakToFile(SAY, "zh-TW", f);
        if (bad != null) throw new IllegalStateException(bad);
        int[] rate = new int[1];
        float[] s = samples(Core.bytes(new FileInputStream(f)), rate);
        if (s.length < rate[0] / 2) throw new IllegalStateException("唸出來的聲音是空的");
        return "中文語音正常";
    }

    private static String hear(Core core) throws Exception {
        if (Models.asr(core) == null) throw new Skip("還沒下載，到「離線語音模型」下載");
        File f = wav(core);
        if (!f.exists()) throw new Skip("朗讀沒有成功，沒有聲音可以測");
        int[] rate = new int[1];
        float[] s = samples(Core.bytes(new FileInputStream(f)), rate);
        f.delete();
        OfflineRecognizer asr = Cue.model(core, "auto");
        try {
            OfflineStream st = asr.createStream();
            try {
                st.acceptWaveform(s, rate[0]);
                asr.decode(st);
                OfflineRecognizerResult r = asr.getResult(st);
                String t = r.getText().trim();
                if (!t.contains("今天") && !t.contains("天气") && !t.contains("车站")) throw new IllegalStateException("聽錯了：" + (t.isEmpty() ? "沒有聽到字" : t));
                return "聽得正確";
            } finally {
                st.release();
            }
        } finally {
            asr.release();
        }
    }

    /** 讀 16 位元的 WAV，多聲道只取第一軌。 */
    static float[] samples(byte[] b, int[] rate) throws IOException {
        ByteBuffer d = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
        int channels = 1, bits = 16;
        for (int at = 12; at + 8 <= b.length; ) {
            String id = new String(b, at, 4, "US-ASCII");
            long size = d.getInt(at + 4) & 0xffffffffL;
            at += 8;
            if (id.equals("fmt ")) {
                channels = Math.max(1, d.getShort(at + 2));
                rate[0] = d.getInt(at + 4);
                bits = d.getShort(at + 14);
            } else if (id.equals("data")) {
                if (bits != 16 || rate[0] <= 0) throw new IOException("聲音格式不支援");
                int n = (int) Math.min(size == 0 ? Long.MAX_VALUE : size, b.length - at) / 2 / channels; // 有些引擎不會回頭補上長度
                float[] s = new float[n];
                for (int i = 0; i < n; i++) s[i] = d.getShort(at + i * 2 * channels) / 32768f;
                return s;
            }
            at += (int) Math.min(size + (size & 1), b.length);
        }
        throw new IOException("沒有聲音資料");
    }
}
