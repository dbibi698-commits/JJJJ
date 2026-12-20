package com.example.videogram

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object FirebaseSync {
    // Firebase Realtime Database URL ekhane boshao.
    // Example: https://videogram-12345-default-rtdb.firebaseio.com
    // Ei URL secret na, app e rakha jabe.
    const val DATABASE_URL = "https://YOUR-PROJECT-default-rtdb.firebaseio.com"

    data class RemoteVideo(
        val username: String,
        val caption: String,
        val videoUrl: String,
        val type: String,
        val createdAt: Long
    )

    fun isConfigured(): Boolean = !DATABASE_URL.contains("YOUR-PROJECT")

    fun publishVideo(username: String, caption: String, videoUrl: String, type: String): Boolean {
        if (!isConfigured()) return false
        val body = JSONObject().apply {
            put("username", username)
            put("caption", caption)
            put("videoUrl", videoUrl)
            put("type", type)
            put("createdAt", System.currentTimeMillis())
        }
        val connection = URL("$DATABASE_URL/videos.json").openConnection() as HttpURLConnection
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        return connection.responseCode in 200..299
    }

    fun fetchVideos(): List<RemoteVideo> {
        if (!isConfigured()) return emptyList()
        val connection = URL("$DATABASE_URL/videos.json").openConnection() as HttpURLConnection
        connection.requestMethod = "GET"
        if (connection.responseCode !in 200..299) return emptyList()
        val text = connection.inputStream.bufferedReader().use { it.readText() }
        if (text.isBlank() || text == "null") return emptyList()
        val root = JSONObject(text)
        val result = mutableListOf<RemoteVideo>()
        val keys = root.keys()
        while (keys.hasNext()) {
            val item = root.optJSONObject(keys.next()) ?: continue
            val url = item.optString("videoUrl")
            if (url.isBlank()) continue
            result.add(
                RemoteVideo(
                    username = item.optString("username", "user"),
                    caption = item.optString("caption"),
                    videoUrl = url,
                    type = item.optString("type", "Reel"),
                    createdAt = item.optLong("createdAt")
                )
            )
        }
        return result.sortedByDescending { it.createdAt }
    }
}
