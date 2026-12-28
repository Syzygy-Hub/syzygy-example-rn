package com.syzygyhub.example

import com.facebook.react.modules.network.NetworkingModule
import okhttp3.Interceptor
import okhttp3.Response

/**
 * React Native on Android follows redirects and keeps custom headers, so an API key could be
 * sent on to another server. This removes key headers from any request whose scheme, host or
 * port differs from the one the app asked for. (`Authorization` is already removed by OkHttp,
 * and on iOS React Native drops all headers when it follows a redirect.)
 *
 * Copy this into an app that sends an API key with `syzygy-ai-rn`, and call [install] once.
 */
object KeepApiKeyOnItsServer : Interceptor {
  private val keyHeaders = listOf("x-api-key", "api-key", "x-goog-api-key")

  fun install() {
    NetworkingModule.setCustomClientBuilder { builder -> builder.addNetworkInterceptor(this) }
  }

  override fun intercept(chain: Interceptor.Chain): Response {
    val asked = chain.call().request().url
    val request = chain.request()
    val going = request.url
    if (asked.scheme == going.scheme && asked.host == going.host && asked.port == going.port) {
      return chain.proceed(request)
    }
    val stripped = request.newBuilder()
    keyHeaders.forEach { stripped.removeHeader(it) }
    return chain.proceed(stripped.build())
  }
}
