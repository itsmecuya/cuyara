# CUYARA Pro — ProGuard / R8 Keep Rules
# Salin aturan ini ke android/app/proguard-rules.pro

-keep class com.cuyara.pro.** { *; }
-keepclassmembers class com.cuyara.pro.** { *; }

# Capacitor core & WebView JS bridge
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}

# Embedded Node.js / JNI bridge (jika libnode.so ditambahkan)
-keep class * { native <methods>; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-dontwarn okhttp3.**
-dontwarn org.conscrypt.**
