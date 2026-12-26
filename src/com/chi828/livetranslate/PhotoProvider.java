package com.chi828.livetranslate;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** 讓相機 App 存照片、讓系統安裝程式讀更新檔、把翻好的圖分享出去。只認這三個檔案，其他網址都不給。 */
public class PhotoProvider extends ContentProvider {
    private static final String BASE = "content://com.chi828.livetranslate.photo/";
    static final Uri URI = Uri.parse(BASE + "shot.jpg"), UPDATE = Uri.parse(BASE + "update.apk"), DONE = Uri.parse(BASE + "translated.jpg");

    static File shot(Context c) {
        return new File(c.getCacheDir(), "shot.jpg");
    }

    static File update(Context c) {
        return new File(c.getCacheDir(), "update.apk");
    }

    static File done(Context c) {
        return new File(c.getCacheDir(), "translated.jpg");
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (uri.equals(UPDATE)) return ParcelFileDescriptor.open(update(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
        if (uri.equals(DONE)) return ParcelFileDescriptor.open(done(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
        if (!uri.equals(URI)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(shot(getContext()), ParcelFileDescriptor.parseMode(mode));
    }

    @Override
    public Cursor query(Uri uri, String[] columns, String where, String[] args, String order) {
        File f = uri.equals(UPDATE) ? update(getContext()) : uri.equals(DONE) ? done(getContext()) : shot(getContext());
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        c.addRow(new Object[]{f.getName(), f.length()});
        return c;
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return uri.equals(UPDATE) ? "application/vnd.android.package-archive" : "image/jpeg"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String where, String[] args) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String where, String[] args) { return 0; }
}
