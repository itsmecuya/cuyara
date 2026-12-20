# CUYARA Pro — ProGuard / R8 Keep Rules
# Application ID: com.cuyara.pro | Developer: SURYA ALFARIZKY — @ITSME.CUYA

-keep class com.cuyara.pro.** { *; }
-keepclassmembers class com.cuyara.pro.** { *; }

# Keep JNI native methods and callbacks invoked from C++
-keepclasseswithmembernames class * {
    native <methods>;
}
-keepclassmembers class com.cuyara.pro.CuyaraNodeBridge {
    public void onNativeStatus(java.lang.String, java.lang.String);
    public void onNativeLog(java.lang.String, java.lang.String);
    public void onNativeError(java.lang.String, java.lang.String);
}

# Keep WebView JavaScript interfaces
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-dontwarn okhttp3.**
-dontwarn org.conscrypt.**

# FFmpegKitNext is loaded reflectively by NativeMediaBridge.
-keep class com.arthenica.ffmpegkit.** { *; }
-dontwarn com.arthenica.ffmpegkit.**
