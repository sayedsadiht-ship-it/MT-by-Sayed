-keepattributes JavascriptInterface
-keepattributes *Annotation*,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.mymoneytracker.app.StorageBridge { *; }
-keep class com.mymoneytracker.app.MainActivity { *; }
-dontwarn android.webkit.**
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }
-keep class com.google.android.gms.auth.api.identity.** { *; }
-keep class kotlinx.coroutines.** { *; }
-dontwarn androidx.credentials.**
-dontwarn com.google.android.libraries.identity.googleid.**
-dontwarn com.google.android.gms.**
