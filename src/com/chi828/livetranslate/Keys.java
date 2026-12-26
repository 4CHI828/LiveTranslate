package com.chi828.livetranslate;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** 使用者自己申請的翻譯服務金鑰。用手機安全晶片裡的鑰匙加密後才存檔，網頁那邊讀不到，也不會進備份檔。 */
final class Keys {
    private static final String ALIAS = "service-keys";

    private Keys() {
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("keys", Context.MODE_PRIVATE);
    }

    private static SecretKey secret() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    static boolean has(Context c, String service) {
        return prefs(c).contains(service);
    }

    /** 空字串代表刪除。 */
    static boolean set(Context c, String service, String key) {
        try {
            if (key.isEmpty()) return prefs(c).edit().remove(service).commit();
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.ENCRYPT_MODE, secret());
            String v = Base64.encodeToString(x.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(x.doFinal(key.getBytes("UTF-8")), Base64.NO_WRAP);
            return prefs(c).edit().putString(service, v).commit();
        } catch (Exception e) {
            Log.add(c, "金鑰存不進去：" + e.getClass().getSimpleName());
            return false;
        }
    }

    static String get(Context c, String service) {
        try {
            String[] v = prefs(c).getString(service, "").split(":");
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.DECRYPT_MODE, secret(), new GCMParameterSpec(128, Base64.decode(v[0], Base64.NO_WRAP)));
            return new String(x.doFinal(Base64.decode(v[1], Base64.NO_WRAP)), "UTF-8");
        } catch (Exception e) {
            return null; // 換手機還原後舊的解不開，要重新填
        }
    }
}
