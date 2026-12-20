package com.example.videogram

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object FirebaseSync {
    // Firebase Realtime Database URL ekhane boshao.
    // Example: https://videogram-12345-default-rtdb.firebaseio.com
    // Ei URL secret na, app e rakha jabe.
    const val DATABASE_URL = "https://instagram-copy-a58f0-default-rtdb.firebaseio.com"

    // Firebase Auth REST er jonno Web API key ekhane boshao (google-services.json lagbe na).
    const val FIREBASE_WEB_API_KEY = "AIzaSyDyLI_975p5PenjNeCdRmb-mp3ER6c8-_E"

    // 6-digit email/WhatsApp OTP + branded logo email er jonno custom backend/SMTP lagbe.
    // Sei backend er URL ekhane boshao. Firebase default email link flow te custom 6-digit code ashe na.
    const val AUTH_DOMAIN = "instagram-copy-a58f0.firebaseapp.com"
    const val PROJECT_ID = "instagram-copy-a58f0"
    const val STORAGE_BUCKET = "instagram-copy-a58f0.firebasestorage.app"
    const val MESSAGING_SENDER_ID = "806977326299"
    const val WEB_APP_ID = "1:806977326299:web:076e88786733739497d0fe"
    const val OTP_API_URL = "https://YOUR-OTP-BACKEND.example.com/send-otp"

    @Volatile var authToken: String? = null

    private fun authQuery(): String =
        if (authToken.isNullOrBlank()) "" else "?auth=$authToken"

    data class RemoteVideo(
        val username: String,
        val caption: String,
        val videoUrl: String,
        val type: String,
        val createdAt: Long
    )

    fun isConfigured(): Boolean = !DATABASE_URL.contains("YOUR-PROJECT")

    fun publishVideo(username: String, caption: String, videoUrl: String, type: String, category: String = "", description: String = "", audience: String = "Public", thumbnailUrl: String = ""): Boolean {
        if (!isConfigured()) return false
        val body = JSONObject().apply {
            put("username", username)
            put("caption", caption)
            put("videoUrl", videoUrl)
            put("type", type)
            put("category", category)
            put("description", description)
            put("audience", audience)
            put("thumbnailUrl", thumbnailUrl)
            put("createdAt", System.currentTimeMillis())
        }
        val connection = URL("$DATABASE_URL/videos.json" + authQuery()).openConnection() as HttpURLConnection
        connection.connectTimeout = 5000
        connection.readTimeout = 5000
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        return connection.responseCode in 200..299
    }

    fun fetchVideos(): List<RemoteVideo> {
        if (!isConfigured()) return emptyList()
        val connection = URL("$DATABASE_URL/videos.json" + authQuery()).openConnection() as HttpURLConnection
        connection.connectTimeout = 5000
        connection.readTimeout = 5000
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

    fun publishCallLink(username: String, url: String): Boolean {
        if (!isConfigured()) return false
        val body = JSONObject().apply {
            put("username", username)
            put("url", url)
            put("createdAt", System.currentTimeMillis())
        }
        val connection = URL("$DATABASE_URL/calls.json" + authQuery()).openConnection() as HttpURLConnection
        connection.connectTimeout = 5000
        connection.readTimeout = 5000
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        return connection.responseCode in 200..299
    }

    private fun authRequest(endpoint: String, body: JSONObject): Pair<Boolean, String> {
        if (FIREBASE_WEB_API_KEY.contains("YOUR-")) return Pair(false, "Firebase Web API key bosano nai")
        return try {
            val connection = URL(
                "https://identitytoolkit.googleapis.com/v1/$endpoint?key=$FIREBASE_WEB_API_KEY"
            ).openConnection() as HttpURLConnection
            connection.connectTimeout = 8000
            connection.readTimeout = 8000
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val text = if (connection.responseCode in 200..299)
                connection.inputStream.bufferedReader().use { it.readText() }
            else connection.errorStream?.bufferedReader()?.use { it.readText() } ?: ""
            val json = JSONObject(text.ifBlank { "{}" })
            if (connection.responseCode in 200..299) {
                val token = json.optString("idToken")
                if (token.isNotBlank()) authToken = token
                Pair(true, token)
            } else {
                Pair(false, json.optJSONObject("error")?.optString("message", "Auth fail") ?: "Auth fail")
            }
        } catch (e: Exception) {
            Pair(false, e.message ?: "Network error")
        }
    }

    fun signUp(email: String, password: String): Pair<Boolean, String> =
        authRequest("accounts:signUp", JSONObject().apply {
            put("email", email); put("password", password); put("returnSecureToken", true)
        })

    fun signIn(email: String, password: String): Pair<Boolean, String> =
        authRequest("accounts:signInWithPassword", JSONObject().apply {
            put("email", email); put("password", password); put("returnSecureToken", true)
        })

    fun sendPasswordReset(email: String): Pair<Boolean, String> =
        authRequest("accounts:sendOobCode", JSONObject().apply {
            put("requestType", "PASSWORD_RESET"); put("email", email)
        })

    fun publishAction(node: String, username: String, target: String, value: String): Boolean {
        if (!isConfigured()) return false
        return try {
            val body = JSONObject().apply {
                put("username", username); put("target", target); put("value", value)
                put("createdAt", System.currentTimeMillis())
            }
            val connection = URL("$DATABASE_URL/$node.json" + authQuery()).openConnection() as HttpURLConnection
            connection.connectTimeout = 5000; connection.readTimeout = 5000
            connection.requestMethod = "POST"; connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            connection.responseCode in 200..299
        } catch (e: Exception) { false }
    }

    fun conversationId(a: String, b: String): String =
        listOf(a.lowercase(), b.lowercase()).sorted().joinToString("_")
            .replace(Regex("[^a-z0-9_]+"), "-")

    fun publishMessage(from: String, to: String, text: String): Boolean {
        if (!isConfigured()) return false
        return try {
            val body = JSONObject().apply {
                put("from", from); put("to", to); put("text", text)
                put("status", "sent"); put("createdAt", System.currentTimeMillis())
            }
            val conv = conversationId(from, to)
            val connection = URL("$DATABASE_URL/messages/$conv.json" + authQuery())
                .openConnection() as HttpURLConnection
            connection.connectTimeout = 5000; connection.readTimeout = 5000
            connection.requestMethod = "POST"; connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            connection.responseCode in 200..299
        } catch (e: Exception) { false }
    }

    fun fetchMessages(a: String, b: String): List<String> {
        if (!isConfigured()) return emptyList()
        return try {
            val conv = conversationId(a, b)
            val connection = URL("$DATABASE_URL/messages/$conv.json" + authQuery())
                .openConnection() as HttpURLConnection
            connection.connectTimeout = 5000; connection.readTimeout = 5000
            if (connection.responseCode !in 200..299) return emptyList()
            val text = connection.inputStream.bufferedReader().use { it.readText() }
            if (text.isBlank() || text == "null") return emptyList()
            val root = JSONObject(text)
            val items = mutableListOf<Pair<Long, String>>()
            val keys = root.keys()
            while (keys.hasNext()) {
                val item = root.optJSONObject(keys.next()) ?: continue
                val label = if (item.optString("from") == a) "You" else item.optString("from")
                items.add(item.optLong("createdAt") to "$label: ${item.optString("text")} ✓✓")
            }
            items.sortedBy { it.first }.map { it.second }
        } catch (e: Exception) { emptyList() }
    }
}
