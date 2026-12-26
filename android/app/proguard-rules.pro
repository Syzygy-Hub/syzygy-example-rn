# React Native and most libraries ship their own consumer rules.
# Keep the native modules that are reached only from JavaScript.
-keep class com.oblador.keychain.** { *; }
-keep class com.swmansion.** { *; }
-keep class com.th3rdwave.safeareacontext.** { *; }
