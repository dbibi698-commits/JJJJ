package com.example.videogram

import android.content.Context
import android.net.Uri
import android.util.Base64
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object GitHubStorage {
    // GitHub video store setup:
    // 1) GitHub e ekta repo banao, jemon: videogram-videos
    // 2) Fine-grained token banao, oi repo te Contents: Read and write permission dao
    // 3) Niche OWNER, REPO, TOKEN boshao
    // Warning: Token app er bhitore rakha public app er jonno safe na.
    // Chhoto / personal test er jonno thik ache. Boro app hole backend server lagbe.
    const val OWNER = "dbibi698-commits"
    const val REPO = "videogram-videos"
    const val BRANCH = "main"
    const val TOKEN = "YOUR_GITHUB_TOKEN"

    fun isConfigured(): Boolean {
        return OWNER != "YOUR_GITHUB_USERNAME" && TOKEN != "YOUR_GITHUB_TOKEN"
    }

    fun upload(context: Context, uri: Uri, caption: String): String? {
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: return null

        // GitHub Contents API diye boro video bhalo hobe na.
        // 25 MB er beshi hole ekhanei stop.
        if (bytes.size > 25 * 1024 * 1024) return null

        val fileName = "videos/${System.currentTimeMillis()}.mp4"
        val apiUrl = "https://api.github.com/repos/$OWNER/$REPO/contents/$fileName"
        val body = JSONObject().apply {
            put("message", "Upload video: $caption")
            put("content", Base64.encodeToString(bytes, Base64.NO_WRAP))
            put("branch", BRANCH)
        }

        val connection = URL(apiUrl).openConnection() as HttpURLConnection
        connection.requestMethod = "PUT"
        connection.doOutput = true
        connection.setRequestProperty("Authorization", "Bearer $TOKEN")
        connection.setRequestProperty("Accept", "application/vnd.github+json")
        connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28")
        connection.setRequestProperty("Content-Type", "application/json")

        connection.outputStream.use { out ->
            out.write(body.toString().toByteArray(Charsets.UTF_8))
        }

        val response = if (connection.responseCode in 200..299) {
            connection.inputStream.bufferedReader().use { it.readText() }
        } else {
            return null
        }
        val json = JSONObject(response)
        return json.optJSONObject("content")?.optString("download_url")
    }
}
