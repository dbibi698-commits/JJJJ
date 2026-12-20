package com.example.videogram

import kotlin.math.ln
import kotlin.math.max

/**
 * VideoGram ranking — Instagram-er moto alada alada system:
 * Feed, Reels, Explore, Stories ar Search prottektar alada score.
 *
 * Signals: interest topics/hashtags (Your Algorithm), following/closeness,
 * likes, comments, shares/sends, reposts, saves, watch time, popularity,
 * recency (order) ar author history (liked/saved author).
 */
object Algorithm {

    val topics = listOf(
        "travel", "music", "food", "comedy", "sports",
        "tech", "fashion", "nature", "dance", "gaming"
    )

    fun hashtags(caption: String): Set<String> =
        Regex("#([A-Za-z0-9_]+)").findAll(caption)
            .map { it.groupValues[1].lowercase() }.toSet()

    fun topicMatch(caption: String, interests: Set<String>): Double {
        if (interests.isEmpty()) return 0.0
        val tags = hashtags(caption)
        val words = caption.lowercase().split(Regex("[^a-z0-9]+")).toSet()
        var score = 0.0
        for (interest in interests) {
            if (tags.contains(interest)) score += 30.0
            else if (words.contains(interest)) score += 15.0
        }
        return score
    }

    private fun popularity(likes: Int, comments: Int, shares: Int, reposts: Int): Double =
        ln(1.0 + max(0, likes).toDouble()) * 4.0 +
            ln(1.0 + max(0, comments).toDouble()) * 8.0 +
            ln(1.0 + max(0, shares).toDouble()) * 10.0 +
            ln(1.0 + max(0, reposts).toDouble()) * 7.0

    /** Feed: following/closeness + interest + recency beshi guruttopurno. */
    fun feedScore(
        caption: String, interests: Set<String>, isFollowing: Boolean,
        isCloseFriend: Boolean, liked: Boolean, saved: Boolean,
        likes: Int, comments: Int, shares: Int, reposts: Int, order: Int
    ): Double {
        var score = topicMatch(caption, interests)
        if (isFollowing) score += 40.0
        if (isCloseFriend) score += 25.0
        if (liked) score += 12.0
        if (saved) score += 15.0
        score += popularity(likes, comments, shares, reposts)
        score += max(0, 30 - order) * 1.5 // recency: notun post upore
        return score
    }

    /** Reels: watch time, shares/sends, saves ar interest sobcheye boro signal. */
    fun reelsScore(
        caption: String, interests: Set<String>, isFollowing: Boolean,
        liked: Boolean, saved: Boolean, likes: Int, comments: Int,
        shares: Int, reposts: Int, watchSeconds: Int, order: Int
    ): Double {
        var score = topicMatch(caption, interests) * 1.4
        score += watchSeconds * 2.0
        score += shares * 3.0
        if (saved) score += 20.0
        if (liked) score += 10.0
        if (isFollowing) score += 10.0
        score += popularity(likes, comments, shares, reposts) * 1.2
        score += max(0, 20 - order).toDouble()
        return score
    }

    /** Explore: notun manush/topic abishkar — popularity + interest, following kom. */
    fun exploreScore(
        caption: String, interests: Set<String>, isFollowing: Boolean,
        likes: Int, comments: Int, shares: Int, reposts: Int, order: Int
    ): Double {
        var score = topicMatch(caption, interests) * 1.6
        score += popularity(likes, comments, shares, reposts) * 1.5
        if (!isFollowing) score += 15.0 // discovery boost
        score += max(0, 20 - order) * 0.5
        return score
    }

    /** Stories: close friends ar following age, tarpor interaction. */
    fun storyScore(isCloseFriend: Boolean, isFollowing: Boolean, hasChat: Boolean, order: Int): Double {
        var score = 0.0
        if (isCloseFriend) score += 50.0
        if (isFollowing) score += 30.0
        if (hasChat) score += 20.0
        score += max(0, 20 - order).toDouble()
        return score
    }

    /** Search / suggested users: naam match, following, common interest posts. */
    fun userScore(
        user: String, query: String, isFollowing: Boolean,
        userPostCaptions: List<String>, interests: Set<String>
    ): Double {
        var score = 0.0
        val q = query.removePrefix("@").lowercase()
        if (q.isNotBlank()) {
            if (user.lowercase() == q) score += 100.0
            else if (user.lowercase().startsWith(q)) score += 60.0
            else if (user.lowercase().contains(q)) score += 30.0
        }
        if (isFollowing) score += 10.0
        for (caption in userPostCaptions) score += topicMatch(caption, interests) * 0.5
        return score
    }

    /** V7 controls: diversity, safety eligibility, completion/replay signals. */
    fun eligible(caption: String, hiddenTopics: Set<String>, blockedAuthor: Boolean): Boolean {
        if (blockedAuthor) return false
        return hashtags(caption).intersect(hiddenTopics).isEmpty()
    }
    fun diversityBoost(author: String, recentAuthors: List<String>): Double =
        if (recentAuthors.takeLast(3).contains(author)) -18.0 else 6.0
    fun completionScore(watchSeconds: Int, durationSeconds: Int): Double =
        if (durationSeconds <= 0) 0.0 else (watchSeconds.toDouble() / durationSeconds).coerceIn(0.0, 1.5) * 40.0
}
