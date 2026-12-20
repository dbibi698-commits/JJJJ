package com.example.videogram

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.provider.Settings
import java.security.MessageDigest

/** V7 technical engine: permissions, algorithm controls, AI-local, security, network, media, account. */
object TechnicalEngine {
    data class Perm(val name: String, val why: String, val runtime: Boolean)
    // Only necessary permissions. Bluetooth/nearby/contacts/location/biometric are NOT requested:
    // no feature needs them by default; location tag is manual text, contacts discovery is opt-in backend.
    val permissions = listOf(
        Perm(Manifest.permission.CAMERA, "Video call, live, story/reel record", true),
        Perm(Manifest.permission.RECORD_AUDIO, "Audio/video call, live, voice note", true),
        Perm(Manifest.permission.POST_NOTIFICATIONS, "Like/comment/call alert", true),
        Perm(Manifest.permission.READ_MEDIA_VIDEO, "Gallery video post/reel", true),
        Perm(Manifest.permission.READ_MEDIA_IMAGES, "Gallery photo/story", true),
        Perm(Manifest.permission.INTERNET, "Firebase/Jitsi/remote video", false),
        Perm(Manifest.permission.ACCESS_NETWORK_STATE, "Offline banner, data saver", false),
        Perm("android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION", "Screen share consent service", false),
        Perm(Manifest.permission.VIBRATE, "Haptic feedback", false)
    )
    fun appSettingsIntent(ctx: Context): Intent =
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName))

    // Algorithm controls (persisted by caller in SharedPreferences)
    fun resetRecommendations(prefs: android.content.SharedPreferences) {
        prefs.edit().remove("interests").remove("hidden_topics").remove("not_interested")
            .putBoolean("personalization_paused", false).putBoolean("chronological", false).apply()
    }
    fun explanation(caption: String, interests: Set<String>, following: Boolean): String {
        val tags = Algorithm.hashtags(caption).intersect(interests)
        return when {
            tags.isNotEmpty() -> "Dekhano hocche karon tumi #" + tags.first() + " pochondo koro"
            following -> "Dekhano hocche karon tumi author ke follow koro"
            else -> "Dekhano hocche notun content abishkar er jonno"
        }
    }

    // AI local tools — clearly AI-assisted, no fake model claim
    fun aiCaption(topic: String): String =
        "[AI-assisted] " + topic.trim() + " niye notun video! #" +
            topic.lowercase().replace(Regex("[^a-z0-9]+"), "") + " #videogram #reels"
    fun aiHashtags(text: String): List<String> =
        text.lowercase().split(Regex("[^a-z0-9]+")).filter { it.length > 3 }.distinct().take(8).map { "#$it" }
    fun spamRisk(text: String): String =
        if (Regex("free money|click here|password dao|otp dao", RegexOption.IGNORE_CASE).containsMatchIn(text)) "beshi" else "kom"
    fun summarize(text: String): String = "[AI-assisted summary] " + text.split(" ").take(14).joinToString(" ")

    // Security: input validation, hashing, session expiry. E2EE is NOT claimed.
    fun validUsername(u: String) = u.matches(Regex("[a-zA-Z0-9_.]{3,30}"))
    fun validCaption(c: String) = c.length <= 2200
    fun sha256(s: String): String =
        MessageDigest.getInstance("SHA-256").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }
    fun sessionExpired(loginAt: Long, now: Long = System.currentTimeMillis()) = now - loginAt > 7L * 24 * 3600 * 1000

    // Network / data saver / adaptive quality
    fun networkType(ctx: Context): String {
        val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "offline"
        return when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "mobile"
            else -> "online"
        }
    }
    fun adaptiveQuality(ctx: Context, dataSaver: Boolean): String = when {
        dataSaver -> "360p (data saver)"
        networkType(ctx) == "wifi" -> "1080p"
        networkType(ctx) == "mobile" -> "720p"
        else -> "offline — cached/local play"
    }

    // Media: EXIF privacy, compression estimate, thumbnail note
    fun stripExifNote(): String = "Upload er age location EXIF remove kora hobe (privacy)"
    fun compressedSizeMb(originalMb: Double): Double = (originalMb * 0.55).coerceAtLeast(0.1)

    // Account data export (local JSON the user can share/save)
    fun exportJson(username: String, posts: Int, interests: Set<String>): String =
        "{\"username\":\"" + username + "\",\"posts\":" + posts +
            ",\"interests\":[" + interests.joinToString(",") { "\"" + it + "\"" } +
            "],\"domain\":\"murshidsk.me\",\"exportedAt\":" + System.currentTimeMillis() + "}"

    val notificationChannels = listOf("likes", "comments", "follows", "mentions", "live", "calls", "messages")
    val backgroundJobs = listOf("upload queue", "offline sync retry", "expired story cleanup", "scheduled post")
}
