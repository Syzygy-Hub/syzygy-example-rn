package com.syzygyhub.example.showcase

import android.util.Base64
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.io.IOException
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

/**
 * A web server inside the app with one picture, `/photo.png`, for the "Images" showcase page. It
 * listens on this device only, so nothing leaves it.
 */
class ShowcaseImageServer(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var server: ServerSocket? = null

  override fun getName(): String = "ShowcaseImageServer"

  /** Resolves to the port. */
  @ReactMethod
  fun start(pngBase64: String, promise: Promise) {
    stop()
    try {
      val picture = Base64.decode(pngBase64, Base64.DEFAULT)
      val socket = ServerSocket(0, BACKLOG, InetAddress.getByName("127.0.0.1"))
      server = socket
      thread(isDaemon = true) { serve(socket, picture) }
      promise.resolve(socket.localPort)
    } catch (error: IOException) {
      promise.reject("image_server", error)
    }
  }

  @ReactMethod
  fun stop() {
    server?.close()
    server = null
  }

  override fun invalidate() {
    stop()
    super.invalidate()
  }

  private fun serve(socket: ServerSocket, picture: ByteArray) {
    while (!socket.isClosed) {
      try {
        socket.accept().use { answer(it, picture) }
      } catch (_: IOException) {
        // The server was stopped, or one client went away.
      }
    }
  }

  private fun answer(client: Socket, picture: ByteArray) {
    client.soTimeout = READ_TIMEOUT_MS
    val lines = client.getInputStream().bufferedReader()
    val found = lines.readLine().orEmpty().startsWith("GET /photo.png ")
    while (!lines.readLine().isNullOrEmpty()) {
      // The headers are not needed.
    }
    val body = if (found) picture else ByteArray(0)
    val head =
        "HTTP/1.1 ${if (found) "200 OK" else "404 Not Found"}\r\n" +
            "Content-Type: ${if (found) "image/png" else "text/plain"}\r\n" +
            "Content-Length: ${body.size}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
    client.getOutputStream().apply {
      write(head.toByteArray() + body)
      flush()
    }
  }

  private companion object {
    const val BACKLOG = 8
    const val READ_TIMEOUT_MS = 2000
  }
}

/** Registers the native part of the showcase. */
class ShowcasePackage : ReactPackage {
  @Suppress("OVERRIDE_DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
      listOf(ShowcaseImageServer(reactContext))

  override fun createViewManagers(
      reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}
