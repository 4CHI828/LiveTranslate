package com.chi828.livetranslate;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 離線模型的下載、核對、刪除。每個檔案核對過 SHA-256 才改成正式檔名，所以有正式檔名就代表可以用。 */
class Models {
    interface Progress {
        void on(long done, long total) throws IOException;
    }

    /** 離線語音辨識（SenseVoice），跟通話錄音-奇奇828 用同一個檔案。 */
    private static final String ASR = "asr";
    private static final String ASR_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2";
    private static final long ASR_SIZE = 163002883L;
    static final Map<String, String> ASR_SHA = new HashMap<>();

    static {
        ASR_SHA.put("model.int8.onnx", "c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51");
        ASR_SHA.put("tokens.txt", "f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc");
    }

    private static Models one;
    private final Context app;
    /** 開著的畫面，進度都要通知。 */
    private final Set<Core> views = Collections.synchronizedSet(new HashSet<Core>());
    /** 排隊中和下載中的項目，值是最後一次的進度。 */
    private final Map<String, JSONObject> active = Collections.synchronizedMap(new LinkedHashMap<String, JSONObject>());
    private final ExecutorService work = Executors.newSingleThreadExecutor(); // 一次下載一個
    private final Set<String> stopped = Collections.synchronizedSet(new HashSet<String>());

    private Models(Context c) {
        app = c.getApplicationContext();
    }

    static synchronized Models get(Context c) {
        if (one == null) one = new Models(c);
        return one;
    }

    static File dir(Context c) {
        return new File(c.getNoBackupFilesDir(), "models");
    }

    void join(Core v) {
        views.add(v);
    }

    void leave(Core v) {
        views.remove(v);
    }

    boolean busy() {
        return !active.isEmpty();
    }

    private void emit(String type, Object data) {
        synchronized (views) {
            for (Core v : views) v.emit(type, data);
        }
    }

    /** 可以用的語音模型資料夾；還沒下載就是 null。 */
    static File asr(Context c) {
        File d = new File(dir(c), ASR);
        return new File(d, "model.int8.onnx").exists() && new File(d, "tokens.txt").exists() ? d : null;
    }

    void list() {
        JSONArray out = new JSONArray();
        File[] dirs = dir(app).listFiles();
        if (dirs != null) for (File d : dirs) {
            String[] names = d.list();
            if (names != null) for (String n : names) if (!n.endsWith(".part")) out.put(d.getName() + "/" + n);
        }
        emit("models", out);
        synchronized (active) {
            for (JSONObject o : active.values()) emit("model", o);
        }
    }

    void delete(String id) {
        stopped.add(id);
        if (id.matches("[a-z-]+")) wipe(new File(dir(app), id));
        list();
    }

    private static void wipe(File d) {
        File[] fs = d.listFiles();
        if (fs != null) for (File f : fs) f.delete();
        d.delete();
    }

    void download(final String id, final String files) {
        stopped.remove(id);
        if (active.containsKey(id)) return;
        boolean first = active.isEmpty();
        report(id, "progress", 0, null);
        if (first) DownloadService.begin(app);
        Log.add(app, "下載排隊 " + id);
        work.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    if (stopped.contains(id)) throw new IOException("已取消");
                    if (id.equals(ASR)) installAsr();
                    else installFiles(id, new JSONArray(files));
                    finish(id, "done", null);
                    list();
                } catch (Exception e) {
                    finish(id, stopped.contains(id) ? "stopped" : "error", e.getMessage());
                }
            }
        });
    }

    private void finish(String id, String state, String why) {
        active.remove(id);
        Log.add(app, "下載 " + id + " " + state + (why == null ? "" : "：" + why));
        report(id, state, state.equals("done") ? 100 : 0, why);
        if (active.isEmpty()) DownloadService.end();
    }

    private void report(String id, String state, int pct, String why) {
        try {
            JSONObject o = new JSONObject().put("id", id).put("state", state).put("pct", pct).put("why", why);
            if (state.equals("progress") || state.equals("install")) {
                active.put(id, o);
                DownloadService.show(app, (state.equals("install") ? "正在安裝模型" : "正在下載模型") + (active.size() > 1 ? "（還有 " + (active.size() - 1) + " 個）" : ""), pct);
            }
            emit("model", o);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 進度跨檔案累計；百分比有變才回報，使用者取消就丟例外中斷。 */
    private Progress progress(final String id, final String state, final long before, final long all) {
        return new Progress() {
            int last = -1;

            @Override
            public void on(long done, long total) throws IOException {
                if (stopped.contains(id)) throw new IOException("已取消");
                int pct = (int) Math.min(100, (before + done) * 100 / Math.max(1, Math.max(all, before + total)));
                if (pct != last) report(id, state, last = pct, null);
            }
        };
    }

    private void installFiles(String id, JSONArray files) throws Exception {
        if (!id.matches("[a-z-]+")) throw new IOException("bad id");
        File dir = new File(dir(app), id);
        long all = 0, done = 0;
        for (int i = 0; i < files.length(); i++) all += files.getJSONArray(i).getLong(2);
        needSpace(all + 50000000L);
        for (int i = 0; i < files.length(); i++) {
            JSONArray f = files.getJSONArray(i);
            String name = f.getString(0), url = f.getString(1);
            long size = f.getLong(2);
            if (name.contains("/") || !url.startsWith("https://")) throw new IOException("bad file");
            File to = new File(dir, name), part = new File(dir, name + ".part");
            if (size > 0 ? to.length() != size : !to.exists()) {
                Progress p = progress(id, "progress", done, all);
                try {
                    fetch(url, part, size, p);
                } catch (IOException e) {
                    if (stopped.contains(id)) throw e;
                    fetch(url.replace("https://cdn.jsdelivr.net/npm/", "https://unpkg.com/"), part, size, p); // 換另一個下載點
                }
                if (!sha(new FileInputStream(part), null).equals(f.getString(3))) {
                    part.delete();
                    throw new IOException("檔案核對不符，請再試一次");
                }
                if (!part.renameTo(to)) throw new IOException("存不進手機");
            }
            done += size;
        }
    }

    private void installAsr() throws Exception {
        if (asr(app) != null) return;
        needSpace(700000000L);
        File dir = new File(dir(app), ASR), arc = new File(dir, "asr.part");
        fetch(ASR_URL, arc, ASR_SIZE, progress(ASR, "progress", 0, ASR_SIZE));
        final Progress p = progress(ASR, "install", 0, ASR_SIZE);
        InputStream counted = new FilterInputStream(new FileInputStream(arc)) {
            long read;

            @Override
            public int read(byte[] b, int off, int len) throws IOException {
                int n = super.read(b, off, len);
                if (n > 0) p.on(read += n, ASR_SIZE);
                return n;
            }
        };
        try (InputStream tar = new Bzip2(counted)) {
            untar(tar, dir);
        } finally {
            arc.delete();
        }
        if (asr(app) == null) throw new IOException("壓縮檔裡缺少檔案");
    }

    private void needSpace(long bytes) throws IOException {
        File d = dir(app);
        d.mkdirs();
        if (d.getUsableSpace() < bytes) throw new IOException("手機空間不足，需要約 " + bytes / 1000000 + " MB");
    }

    /** 只取需要的檔案，核對過才改成正式檔名。 */
    static void untar(InputStream in, File dir) throws IOException {
        byte[] head = new byte[512];
        while (full(in, head) && head[0] != 0) {
            String name = new String(head, 0, 100, "UTF-8");
            name = name.substring(0, name.indexOf(0) < 0 ? 100 : name.indexOf(0));
            name = name.substring(name.lastIndexOf('/') + 1);
            final long size = Long.parseLong(new String(head, 124, 12, "US-ASCII").replace("\0", "").trim(), 8);
            String want = ASR_SHA.get(name);
            File part = new File(dir, name + ".part");
            InputStream one = new Limited(in, size);
            if (want == null) sha(one, null);
            else {
                try (OutputStream out = new FileOutputStream(part)) {
                    if (!sha(one, out).equals(want)) throw new IOException("檔案核對不符，請再試一次");
                }
                if (!part.renameTo(new File(dir, name))) throw new IOException("存不進手機");
            }
            int pad = (int) ((512 - size % 512) % 512);
            if (pad > 0 && !full(in, new byte[pad])) return;
        }
    }

    private static boolean full(InputStream in, byte[] b) throws IOException {
        for (int o = 0, n; o < b.length; o += n) if ((n = in.read(b, o, b.length - o)) < 0) return false;
        return true;
    }

    /** 只讀前 left 個位元組，關閉時不會關掉原本的串流。 */
    private static class Limited extends InputStream {
        private final InputStream in;
        private long left;

        Limited(InputStream in, long left) {
            this.in = in;
            this.left = left;
        }

        @Override
        public int read() throws IOException {
            byte[] b = new byte[1];
            return read(b, 0, 1) < 0 ? -1 : b[0] & 255;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (left == 0) return -1;
            int n = in.read(b, off, (int) Math.min(len, left));
            if (n < 0) throw new IOException("檔案不完整");
            left -= n;
            return n;
        }
    }

    /** 讀完並算出 SHA-256，out 不是 null 就順便寫出去。 */
    static String sha(InputStream from, OutputStream out) throws IOException {
        try (InputStream in = from) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) {
                d.update(buf, 0, n);
                if (out != null) out.write(buf, 0, n);
            }
            StringBuilder s = new StringBuilder();
            for (byte b : d.digest()) s.append(String.format("%02x", b));
            return s.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 下載到 to；上次下載到一半的會接著下載。size 是 0 代表不知道大小。 */
    static void fetch(String url, File to, long size, Progress p) throws IOException {
        to.getParentFile().mkdirs();
        long have = to.length();
        if (size > 0 && have == size) return;
        if (size == 0 || have > size) {
            to.delete();
            have = 0;
        }
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
            int code = c.getResponseCode();
            if (code != 200 && code != 206) throw new IOException("下載失敗（" + code + "）");
            if (code == 200) have = 0;
            long total = size > 0 ? size : c.getContentLengthLong();
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(to, have > 0)) {
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; p.on(have, total)) {
                    out.write(buf, 0, n);
                    have += n;
                }
            }
            if (total > 0 && have != total) throw new IOException("下載中斷，再按一次會接著下載");
        } finally {
            c.disconnect();
        }
    }
}
