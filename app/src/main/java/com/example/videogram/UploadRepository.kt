package com.example.videogram

import android.content.Context
import android.net.Uri
import java.io.DataOutputStream
import java.net.HttpURLConnection
import java.net.URL

object UploadRepository {
    // Nijer server ready hole ekhane real URL boshao.
    const val UPLOAD_URL = "https://example.com/upload"

    fun upload(context: Context, uri: Uri, caption: String): Boolean {
        val boundary = "VideoGramBoundary${System.currentTimeMillis()}"
        val connection = URL(UPLOAD_URL).openConnection() as HttpURLConnection
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")

        DataOutputStream(connection.outputStream).use { out ->
            out.writeBytes("--$boundary\r\n")
            out.writeBytes("Content-Disposition: form-data; name=\"caption\"\r\n\r\n")
            out.writeBytes("$caption\r\n")
            out.writeBytes("--$boundary\r\n")
            out.writeBytes("Content-Disposition: form-data; name=\"video\"; filename=\"video.mp4\"\r\n")
            out.writeBytes("Content-Type: video/mp4\r\n\r\n")
            context.contentResolver.openInputStream(uri)?.use { input ->
                input.copyTo(out)
            }
            out.writeBytes("\r\n--$boundary--\r\n")
            out.flush()
        }
        return connection.responseCode in 200..299
    }
}
