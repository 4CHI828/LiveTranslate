package com.chi828.livetranslate;

import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;

/** 解開 .bz2（Android 沒有內建）。從通話錄音-奇奇828 的 Bzip2.kt 改寫；完整性另外用 SHA-256 檢查。 */
class Bzip2 extends InputStream {
    private final InputStream src;
    private long bitBuf;
    private int bitCnt;
    private final byte[] inBuf = new byte[1 << 16];
    private int inPos, inLen;
    private final int blockMax;
    private final int[] tt;
    private int count, tPos, runByte = -1, runLen, repeat;
    private boolean done;

    Bzip2(InputStream src) throws IOException {
        this.src = src;
        if (bits(8) != 'B' || bits(8) != 'Z' || bits(8) != 'h') throw new IOException("不是 bz2 檔");
        blockMax = (bits(8) - '0') * 100000;
        if (blockMax < 100000 || blockMax > 900000) throw bad();
        tt = new int[blockMax];
    }

    private static IOException bad() {
        return new IOException("bz2 資料損壞");
    }

    private int bits(int n) throws IOException {
        while (bitCnt < n) {
            if (inPos == inLen) {
                inLen = src.read(inBuf, 0, inBuf.length);
                inPos = 0;
                if (inLen <= 0) throw new EOFException("檔案不完整");
            }
            bitBuf = (bitBuf << 8) | (inBuf[inPos++] & 0xff);
            bitCnt += 8;
        }
        bitCnt -= n;
        return (int) ((bitBuf >>> bitCnt) & ((1L << n) - 1));
    }

    private boolean nextBlock() throws IOException {
        int a = bits(24), b = bits(24);
        bits(16);
        bits(16); // CRC
        if (a == 0x177245 && b == 0x385090) return false;
        if (a != 0x314159 || b != 0x265359 || bits(1) == 1) throw bad();
        int orig = bits(24), used = bits(16), nUse = 0;
        byte[] seq = new byte[256];
        for (int i = 0; i < 16; i++)
            if ((used & (0x8000 >>> i)) != 0) {
                int m = bits(16);
                for (int j = 0; j < 16; j++) if ((m & (0x8000 >>> j)) != 0) seq[nUse++] = (byte) (i * 16 + j);
            }
        int alpha = nUse + 2, groups = bits(3), nSel = bits(15);
        if (groups < 2 || groups > 6 || nSel == 0) throw bad();
        int[] order = {0, 1, 2, 3, 4, 5}, sel = new int[nSel];
        for (int k = 0; k < nSel; k++) {
            int j = 0;
            while (bits(1) == 1) if (++j >= groups) throw bad();
            int v = order[j];
            for (; j > 0; j--) order[j] = order[j - 1];
            sel[k] = order[0] = v;
        }
        // 各組的 Huffman 表
        int[][] limit = new int[groups][22], base = new int[groups][22], perm = new int[groups][258];
        int[] minLen = new int[groups];
        for (int g = 0; g < groups; g++) {
            int len = bits(5), mn = 99, mx = 0;
            int[] lens = new int[alpha];
            for (int s = 0; s < alpha; s++) {
                while (bits(1) == 1) len += bits(1) == 0 ? 1 : -1;
                if (len < 1 || len > 20) throw bad();
                lens[s] = len;
                mn = Math.min(mn, len);
                mx = Math.max(mx, len);
            }
            minLen[g] = mn;
            Arrays.fill(limit[g], 0, mn, -1);
            Arrays.fill(limit[g], mx + 1, 22, Integer.MAX_VALUE);
            for (int l = mn, code = 0, idx = 0; l <= mx; l++, code <<= 1) {
                base[g][l] = idx - code; // perm 的位置 = 碼 + base
                for (int s = 0; s < alpha; s++)
                    if (lens[s] == l) {
                        perm[g][idx++] = s;
                        code++;
                    }
                limit[g][l] = code - 1; // 這個長度最大的碼
            }
        }
        // MTF 和連續重複
        byte[] mtf = seq.clone();
        int[] freq = new int[256];
        int n = 0, gi = -1, left = 0, g = 0, run = 0, weight = 1;
        while (true) {
            if (left == 0) {
                if (++gi >= nSel) throw bad();
                g = sel[gi];
                left = 50;
            }
            left--;
            int l = minLen[g], code = bits(l);
            while (code > limit[g][l]) {
                if (++l > 20) throw bad();
                code = (code << 1) | bits(1);
            }
            int at = code + base[g][l];
            if (at < 0 || at >= alpha) throw bad();
            int sym = perm[g][at];
            if (sym <= 1) {
                run += weight << sym;
                weight <<= 1;
                if (run > blockMax) throw bad();
                continue;
            }
            if (run > 0) {
                int v = mtf[0] & 0xff;
                if (n + run > blockMax) throw bad();
                Arrays.fill(tt, n, n + run, v);
                freq[v] += run;
                n += run;
                run = 0;
                weight = 1;
            }
            if (sym == alpha - 1) break;
            byte v = mtf[sym - 1];
            System.arraycopy(mtf, 0, mtf, 1, sym - 1);
            mtf[0] = v;
            if (n >= blockMax) throw bad();
            tt[n++] = v & 0xff;
            freq[v & 0xff]++;
        }
        if (orig >= n) throw bad();
        // 還原 BWT
        int[] start = new int[256];
        for (int i = 0, sum = 0; i < 256; sum += freq[i++]) start[i] = sum;
        for (int i = 0; i < n; i++) tt[start[tt[i] & 0xff]++] |= i << 8;
        tPos = tt[orig] >>> 8;
        count = n;
        runByte = -1;
        runLen = 0;
        return true;
    }

    private int raw() {
        int e = tt[tPos];
        tPos = e >>> 8;
        count--;
        return e & 0xff;
    }

    @Override
    public int read() throws IOException {
        byte[] b = new byte[1];
        return read(b, 0, 1) < 0 ? -1 : b[0] & 0xff;
    }

    @Override
    public int read(byte[] out, int off, int len) throws IOException {
        int o = 0;
        while (o < len) {
            if (repeat > 0) {
                out[off + o++] = (byte) runByte;
                repeat--;
                continue;
            }
            if (count == 0 && (done || !nextBlock())) {
                done = true;
                break;
            }
            int c = raw();
            if (c == runByte) runLen++;
            else {
                runByte = c;
                runLen = 1;
            }
            out[off + o++] = (byte) c;
            if (runLen == 4) {
                repeat = count > 0 ? raw() : 0;
                runLen = 0;
                if (repeat == 0) runByte = c;
            }
        }
        return o == 0 && len > 0 ? -1 : o;
    }

    @Override
    public void close() throws IOException {
        src.close();
    }
}
