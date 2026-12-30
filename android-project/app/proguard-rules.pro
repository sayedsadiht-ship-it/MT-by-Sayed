-keepattributes JavascriptInterface
-keepattributes *Annotation*,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.mymoneytracker.app.StorageBridge { *; }
-keep class com.mymoneytracker.app.MainActivity { *; }
-dontwarn android.webkit.**
