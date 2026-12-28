package com.chi828.livetranslate;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;

import com.k2fsa.sherpa.onnx.OfflineModelConfig;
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

/** 一直聽手機播放的聲音（有 projection）或麥克風（沒有），用離線模型辨識成文字。人聲偵測切句，還沒講完也會先給目前聽到的內容。 */
class Cue extends Thread {
    private static final int RATE = 16000, STEP = RATE / 10;

    private final Core core;
    private final MediaProjection projection;
    private final String language;
    private volatile boolean quit;
    volatile boolean paused;
    private long heard; // 以下只給運作紀錄看，不含內容
    private float loudest;
    private int lines, chars;

    Cue(Core core, MediaProjection projection, String language) {
        super("cue");
        this.core = core;
        this.projection = projection;
        this.language = language;
    }

    static OfflineRecognizer model(Core core, String language) {
        File dir = Models.asr(core);
        OfflineSenseVoiceModelConfig sv = new OfflineSenseVoiceModelConfig();
        sv.setModel(new File(dir, "model.int8.onnx").getPath());
        sv.setLanguage(language);
        sv.setUseInverseTextNormalization(true);
        OfflineModelConfig mc = new OfflineModelConfig();
        mc.setSenseVoice(sv);
        mc.setTokens(new File(dir, "tokens.txt").getPath());
        mc.setNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors())));
        OfflineRecognizerConfig rc = new OfflineRecognizerConfig();
        rc.setModelConfig(mc);
        return new OfflineRecognizer(null, rc);
    }

    void quit() {
        quit = true;
        interrupt();
    }

    @Override
    public void run() {
        AudioRecord rec = null;
        Vad vad = null;
        OfflineRecognizer asr = null;
        try {
            if (Models.asr(core) == null) throw new IllegalStateException("還沒下載語音模型");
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

            asr = model(core, language);
            listen(rec, vad, asr);
            core.emit("cueState", "end"); // 停止之後，最後一段也辨識完了
        } catch (Throwable e) { // 包含載入不了 .so 的 Error
            core.log("離線語音停止：" + e.getClass().getSimpleName() + " " + e.getMessage());
            if (!quit) core.emit("cueErr", String.valueOf(e.getMessage()));
        } finally {
            if (rec != null) {
                rec.release();
                core.log("離線語音結束：聽了 " + heard / RATE + " 秒，最大音量 " + Math.round(loudest * 100) + "%，" + lines + " 句 " + chars + " 字");
            }
            if (asr != null) asr.release();
            if (vad != null) vad.release();
        }
    }

    private void listen(AudioRecord rec, Vad vad, OfflineRecognizer asr) {
        short[] pcm = new short[STEP];
        float[] now = new float[RATE * 12]; // 這句目前為止的聲音，開頭先留一點避免漏掉字頭
        int n = 0, tried = 0, quiet = 0;
        boolean talking = false;
        while (!quit) {
            int got = rec.read(pcm, 0, STEP);
            if (got <= 0) {
                if (quit) return;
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
            if (ended) n = tried = 0;
            else if (talking && n - tried >= RATE) { // 每多一秒就先辨識一次
                tried = n;
                decode(asr, now, n, false);
            }
        }
        if (projection == null && talking && n > 0) decode(asr, now, n, true); // 話還沒說完就按停止，把剩下的也辨識完
    }

    /** 前後各補一點靜音，字頭字尾比較不會漏。 */
    private void decode(OfflineRecognizer asr, float[] s, int n, boolean last) {
        float[] x = new float[n + RATE * 6 / 10];
        System.arraycopy(s, 0, x, RATE / 5, n);
        OfflineStream st = asr.createStream();
        try {
            st.acceptWaveform(x, RATE);
            asr.decode(st);
            OfflineRecognizerResult r = asr.getResult(st);
            say(r.getText().trim(), r.getLang(), last);
        } finally {
            st.release();
        }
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
