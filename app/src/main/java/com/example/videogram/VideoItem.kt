package com.example.videogram

import android.net.Uri

data class VideoItem(
    val uri: Uri,
    val username: String,
    val caption: String,
    val status: String,
    var liked: Boolean = false,
    var likeCount: Int = 0
)
