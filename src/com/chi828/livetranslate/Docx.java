package com.chi828.livetranslate;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Enumeration;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

/** Word 檔就是 zip：只換掉內文那一個檔，其他照抄。邊讀邊寫，圖片很多的大檔也不會用光記憶體。 */
class Docx {
    static final String BODY = "word/document.xml";

    static void write(File from, byte[] body, OutputStream to) throws IOException {
        try (ZipFile zip = new ZipFile(from); ZipOutputStream out = new ZipOutputStream(to)) {
            byte[] buf = new byte[65536];
            for (Enumeration<? extends ZipEntry> all = zip.entries(); all.hasMoreElements(); ) {
                ZipEntry e = all.nextElement();
                out.putNextEntry(new ZipEntry(e.getName()));
                if (e.getName().equals(BODY)) out.write(body);
                else try (InputStream in = zip.getInputStream(e)) {
                    for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                }
                out.closeEntry();
            }
        }
    }
}
