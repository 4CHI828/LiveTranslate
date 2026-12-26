package kotlin.jvm.internal;

/** sherpa-onnx 的類別是 Kotlin 寫的，只用到這兩個檢查函式，自己補上就不用包整個 Kotlin 函式庫。 */
public class Intrinsics {
    public static boolean areEqual(Object a, Object b) {
        return a == null ? b == null : a.equals(b);
    }

    public static void checkNotNullParameter(Object v, String name) {
        if (v == null) throw new NullPointerException(name);
    }
}
