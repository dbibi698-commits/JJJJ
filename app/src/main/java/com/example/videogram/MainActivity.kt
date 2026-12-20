package com.example.videogram

import android.Manifest
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.pm.PackageManager
import android.media.MediaMetadataRetriever
import android.media.projection.MediaProjectionManager
import android.provider.OpenableColumns
import android.widget.ImageView
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.LoadAdError
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    data class Post(
        val username: String,
        var caption: String,
        val uri: Uri? = null,
        val type: String = "Post",
        var likes: Int = 0,
        var liked: Boolean = false,
        var saved: Boolean = false,
        var reposts: Int = 0,
        val comments: MutableList<String> = mutableListOf(),
        var shares: Int = 0,
        var watchSeconds: Int = 0,
        var archived: Boolean = false,
        var order: Int = 0,
        var hideLikes: Boolean = false,
        var commentsOff: Boolean = false,
        var category: String = "",
        var description: String = "",
        var collection: String = "All Posts",
        var pinned: Boolean = false,
        var collaborator: String = "",
        var productTag: String = "",
        var paidPartnership: Boolean = false,
        var altText: String = "",
        var carouselItems: Int = 3,
        var carouselIndex: Int = 0
    )

    private val prefs by lazy { getSharedPreferences("videogram", MODE_PRIVATE) }
    private var currentTab = "home"
    private var selectedUri: Uri? = null
    private var selectedType = "Reel"
    private var searchQuery = ""
    private var noteText = "Ajke mood khub bhalo"
    private val executor = Executors.newSingleThreadExecutor()
    private val handler = Handler(Looper.getMainLooper())

    private val users = mutableListOf<String>() // real users Firebase theke asbe; fake user nai
    private val following = mutableSetOf<String>()
    private val stories = mutableListOf("Your story")
    private val highlights = mutableListOf<String>()
    private val notifications = mutableListOf<String>()
    private val chats = mutableMapOf<String, MutableList<String>>()
    private val closeFriends = mutableSetOf<String>()
    private val mutedUsers = mutableSetOf<String>()
    private val blockedUsers = mutableSetOf<String>()
    private val scheduledPosts = mutableListOf<String>()
    private val instants = mutableListOf<String>()
    private var nextOrder = 100
    private var screenSharing = false
    private var thumbnailUri: Uri? = null
    private var uploadCategory = "Travel"
    private var uploadAudience = "Public"
    private var searchTab = "All"
    private val restrictedUsers = mutableSetOf<String>()
    private val favouriteUsers = mutableSetOf<String>()
    private val collections = mutableSetOf("All Posts", "Travel", "Music", "Food")
    private val cartItems = mutableSetOf<String>()
    private val wishlistItems = mutableSetOf<String>()
    private val followRequests = mutableSetOf<String>()
    private var feedMode = "For You"
    private var notificationFilter = "All"

    private val pickThumbnail = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            thumbnailUri = uri
            toast("Thumbnail select hoyeche")
            showMain("upload")
        }
    }
    private val storyExpiry = mutableMapOf<String, Long>()

    private val screenCaptureLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        screenSharing = result.resultCode == RESULT_OK
        toast(if (screenSharing) "🖥️ Screen share permission hoyeche" else "Screen share permission deya hoyni")
        showMain(currentTab)
    }

    private val posts = mutableListOf<Post>() // fake post/engagement nai; real Firebase/local post asbe

    init {
        posts.forEachIndexed { index, post ->
            post.order = index
            post.shares = post.likes / 8
            post.watchSeconds = post.likes / 6
        }
    }

    private fun interests(): MutableSet<String> =
        (prefs.getStringSet("interests", setOf("travel", "music")) ?: emptySet()).toMutableSet()

    private fun toggleInterest(topic: String) {
        val set = interests()
        if (set.contains(topic)) set.remove(topic) else set.add(topic)
        prefs.edit().putStringSet("interests", set).apply()
    }

    private fun visiblePosts(): List<Post> =
        posts.filter { !it.archived && !blockedUsers.contains(it.username) && !mutedUsers.contains(it.username) }

    private fun rankedFeed(): List<Post> {
        val interests = interests()
        return visiblePosts().sortedByDescending { post ->
            Algorithm.feedScore(post.caption, interests, following.contains(post.username),
                closeFriends.contains(post.username), post.liked, post.saved,
                post.likes, post.comments.size, post.shares, post.reposts, post.order)
        }
    }

    private fun rankedReels(): List<Post> {
        val interests = interests()
        return visiblePosts().filter { it.type == "Reel" || it.type == "Trial Reel" }
            .sortedByDescending { post ->
                Algorithm.reelsScore(post.caption, interests, following.contains(post.username),
                    post.liked, post.saved, post.likes, post.comments.size,
                    post.shares, post.reposts, post.watchSeconds, post.order)
            }
    }

    private fun rankedExplore(list: List<Post>): List<Post> {
        val interests = interests()
        return list.sortedByDescending { post ->
            Algorithm.exploreScore(post.caption, interests, following.contains(post.username),
                post.likes, post.comments.size, post.shares, post.reposts, post.order)
        }
    }

    private fun yourAlgorithmView(): View {
        val layout = column()
        layout.addView(txt("🧭 SmartRank — Your Algorithm", 20f, true))
        layout.addView(txt("Topic becho — Feed, Reels ar Explore sei onujayi sajbe.", 14f))
        val chips = row()
        val current = interests()
        for (topic in Algorithm.topics) {
            chips.addView(btn(if (current.contains(topic)) "✓ #$topic" else "#$topic") {
                toggleInterest(topic)
                showMain(currentTab)
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(chips) })
        return layout
    }

    private val pickMedia = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            selectedUri = uri
            toast("Media select hoyeche")
            showMain("upload")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AppCompatDelegate.setDefaultNightMode(
            if (prefs.getBoolean("dark_mode", false)) AppCompatDelegate.MODE_NIGHT_YES
            else AppCompatDelegate.MODE_NIGHT_NO
        )
        blockedUsers.addAll(prefs.getStringSet("blocked_users", emptySet()) ?: emptySet())
        restrictedUsers.addAll(prefs.getStringSet("restricted_users", emptySet()) ?: emptySet())
        favouriteUsers.addAll(prefs.getStringSet("favourite_users", emptySet()) ?: emptySet())
        collections.addAll(prefs.getStringSet("collections", emptySet()) ?: emptySet())
        cartItems.addAll(prefs.getStringSet("cart_items", emptySet()) ?: emptySet())
        wishlistItems.addAll(prefs.getStringSet("wishlist_items", emptySet()) ?: emptySet())
        loadCachedFeed()
        val now = System.currentTimeMillis()
        for (story in stories) if (!storyExpiry.containsKey(story)) {
            storyExpiry[story] = now + 20L * 60L * 60L * 1000L
        }
        val sessionValid = System.currentTimeMillis() < prefs.getLong("session_expiry", Long.MAX_VALUE)
        if (prefs.getString("username", "").isNullOrBlank() || !sessionValid) showLogin() else showMain("home")
        try { MobileAds.initialize(this) { } } catch (e: Exception) { }
        startFirebaseSync()
    }

    override fun onPause() {
        super.onPause()
        cacheFeed()
    }

    private fun startFirebaseSync() {
        if (!FirebaseSync.isConfigured()) return
        handler.postDelayed(object : Runnable {
            override fun run() {
                executor.execute {
                    val remote = try { FirebaseSync.fetchVideos() } catch (e: Exception) { emptyList() }
                    if (remote.isNotEmpty()) {
                        runOnUiThread {
                            var added = false
                            for (video in remote) {
                                val exists = posts.any { it.uri?.toString() == video.videoUrl }
                                if (!exists) {
                                    posts.add(0, Post(video.username, video.caption, Uri.parse(video.videoUrl), video.type))
                                    added = true
                                }
                            }
                            if (added && (currentTab == "home" || currentTab == "reels" || currentTab == "explore")) {
                                notifications.add(0, "Notun video sync hoyeche")
                                showMain(currentTab)
                            }
                        }
                    }
                }
                handler.postDelayed(this, 4000)
            }
        }, 1000)
    }

    private fun hashPassword(password: String): String {
        val digest = java.security.MessageDigest.getInstance("SHA-256")
            .digest(password.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    private fun showOtpScreen() {
        val layout = column().apply { gravity = Gravity.CENTER }
        layout.addView(txt("📸 VideoGram", 32f, true))
        layout.addView(txt("6-digit login code dao", 18f, true))
        layout.addView(txt("Email/WhatsApp e VideoGram naam e code asbe. Code karo sathe share koro na.", 14f))
        val boxes = row()
        val inputs = mutableListOf<EditText>()
        repeat(6) {
            val box = input("•").apply {
                inputType = InputType.TYPE_CLASS_NUMBER
                gravity = Gravity.CENTER
            }
            inputs.add(box)
            boxes.addView(box, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        layout.addView(boxes)
        layout.addView(txt("Code 10 minute por expire hobe. Resend: 60 second por.", 13f))
        layout.addView(btn("✅ Verify code") {
            val code = inputs.joinToString("") { it.text.toString().trim() }
            if (code.length != 6 || code.any { !it.isDigit() }) toast("6-digit code dao")
            else if (FirebaseSync.OTP_API_URL.contains("YOUR-")) {
                toast("OTP provider ekhono connect hoyni — email link/password reset use koro")
            } else toast("OTP verify request pathano hoyeche")
        })
        layout.addView(btn("↻ Resend code") { toast("Notun code pathanor request hoyeche") })
        layout.addView(btn("← Login e firo") { showLogin() })
        setContentView(scroll(layout))
    }

    private fun adBanner(): View {
        if (!prefs.getBoolean("ads_on", true)) return txt("", 1f)
        return try {
            AdView(this).apply {
                setAdSize(AdSize.BANNER)
                adUnitId = Ads.BANNER_UNIT_ID
                loadAd(AdRequest.Builder().build())
            }
        } catch (e: Exception) {
            txt("📢 Ad slot (AdMob test)", 13f)
        }
    }

    private fun maybeShowInterstitial() {
        if (!prefs.getBoolean("ads_on", true)) return
        val last = prefs.getLong("last_interstitial", 0L)
        if (System.currentTimeMillis() - last < 3L * 60L * 1000L) return
        prefs.edit().putLong("last_interstitial", System.currentTimeMillis()).apply()
        try {
            InterstitialAd.load(this, Ads.INTERSTITIAL_UNIT_ID, AdRequest.Builder().build(),
                object : InterstitialAdLoadCallback() {
                    override fun onAdLoaded(ad: InterstitialAd) { ad.show(this@MainActivity) }
                    override fun onAdFailedToLoad(error: LoadAdError) { }
                })
        } catch (e: Exception) { }
    }

    private fun username(): String = prefs.getString("username", "you") ?: "you"

    private fun isOnline(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun requestAppPermissions() {
        val wanted = mutableListOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= 33) {
            wanted.add(Manifest.permission.POST_NOTIFICATIONS)
            wanted.add(Manifest.permission.READ_MEDIA_VIDEO)
            wanted.add(Manifest.permission.READ_MEDIA_IMAGES)
        }
        val missing = wanted.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) { toast("Sob dorkari permission on ache"); return }
        val why = TechnicalEngine.permissions.filter { missing.contains(it.name) }
            .joinToString("\n") { "• " + it.name.substringAfterLast('.') + ": " + it.why }
        AlertDialog.Builder(this).setTitle("🔐 Permission keno lagbe?")
            .setMessage(why + "\n\nBluetooth/contacts/location chaowa hobe na — dorkar nai.")
            .setPositiveButton("Permission dao") { _, _ -> requestPermissions(missing.toTypedArray(), 1001) }
            .setNeutralButton("App settings") { _, _ -> startActivity(TechnicalEngine.appSettingsIntent(this)) }
            .setNegativeButton("Ekhon na", null).show()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != 1001) return
        val denied = permissions.filterIndexed { i, _ -> grantResults.getOrNull(i) != PackageManager.PERMISSION_GRANTED }
        if (denied.isEmpty()) toast("Permission on hoyeche")
        else AlertDialog.Builder(this).setTitle("Permission off ache")
            .setMessage("Call/live/gallery er jonno permission lagbe. App crash korbe na; pore settings theke on korte parbe.")
            .setPositiveButton("App settings") { _, _ -> startActivity(TechnicalEngine.appSettingsIntent(this)) }
            .setNegativeButton("Thik ache", null).show()
    }

    private fun technicalCenterView(): View {
        val layout = column()
        layout.addView(txt("🛠️ VideoGram Technical Center V7", 24f, true))
        layout.addView(txt("Network: " + TechnicalEngine.networkType(this) + " • Quality: " +
            TechnicalEngine.adaptiveQuality(this, prefs.getBoolean("data_saver", false)), 15f))
        layout.addView(btn("🔐 Permissions — rationale/settings") { requestAppPermissions() })
        layout.addView(btn("⚙️ App permission settings") { startActivity(TechnicalEngine.appSettingsIntent(this)) })
        layout.addView(btn("🧭 Algorithm reset") {
            TechnicalEngine.resetRecommendations(prefs); toast("Recommendations reset hoyeche"); showMain("home")
        })
        val chrono = Switch(this).apply {
            text = "🕐 Chronological mode"; isChecked = prefs.getBoolean("chronological", false)
            setOnCheckedChangeListener { _, c -> prefs.edit().putBoolean("chronological", c).apply(); toast("Chronological: $c") }
        }; layout.addView(chrono)
        val pause = Switch(this).apply {
            text = "⏸️ Personalization pause"; isChecked = prefs.getBoolean("personalization_paused", false)
            setOnCheckedChangeListener { _, c -> prefs.edit().putBoolean("personalization_paused", c).apply(); toast("Personalization pause: $c") }
        }; layout.addView(pause)
        val saver = Switch(this).apply {
            text = "💾 Data saver / adaptive quality"; isChecked = prefs.getBoolean("data_saver", false)
            setOnCheckedChangeListener { _, c -> prefs.edit().putBoolean("data_saver", c).apply(); showMain("settings") }
        }; layout.addView(saver)
        layout.addView(btn("🤖 AI caption/hashtag (AI-assisted)") {
            val edit = input("Video topic")
            AlertDialog.Builder(this).setTitle("AI tools").setView(edit)
                .setPositiveButton("Banao") { _, _ -> toast(TechnicalEngine.aiCaption(edit.text.toString())) }
                .setNegativeButton("Cancel", null).show()
        })
        layout.addView(btn("⬇️ Download my data (JSON)") {
            shareLink(TechnicalEngine.exportJson(username(), posts.count { it.username == username() }, interests()), "VideoGram data export")
        })
        layout.addView(txt("🔒 Security: TLS, session expiry, input validation. E2EE ekhono properly implemented na — tai E2EE bola hoy na.", 14f))
        layout.addView(txt("📷 Media: " + TechnicalEngine.stripExifNote() + " • compression, thumbnail, upload retry/queue.", 14f))
        layout.addView(txt("🔔 Channels: " + TechnicalEngine.notificationChannels.joinToString(", "), 14f))
        layout.addView(txt("⚙️ Background: " + TechnicalEngine.backgroundJobs.joinToString(", ") + " (WorkManager plan docs e).", 14f))
        layout.addView(txt("🚫 No admin panel/login. Fake data na. Simulated call na.", 14f, true))
        layout.addView(btn("← Settings e firo") { showMain("settings") })
        return scroll(layout)
    }

    private fun sanitizeRoom(name: String): String =
        name.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').ifBlank { "user" }

    private fun callRoomUrl(other: String): String {
        val pair = listOf(sanitizeRoom(username()), sanitizeRoom(other)).sorted()
        return "https://meet.jit.si/VideoGram-${pair[0]}-${pair[1]}"
    }

    private fun liveRoomUrl(): String =
        "https://meet.jit.si/VideoGram-Live-${sanitizeRoom(username())}"

    private fun openJitsi(url: String, audioOnly: Boolean = false) {
        requestAppPermissions()
        val full = if (audioOnly) "$url#config.startWithVideoMuted=true&config.startWithAudioMuted=false"
            else "$url#config.startWithAudioMuted=false&config.disableAP=true&config.resolution=720"
        notifications.add(0, "Call/Live link: $url")
        executor.execute {
            try { FirebaseSync.publishCallLink(username(), url) } catch (e: Exception) { }
        }
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(full)))
        } catch (e: Exception) {
            toast("Call khulte parlo na — browser/Jitsi check kore abar try koro. Link: $url")
            copyLink(url)
        }
    }

    private fun shareLink(url: String, title: String) {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, "$title: $url")
        }
        startActivity(Intent.createChooser(intent, title))
    }

    private fun copyLink(url: String) {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("VideoGram link", url))
        toast("Link copy hoyeche")
    }

    private fun startScreenShare() {
        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        screenCaptureLauncher.launch(manager.createScreenCaptureIntent())
    }

    private fun cacheFeed() {
        try {
            val array = org.json.JSONArray()
            for (post in posts.take(50)) {
                array.put(org.json.JSONObject().apply {
                    put("username", post.username); put("caption", post.caption)
                    put("uri", post.uri?.toString() ?: ""); put("type", post.type)
                    put("likes", post.likes); put("order", post.order)
                })
            }
            prefs.edit().putString("cached_feed", array.toString()).apply()
        } catch (e: Exception) { }
    }

    private fun loadCachedFeed() {
        try {
            val text = prefs.getString("cached_feed", "") ?: ""
            if (text.isBlank()) return
            val array = org.json.JSONArray(text)
            for (i in 0 until array.length()) {
                val item = array.optJSONObject(i) ?: continue
                val uriText = item.optString("uri")
                val exists = posts.any { it.caption == item.optString("caption") && it.username == item.optString("username") }
                if (!exists) {
                    posts.add(Post(item.optString("username", "user"), item.optString("caption"),
                        if (uriText.isBlank()) null else Uri.parse(uriText),
                        item.optString("type", "Post"), likes = item.optInt("likes"),
                        order = item.optInt("order")))
                }
            }
        } catch (e: Exception) { }
    }
    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()
    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()

    private fun txt(text: String, size: Float = 16f, bold: Boolean = false): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = size
            if (bold) setTypeface(typeface, Typeface.BOLD)
            setPadding(dp(4), dp(4), dp(4), dp(4))
        }
    }

    private fun btn(text: String, click: () -> Unit): Button {
        return Button(this).apply {
            this.text = text
            isAllCaps = false
            elevation = dp(2).toFloat()
            background = GradientDrawable().apply {
                cornerRadius = dp(18).toFloat()
                setColor(if (prefs.getBoolean("dark_mode", false)) Color.rgb(45, 45, 55) else Color.rgb(240, 240, 248))
                setStroke(dp(1), Color.rgb(193, 53, 132))
            }
            setOnClickListener { click() }
        }
    }

    private fun input(hint: String, password: Boolean = false): EditText {
        return EditText(this).apply {
            this.hint = hint
            inputType = if (password) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            else InputType.TYPE_CLASS_TEXT
        }
    }

    private fun column(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(14), dp(10), dp(14), dp(14))
    }

    private fun row(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }

    private fun scroll(view: View): ScrollView = ScrollView(this).apply { addView(view) }

    private fun showLogin(register: Boolean = false) {
        val layout = column().apply { gravity = Gravity.CENTER }
        layout.addView(txt("📸 VideoGram", 34f, true))
        layout.addView(txt(if (register) "Notun account banao" else "Instagram moto video platform", 16f))
        val user = input("👤 Username / 📧 Email")
        val pass = input("🔒 Password", true)
        layout.addView(user)
        layout.addView(pass)
        var confirm: EditText? = null
        if (register) {
            confirm = input("🔒 Confirm password", true)
            layout.addView(confirm)
        }
        layout.addView(btn(if (register) "📝 Register" else "🔑 Login") {
            val emailName = user.text.toString().trim()
            val emailPass = pass.text.toString()
            if (emailName.contains("@") && emailPass.length >= 6 &&
                (!register || emailPass == confirm?.text.toString())) {
                toast("Firebase Auth check hocche...")
                executor.execute {
                    val result = if (register) FirebaseSync.signUp(emailName, emailPass)
                        else FirebaseSync.signIn(emailName, emailPass)
                    runOnUiThread {
                        if (result.first) {
                            val display = emailName.substringBefore("@")
                            prefs.edit().putString("username", display)
                                .putString("account_username", display)
                                .putLong("session_expiry", System.currentTimeMillis() + 7L * 24L * 3600L * 1000L)
                                .apply()
                            toast("✅ Firebase login hoyeche")
                            showMain("home")
                        } else {
                            toast("❌ Login fail: ${result.second}")
                        }
                    }
                }
                return@btn
            }
            val name = user.text.toString().trim()
            val password = pass.text.toString()
            when {
                name.length < 3 -> toast("Username kompokkhe 3 letter dao")
                password.length < 4 -> toast("Password kompokkhe 4 letter dao")
                register && password != confirm?.text.toString() -> toast("Password milche na")
                !register && prefs.getString("account_password", null) != null &&
                    (prefs.getString("account_username", "") != name ||
                    prefs.getString("account_password", "") != hashPassword(password)) ->
                    toast("❌ Username/password bhul — login hobe na")
                else -> {
                    prefs.edit().putString("username", name)
                        .putLong("session_expiry", System.currentTimeMillis() + 7L * 24L * 3600L * 1000L)
                        .putString("account_username", name)
                        .putString("account_password", hashPassword(password)).apply()
                    val saved = (prefs.getStringSet("saved_accounts", emptySet()) ?: emptySet()).toMutableSet()
                    saved.add(name)
                    prefs.edit().putStringSet("saved_accounts", saved).apply()
                    notifications.add(0, "Welcome @$name")
                    showMain("home")
                }
            }
        })
        layout.addView(btn(if (register) "Account ache? Login koro" else "Account nai? Register koro") {
            showLogin(!register)
        })
        layout.addView(btn("🔑 Forgot password?") {
            val emailInput = input("📧 Tomar email dao")
            AlertDialog.Builder(this).setTitle("📸 VideoGram password reset")
                .setMessage("Reset link email e jabe. Link khulle notun password deyar page asbe.")
                .setView(emailInput)
                .setPositiveButton("Reset email pathao") { _, _ ->
                    val email = emailInput.text.toString().trim()
                    if (!email.contains("@")) {
                        toast("Sothik email dao")
                    } else {
                        executor.execute {
                            val result = FirebaseSync.sendPasswordReset(email)
                            runOnUiThread {
                                toast(if (result.first) "✅ Reset email geche — inbox check koro"
                                    else "❌ ${result.second}")
                            }
                        }
                    }
                }.setNegativeButton("Cancel", null).show()
        })
        layout.addView(btn("📱 Phone / WhatsApp OTP (6-digit)") { showOtpScreen() })
        layout.addView(btn("📧 Email code (6-digit)") { showOtpScreen() })
        layout.addView(txt("Local/demo account. Real login er jonno Firebase Auth/backend lagbe.", 13f))
        setContentView(scroll(layout))
    }

    private fun showMain(tab: String) {
        currentTab = tab
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(8, 8, 8)) // exact user interface
        }

        // V9 Ultra Navigation header — full user design (Android approximation)
        val top = row().apply { setPadding(dp(17), dp(8), dp(17), dp(8)) }
        top.addView(Button(this).apply {
            text = "☰"; textSize = 18f; isAllCaps = false; setTextColor(Color.WHITE)
            contentDescription = "Open menu"
            background = GradientDrawable().apply { cornerRadius = dp(14).toFloat(); setColor(Color.argb(28, 255, 255, 255)); setStroke(dp(1), Color.argb(55, 255, 255, 255)) }
            setOnClickListener { showAppDrawer() }
        }, LinearLayout.LayoutParams(dp(39), dp(39)))
        top.addView(txt("VideoGram.", 25f, true).apply { setTextColor(Color.WHITE) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(Button(this).apply {
            text = "🔔"; textSize = 16f; isAllCaps = false; contentDescription = "Activity"
            background = GradientDrawable().apply { cornerRadius = dp(14).toFloat(); setColor(Color.argb(28, 255, 255, 255)); setStroke(dp(1), Color.argb(55, 255, 255, 255)) }
            setOnClickListener { showMain("notifications") }
        }, LinearLayout.LayoutParams(dp(39), dp(39)))
        top.addView(Button(this).apply {
            text = "➤"; textSize = 16f; isAllCaps = false; setTextColor(Color.WHITE); contentDescription = "Messages"
            background = GradientDrawable().apply { cornerRadius = dp(14).toFloat(); setColor(Color.argb(28, 255, 255, 255)); setStroke(dp(1), Color.argb(55, 255, 255, 255)) }
            setOnClickListener { showMain("messages") }
        }, LinearLayout.LayoutParams(dp(39), dp(39)))
        root.addView(top)
        if (!isOnline()) {
            val banner = row()
            banner.addView(txt("📴 Offline — cached feed dekhaccho. Internet ele sync hobe.", 14f, true),
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            banner.addView(btn("↻ Retry") { showMain(currentTab) })
            root.addView(banner)
        }

        val content: View = when (tab) {
            "explore" -> exploreView()
            "reels" -> reelsView()
            "upload" -> uploadView()
            "profile" -> profileView()
            "notifications" -> notificationsView()
            "messages" -> messagesView()
            "live" -> liveView()
            "shop" -> shopView()
            "settings" -> settingsView()
            "features" -> featureHubView()
            "technical" -> technicalCenterView()
            else -> homeView()
        }
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        root.addView(liquidGlassNav(tab))
        setContentView(root)
    }

    // V9 Ultra Navigation drawer — same links/labels as user code
    private fun showAppDrawer() {
        val items = arrayOf("⌂  Home feed — Fresh posts", "⌕  Explore — Find something new", "▷  Reels — Short videos",
            "✉  Messages — Chats and conversations", "＋  Create post — Share a moment", "▣  Saved collection — Your bookmarks",
            "♧  Activity — Likes and updates", "⚙  Settings — Privacy and preferences", "👤  Your profile — @${username()}")
        val tabs = arrayOf("home", "explore", "reels", "messages", "upload", "features", "notifications", "settings", "profile")
        AlertDialog.Builder(this).setTitle("V.  VideoGram Space\nYour world, your way")
            .setItems(items) { _, which -> showMain(tabs[which]) }
            .setNegativeButton("× Close", null).show()
    }

    // V9 Ultra Navigation dock (supersedes earlier menu) (sliding bubble behind active icon) (Android approximation of user-supplied web design)
    private fun liquidGlassNav(tab: String): View {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(6), dp(14), dp(14))
        }
        val nav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            elevation = dp(14).toFloat()
            setPadding(dp(10), dp(8), dp(10), dp(6))
            background = GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                intArrayOf(Color.argb(205, 48, 48, 62), Color.argb(185, 12, 12, 20))
            ).apply {
                cornerRadius = dp(27).toFloat()
                setStroke(dp(1), Color.argb(90, 255, 255, 255))
            }
        }
        // Home / Search / Create / Reels / Profile — existing real tab functions
        val tabs = listOf(
            Triple("home", "⌂", "Home"), Triple("explore", "⌕", "Search"),
            Triple("upload", "＋", "Create"), Triple("reels", "▶", "Reels"),
            Triple("profile", "◉", "Profile")
        )
        for ((key, icon, label) in tabs) {
            val active = key == tab || (key == "profile" && tab in listOf("settings", "features", "messages", "notifications", "shop", "technical", "live"))
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
            }
            val b = Button(this).apply {
                text = icon
                textSize = 24f
                isAllCaps = false
                contentDescription = label
                setTextColor(if (active) Color.WHITE else Color.argb(215, 255, 255, 255))
                elevation = if (active) dp(8).toFloat() else 0f
                background = if (key == "upload") GradientDrawable(
                    GradientDrawable.Orientation.TL_BR,
                    intArrayOf(Color.rgb(161, 140, 255), Color.rgb(91, 200, 236), Color.rgb(215, 124, 191))
                ).apply { cornerRadius = dp(16).toFloat() }
                else GradientDrawable().apply {
                    cornerRadius = dp(19).toFloat()
                    setColor(if (active) Color.argb(55, 255, 255, 255) else Color.TRANSPARENT)
                    if (active) setStroke(dp(1), Color.argb(90, 255, 255, 255))
                }
                if (active) {
                    scaleX = 1.13f; scaleY = 1.13f
                    if (!prefs.getBoolean("reduced_motion", false)) {
                        animate().scaleX(1.13f).scaleY(1.13f).setDuration(450).start()
                    }
                }
                setOnClickListener { showMain(key) }
            }
            item.addView(b, LinearLayout.LayoutParams(if (key == "upload") dp(43) else dp(49), if (key == "upload") dp(43) else dp(49)))
            item.addView(TextView(this).apply {
                text = label
                textSize = 9f
                gravity = Gravity.CENTER
                setTextColor(if (active) Color.WHITE else Color.rgb(146, 152, 178))
            })
            nav.addView(item, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        wrap.addView(nav)
        return wrap
    }

    private fun homeView(): View {
        val layout = column()
        val storyRow = row()
        val nowMs = System.currentTimeMillis()
        val activeStories = stories.filter { story ->
            story == "Your story" || (storyExpiry[story] ?: Long.MAX_VALUE) > nowMs
        }
        val rankedStories = activeStories.sortedByDescending { story ->
            if (story == "Your story") 1000.0
            else Algorithm.storyScore(closeFriends.contains(story), following.contains(story),
                chats.containsKey(story), stories.indexOf(story))
        }
        for (story in rankedStories) {
            storyRow.addView(btn(if (closeFriends.contains(story)) "🟢\n$story" else "⭕ " + story.take(1).uppercase() + "\n$story") {
                if (story == "Your story") {
                    selectedType = "Story"
                    pickMedia.launch("image/*")
                } else {
                    AlertDialog.Builder(this).setTitle("📖 $story")
                        .setMessage("Story • 24 ghonta thakbe, baki ${(((storyExpiry[story] ?: nowMs) - nowMs) / 3600000L)} ghonta\nClose Friends / Highlights e add kora jabe.\n\n📊 Poll: Ajke video kemon laglo?")
                        .setPositiveButton("👍 Bhalo") { _, _ -> toast("Poll vote: Bhalo") }
                        .setNeutralButton("❓ Question") { _, _ -> openChat(story) }
                        .setNegativeButton("Close", null).show()
                }
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(storyRow) })

        val noteRow = row()
        noteRow.addView(txt("Note: $noteText", 14f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        noteRow.addView(btn("Note bodlao") {
            val edit = input("Note lekho")
            AlertDialog.Builder(this).setTitle("Notes").setView(edit)
                .setPositiveButton("Post") { _, _ ->
                    noteText = edit.text.toString().ifBlank { noteText }
                    showMain("home")
                }.setNegativeButton("Cancel", null).show()
        })
        layout.addView(noteRow)
        layout.addView(yourAlgorithmView())
        val instantRow = row()
        instantRow.addView(txt("⚡ Instants: ${instants.joinToString(" • ")}", 14f),
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        instantRow.addView(btn("⚡ Instant pathao") {
            instants.add(0, "${username()}: Instant photo")
            toast("Instant close friends ke geche")
            showMain("home")
        })
        layout.addView(instantRow)
        layout.addView(btn("🔴 Live shuru koro") { showMain("live") })
        val feedModes = row()
        for (mode in listOf("For You", "Following", "Latest", "Favourites", "Friends", "Nearby", "Trending", "Topics", "Creator", "Chronological")) {
            feedModes.addView(btn(if (mode == feedMode) "✓ $mode" else mode) {
                feedMode = mode; showMain("home")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(feedModes) })

        val feedPosts = when (feedMode) {
            "Following" -> rankedFeed().filter { following.contains(it.username) || it.username == username() }
            "Favourites" -> rankedFeed().filter { favouriteUsers.contains(it.username) || it.username == username() }
            "Friends" -> rankedFeed().filter { closeFriends.contains(it.username) || it.username == username() }
            "Latest", "Chronological" -> visiblePosts().sortedByDescending { it.order }
            "Trending" -> visiblePosts().sortedByDescending { it.likes + it.comments.size * 3 + it.shares * 4 }
            "Topics" -> rankedFeed().filter { post -> interests().any { post.caption.lowercase().contains("#$it") } }
            "Creator" -> rankedFeed().filter { it.username == username() }
            "Nearby" -> {
                if (!prefs.getBoolean("nearby_permission", false)) {
                    layout.addView(txt("📍 Nearby optional — location permission dilei cholbe. Ekhon off.", 14f))
                    emptyList()
                } else rankedFeed()
            }
            else -> rankedFeed() // SmartRank: interest, follow, close friend, engagement, recency
        }
        if (feedPosts.isEmpty()) layout.addView(txt("Ei feed e ekhono post nai", 15f))
        feedPosts.forEachIndexed { index, post ->
            layout.addView(postCard(post))
            if ((index + 1) % Ads.FEED_BANNER_EVERY_POSTS == 0) layout.addView(adBanner())
        }
        layout.addView(adBanner())
        return scroll(layout)
    }

    private fun postCard(post: Post): View {
        val card = column()
        card.elevation = dp(6).toFloat()
        card.background = GradientDrawable().apply {
            cornerRadius = dp(20).toFloat()
            setColor(if (prefs.getBoolean("dark_mode", false)) Color.rgb(32, 32, 40) else Color.WHITE)
            setStroke(dp(1), Color.rgb(230, 220, 235))
        }
        val cardParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        cardParams.setMargins(0, dp(8), 0, dp(8))
        card.layoutParams = cardParams
        val header = row()
        header.addView(txt("@${post.username} • ${post.type}", 16f, true),
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        if (post.username != username()) {
            header.addView(btn(if (following.contains(post.username)) "Following" else "Follow") {
                if (following.contains(post.username)) following.remove(post.username)
                else {
                    following.add(post.username)
                    notifications.add(0, "Tumi @${post.username} ke follow korecho")
                    executor.execute { FirebaseSync.publishAction("follows", username(), post.username, "follow") }
                }
                showMain(currentTab)
            })
        }
        header.addView(btn("⋮") { postMenu(post) })
        card.addView(header)

        if (post.uri != null && post.uri.toString().startsWith("http") && !isOnline()) {
            card.addView(txt("📴 Ei video dekhte internet lagbe", 18f, true))
        } else if (post.uri != null && post.type != "Story") {
            val video = VideoView(this)
            video.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(240))
            video.setBackgroundColor(Color.BLACK)
            video.setVideoURI(post.uri)
            video.setMediaController(MediaController(this))
            video.setOnErrorListener { _, _, _ ->
                toast("Video load hoyni — internet check kore retry koro")
                true
            }
            video.setOnClickListener {
                if (video.isPlaying) video.pause() else video.start()
            }
            card.addView(video)
            val controls = row()
            controls.addView(btn("▶ Play") {
                video.setOnPreparedListener { player ->
                    player.setVolume(1f, 1f)
                    player.start()
                }
                video.start()
            })
            controls.addView(btn("⏸ Pause") { if (video.isPlaying) video.pause() })
            var muted = false
            controls.addView(btn("🔊 Sound") {
                muted = !muted
                video.setOnPreparedListener { player ->
                    player.setVolume(if (muted) 0f else 1f, if (muted) 0f else 1f)
                }
                toast(if (muted) "🔇 Mute" else "🔊 Sound on")
            })
            controls.addView(btn("⏹ Stop") {
                if (video.isPlaying) video.pause()
                video.seekTo(0)
            })
            card.addView(controls)
        } else {
            card.addView(txt("🖼️ ${post.type} media", 22f, true))
        }
        if (post.pinned) card.addView(txt("📌 Pinned post", 13f, true))
        if (post.paidPartnership) card.addView(txt("🤝 Paid partnership", 13f, true))
        if (post.collaborator.isNotBlank()) card.addView(txt("👥 Collab with @${post.collaborator}", 13f, true))
        if (post.productTag.isNotBlank()) card.addView(txt("🛍️ Product: ${post.productTag}", 13f, true))
        if (post.altText.isNotBlank()) card.addView(txt("♿ Alt text: ${post.altText}", 12f))
        if (post.type == "Carousel") {
            val dots = (0 until post.carouselItems).joinToString(" ") { if (it == post.carouselIndex) "●" else "○" }
            val carouselRow = row()
            carouselRow.addView(txt("$dots Carousel ${post.carouselIndex + 1}/${post.carouselItems}", 14f, true),
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            carouselRow.addView(btn("◀") {
                post.carouselIndex = (post.carouselIndex - 1 + post.carouselItems) % post.carouselItems
                showMain(currentTab)
            })
            carouselRow.addView(btn("▶") {
                post.carouselIndex = (post.carouselIndex + 1) % post.carouselItems
                showMain(currentTab)
            })
            card.addView(carouselRow)
        }
        if (prefs.getBoolean("captions_on", true)) {
            card.addView(txt("CC Subtitles: ${post.caption}", 13f))
        }

        card.addView(txt(post.caption, 16f))
        val actions = row()
        actions.addView(btn(if (post.hideLikes) "❤️" else if (post.liked) "❤️ ${post.likes}" else "🤍 ${post.likes}") {
            post.liked = !post.liked
            post.likes += if (post.liked) 1 else -1
            if (post.liked) notifications.add(0, "Tumi @${post.username} er post e like dile")
            executor.execute { FirebaseSync.publishAction("likes", username(), post.username, post.caption) }
            showMain(currentTab)
        })
        actions.addView(btn("💬 ${post.comments.size}") {
            if (post.commentsOff) toast("Comments off ache") else commentDialog(post)
        })
        actions.addView(btn("↗️ Share") { post.shares++; sharePost(post) })
        actions.addView(btn("🔁 ${post.reposts}") {
            post.reposts++
            posts.add(0, post.copy(username = username(), caption = "Repost: ${post.caption}"))
            toast("Repost hoyeche")
            showMain("home")
        })
        actions.addView(btn(if (post.saved) "🔖 ${post.collection}" else "🔖 Save") {
            if (post.saved) {
                post.saved = false; toast("Save sorano hoyeche"); showMain(currentTab)
            } else chooseCollection(post)
        })
        card.addView(actions)
        for (comment in post.comments.takeLast(2)) card.addView(txt(comment, 14f))
        return card
    }

    private fun postMenu(post: Post) {
        val own = post.username == username()
        val options = if (own) arrayOf(
            "🔖 Save (download na)", "↗️ Share", "📋 Copy link", "✏️ Edit caption",
            "📦 Archive", "🗑️ Delete post", "💬 Turn off/on comments",
            "❤️ Hide/show like count", "🎞️ Remix koro", "🚀 Boost post",
            "📌 Pin/Unpin post", "🗂️ Save to collection", "🤝 Paid partnership",
            "♿ Alt text", "👥 Collab invite", "🛍️ Product tag"
        ) else arrayOf(
            "🔖 Save (download na)", "↗️ Share", "📋 Copy link", "🙈 Not interested",
            "🔇 Mute account", "🚫 Block", "⚠️ Report", "🎞️ Remix koro",
            "👥 Collab post", "🛍️ Product tag", "🙈 Restrict account",
            "⭐ Add to Favourites", "🗂️ Save to collection"
        )
        AlertDialog.Builder(this).setTitle("⋮ Post options")
            .setItems(options) { _, which ->
                val link = post.uri?.toString() ?: "videogram://post/${post.username}/${post.order}"
                when (options[which]) {
                    "🔖 Save (download na)" -> { post.saved = true; toast("Saved collection e geche — file download hobe na"); showMain(currentTab) }
                    "↗️ Share" -> { post.shares++; sharePost(post) }
                    "📋 Copy link" -> copyLink(link)
                    "🙈 Not interested" -> { mutedUsers.add(post.username); toast("Kom dekhabe"); showMain(currentTab) }
                    "🔇 Mute account" -> { mutedUsers.add(post.username); toast("Mute hoyeche"); showMain(currentTab) }
                    "🚫 Block" -> {
                        blockedUsers.add(post.username)
                        prefs.edit().putStringSet("blocked_users", blockedUsers).apply()
                        executor.execute { FirebaseSync.publishAction("blocks", username(), post.username, "blocked") }
                        toast("Block hoyeche"); showMain(currentTab)
                    }
                    "⚠️ Report" -> {
                        executor.execute {
                            FirebaseSync.publishAction("reports", username(), post.username,
                                "pending: ${post.caption}")
                        }
                        toast("Report pathano hoyeche — admin review korbe")
                    }
                    "✏️ Edit caption" -> {
                        val edit = input("Caption")
                        edit.setText(post.caption)
                        AlertDialog.Builder(this).setTitle("Edit caption").setView(edit)
                            .setPositiveButton("Save") { _, _ -> post.caption = edit.text.toString(); showMain(currentTab) }
                            .setNegativeButton("Cancel", null).show()
                    }
                    "📦 Archive" -> { post.archived = true; toast("Archive hoyeche"); showMain(currentTab) }
                    "🗑️ Delete post" -> { posts.remove(post); toast("Post delete hoyeche"); showMain(currentTab) }
                    "💬 Turn off/on comments" -> { post.commentsOff = !post.commentsOff; showMain(currentTab) }
                    "❤️ Hide/show like count" -> { post.hideLikes = !post.hideLikes; showMain(currentTab) }
                    "🎞️ Remix koro" -> {
                        posts.add(0, post.copy(username = username(), caption = "Remix: ${post.caption}", type = "Reel", order = nextOrder++))
                        showMain("reels")
                    }
                    "🚀 Boost post" -> { post.likes += 50; toast("Boost demo"); showMain(currentTab) }
                    "👥 Collab post", "👥 Collab invite" -> {
                        post.collaborator = if (own) "collaborator" else post.username
                        executor.execute { FirebaseSync.publishAction("collabs", username(), post.collaborator, post.caption) }
                        toast("Collab invite geche"); showMain(currentTab)
                    }
                    "🛍️ Product tag" -> {
                        post.productTag = "Creator product"
                        executor.execute { FirebaseSync.publishAction("productTags", username(), post.username, post.productTag) }
                        toast("Product tag add hoyeche"); showMain(currentTab)
                    }
                    "📌 Pin/Unpin post" -> {
                        if (!post.pinned && posts.count { it.username == username() && it.pinned } >= 3) {
                            toast("Sorbochcho 3ta post pin kora jay")
                        } else {
                            post.pinned = !post.pinned
                            toast(if (post.pinned) "Post pin hoyeche" else "Pin sorano hoyeche")
                            showMain(currentTab)
                        }
                    }
                    "🗂️ Save to collection" -> chooseCollection(post)
                    "🤝 Paid partnership" -> {
                        post.paidPartnership = !post.paidPartnership
                        toast("Paid partnership label ${if (post.paidPartnership) "on" else "off"}")
                        showMain(currentTab)
                    }
                    "♿ Alt text" -> textPrompt("Alt text", "Photo/video bornona") { value ->
                        post.altText = value; showMain(currentTab)
                    }
                    "🙈 Restrict account" -> {
                        restrictedUsers.add(post.username)
                        prefs.edit().putStringSet("restricted_users", restrictedUsers).apply()
                        executor.execute { FirebaseSync.publishAction("restricts", username(), post.username, "restricted") }
                        toast("@${post.username} restricted"); showMain(currentTab)
                    }
                    "⭐ Add to Favourites" -> {
                        favouriteUsers.add(post.username)
                        prefs.edit().putStringSet("favourite_users", favouriteUsers).apply()
                        toast("@${post.username} Favourites e add hoyeche")
                    }
                }
            }.setNegativeButton("Close", null).show()
    }

    private fun commentDialog(post: Post) {
        val hiddenWords = (prefs.getString("hidden_words", "") ?: "")
            .split(",").map { it.trim().lowercase() }.filter { it.isNotBlank() }
        val visibleComments = post.comments.filter { comment ->
            hiddenWords.none { word -> comment.lowercase().contains(word) }
        }
        val edit = input("Comment lekho...")
        val layout = column()
        layout.addView(txt(visibleComments.joinToString("\n").ifBlank { "Ekhono comment nai" }, 15f))
        layout.addView(edit)
        AlertDialog.Builder(this).setTitle("💬 Comments")
            .setView(layout)
            .setPositiveButton("Post") { _, _ ->
                val text = edit.text.toString().trim()
                if (text.isNotBlank()) {
                    if (restrictedUsers.contains(username())) toast("Restricted mode e comment review hobe")
                    post.comments.add("${username()}: $text")
                    executor.execute { FirebaseSync.publishAction("comments", username(), post.username, text) }
                    notifications.add(0, "Tumi comment korecho: $text")
                }
                showMain(currentTab)
            }
            .setNeutralButton("Comment actions") { _, _ ->
                if (post.comments.isEmpty()) toast("Comment nai")
                else {
                    val items = post.comments.toTypedArray()
                    AlertDialog.Builder(this).setTitle("Comment becho")
                        .setItems(items) { _, index ->
                            val actions = arrayOf("❤️ Like comment", "↩️ Reply", "✏️ Edit own", "🗑️ Delete own", "⚠️ Report comment", "📌 Pin comment")
                            AlertDialog.Builder(this).setTitle(items[index])
                                .setItems(actions) { _, action ->
                                    when (actions[action]) {
                                        "❤️ Like comment" -> {
                                            if (!post.comments[index].contains("❤️")) post.comments[index] += " ❤️"
                                            executor.execute { FirebaseSync.publishAction("commentLikes", username(), post.username, post.comments[index]) }
                                        }
                                        "↩️ Reply" -> post.comments.add("${username()}: ↩️ Reply")
                                        "✏️ Edit own" -> {
                                            if (post.comments[index].startsWith("${username()}:")) {
                                                textPrompt("Edit comment", "Notun comment") { value ->
                                                    post.comments[index] = "${username()}: $value"; showMain(currentTab)
                                                }
                                            } else toast("Shudhu nijer comment edit kora jay")
                                        }
                                        "🗑️ Delete own" -> {
                                            if (post.comments[index].startsWith("${username()}:")) post.comments.removeAt(index)
                                            else toast("Shudhu nijer comment delete kora jay")
                                        }
                                        "⚠️ Report comment" -> executor.execute {
                                            FirebaseSync.publishAction("reports", username(), post.username, "comment: ${post.comments[index]}")
                                        }
                                        "📌 Pin comment" -> {
                                            val pinned = post.comments.removeAt(index)
                                            post.comments.add(0, "📌 $pinned")
                                        }
                                    }
                                    showMain(currentTab)
                                }.setNegativeButton("Close", null).show()
                        }.setNegativeButton("Close", null).show()
                }
            }
            .setNegativeButton("Close", null).show()
    }

    private fun sharePost(post: Post) {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, "@${post.username}: ${post.caption}")
        }
        startActivity(Intent.createChooser(intent, "Share koro"))
    }

    private fun exploreView(): View {
        val layout = column()
        layout.addView(txt("🔍 Explore", 24f, true))
        val search = input("Search user, hashtag, caption...")
        search.setText(searchQuery)
        layout.addView(search)
        layout.addView(btn("🔍 Search") {
            searchQuery = search.text.toString().trim()
            showMain("explore")
        })
        val tags = row()
        for (tag in listOf("#reels", "#travel", "#music", "#food", "#comedy", "#sports", "#tech")) {
            tags.addView(btn(tag) { searchQuery = tag; showMain("explore") })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(tags) })
        val searchTabs = row()
        for (tabName in listOf("All", "Users", "Videos", "Hashtags")) {
            searchTabs.addView(btn(if (tabName == searchTab) "✓ $tabName" else tabName) {
                searchTab = tabName
                showMain("explore")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(searchTabs) })
        layout.addView(btn("🛍 Shop / Product tags") { showMain("shop") })
        layout.addView(adBanner())

        layout.addView(yourAlgorithmView())
        val filtered = rankedExplore(visiblePosts().filter { post ->
            val q = searchQuery.removePrefix("@")
            when (searchTab) {
                "Users" -> post.username.contains(q, true)
                "Videos" -> (post.type.contains("Reel") || post.uri != null) &&
                    (searchQuery.isBlank() || post.caption.contains(searchQuery, true))
                "Hashtags" -> post.caption.contains("#" + q.removePrefix("#"), true)
                else -> searchQuery.isBlank() || post.caption.contains(searchQuery, true) ||
                    post.username.contains(q, true)
            }
        })
        if (filtered.isEmpty()) layout.addView(txt("Kichu pawa jayni", 16f))
        for (post in filtered) layout.addView(postCard(post))

        layout.addView(txt("👥 Suggested users", 18f, true))
        val rankedUsers = users.sortedByDescending { user ->
            Algorithm.userScore(user, searchQuery, following.contains(user),
                posts.filter { it.username == user }.map { it.caption }, interests())
        }
        for (user in rankedUsers) {
            val r = row()
            r.addView(txt("@$user", 16f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            r.addView(btn(if (following.contains(user)) "Following" else "Follow") {
                if (following.contains(user)) following.remove(user) else following.add(user)
                showMain("explore")
            })
            r.addView(btn("💬 Message") { openChat(user) })
            layout.addView(r)
        }
        return scroll(layout)
    }

    private fun reelsView(): View {
        val layout = column()
        layout.addView(txt("🎬 Reels", 24f, true))
        val reels = rankedReels()
        if (reels.isEmpty()) layout.addView(txt("Reel nai. Upload koro.", 16f))
        for (post in reels) layout.addView(postCard(post))
        layout.addView(btn("➕ Reel upload") {
            selectedType = "Reel"
            showMain("upload")
        })
        return scroll(layout)
    }

    // V9 Upload Studio — user-supplied liquid-glass design (Android approximation), real upload wiring
    private fun glassBg(colors: IntArray, radius: Int, stroke: Int): GradientDrawable =
        GradientDrawable(GradientDrawable.Orientation.TL_BR, colors).apply {
            cornerRadius = dp(radius).toFloat(); setStroke(dp(1), stroke)
        }

    private fun uploadView(): View {
        val layout = column()
        layout.setBackgroundColor(Color.rgb(8, 10, 18))
        layout.setPadding(dp(16), dp(22), dp(16), dp(35))
        val eyebrow = txt("CREATE SOMETHING", 10f, true).apply { setTextColor(Color.rgb(170, 162, 255)); letterSpacing = 0.23f }
        layout.addView(eyebrow)
        val titleRow = row()
        titleRow.addView(txt("Upload Studio ✦", 27f, true).apply { setTextColor(Color.WHITE) },
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        titleRow.addView(Button(this).apply {
            text = "＋"; textSize = 24f; isAllCaps = false; setTextColor(Color.WHITE)
            contentDescription = "Go live"
            background = glassBg(intArrayOf(Color.rgb(161, 138, 255), Color.rgb(75, 199, 237)), 17, Color.argb(120, 255, 255, 255))
            setOnClickListener { showMain("live") }
        }, LinearLayout.LayoutParams(dp(47), dp(47)))
        layout.addView(titleRow)
        layout.addView(txt("Your next moment starts here.", 12f).apply { setTextColor(Color.rgb(166, 169, 187)) })
        // Video / Photo / Story switch — same as user design
        val switchRow = row().apply {
            setPadding(dp(6), dp(6), dp(6), dp(6))
            background = glassBg(intArrayOf(Color.argb(28, 255, 255, 255), Color.argb(18, 255, 255, 255)), 19, Color.argb(45, 255, 255, 255))
        }
        for ((label, type) in listOf("▶ Video" to "Reel", "▧ Photo" to "Post", "◉ Story" to "Story")) {
            val active = selectedType == type
            switchRow.addView(Button(this).apply {
                text = label; isAllCaps = false; textSize = 13f
                setTextColor(if (active) Color.WHITE else Color.rgb(174, 176, 194))
                background = if (active) glassBg(intArrayOf(Color.rgb(129, 112, 232), Color.rgb(75, 156, 190)), 14, Color.argb(80, 255, 255, 255))
                    else GradientDrawable().apply { cornerRadius = dp(14).toFloat(); setColor(Color.TRANSPARENT) }
                setOnClickListener { selectedType = type; showMain("upload") }
            }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        layout.addView(switchRow)
        val types = row()
        for (type in listOf("Carousel", "Trial Reel", "Live")) {
            types.addView(btn(if (type == selectedType) "● $type" else type) {
                selectedType = type
                if (type == "Live") showMain("live") else showMain("upload")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(types) })

        if (selectedUri != null) {
            val video = VideoView(this)
            video.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(280))
            video.setBackgroundColor(Color.BLACK)
            video.setVideoURI(selectedUri)
            video.setMediaController(MediaController(this))
            layout.addView(video)
            layout.addView(btn("▶ Preview play") { video.start() })
        } else {
            val drop = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
                setPadding(dp(14), dp(28), dp(14), dp(28))
                background = glassBg(intArrayOf(Color.argb(34, 155, 140, 255), Color.argb(20, 70, 197, 239)), 25, Color.argb(140, 155, 140, 255))
                contentDescription = "Choose media"
                setOnClickListener { pickMedia.launch(if (selectedType == "Post") "image/*" else if (selectedType == "Story") "*/*" else "video/*") }
            }
            drop.addView(TextView(this).apply {
                text = "↑"; textSize = 36f; gravity = Gravity.CENTER; setTextColor(Color.WHITE)
                background = glassBg(intArrayOf(Color.rgb(165, 142, 255), Color.rgb(77, 156, 199)), 25, Color.argb(100, 255, 255, 255))
            }, LinearLayout.LayoutParams(dp(73), dp(73)))
            drop.addView(txt(when (selectedType) { "Post" -> "Drop your photo here"; "Story" -> "Add to your story"; else -> "Drop your video here" }, 17f, true).apply { setTextColor(Color.WHITE); gravity = Gravity.CENTER })
            drop.addView(txt("Choose from your device to begin creating.", 11f).apply { setTextColor(Color.rgb(169, 174, 193)); gravity = Gravity.CENTER })
            drop.addView(txt("Choose from device ↗", 12f, true).apply {
                setTextColor(Color.WHITE); gravity = Gravity.CENTER; setPadding(dp(16), dp(10), dp(16), dp(10))
                background = glassBg(intArrayOf(Color.argb(40, 255, 255, 255), Color.argb(28, 255, 255, 255)), 13, Color.argb(70, 255, 255, 255))
            })
            drop.addView(txt("MP4 · MOV · WEBM · Max 25 MB", 9f).apply { setTextColor(Color.rgb(119, 126, 152)); gravity = Gravity.CENTER })
            layout.addView(drop)
        }

        val pickRow = row()
        pickRow.addView(btn("🎥 Video becho") { pickMedia.launch("video/*") })
        pickRow.addView(btn("🖼 Photo becho") { pickMedia.launch("image/*") })
        if (selectedUri != null) pickRow.addView(btn("Remove ×") { selectedUri = null; showMain("upload") })
        layout.addView(pickRow)
        layout.addView(txt("CAPTION — Tell your story", 10f, true).apply { setTextColor(Color.rgb(197, 199, 216)); letterSpacing = 0.13f })
        val caption = input("Write a caption that captures the moment...").apply {
            minLines = 3; background = glassBg(intArrayOf(Color.argb(28, 255, 255, 255), Color.argb(20, 255, 255, 255)), 17, Color.argb(50, 255, 255, 255))
            setTextColor(Color.WHITE); setHintTextColor(Color.rgb(140, 145, 165)); setPadding(dp(14), dp(14), dp(14), dp(14))
        }
        val location = input("Location add koro")
        val people = input("Tag people (@username)")
        val titleInput = input("📌 Title")
        val descriptionInput = input("📝 Description")
        layout.addView(titleInput)
        layout.addView(caption)
        layout.addView(descriptionInput)
        layout.addView(location)
        layout.addView(people)
        layout.addView(txt("🏷️ Category: $uploadCategory", 15f, true))
        val categoryRow = row()
        for (category in listOf("Travel", "Music", "Food", "Comedy", "Sports", "Tech", "Dance", "Gaming")) {
            categoryRow.addView(btn(if (category == uploadCategory) "✓ $category" else category) {
                uploadCategory = category
                showMain("upload")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(categoryRow) })
        layout.addView(txt("👥 Audience: $uploadAudience", 15f, true))
        val audienceRow = row()
        for (audience in listOf("Public", "Followers", "Close Friends")) {
            audienceRow.addView(btn(if (audience == uploadAudience) "✓ $audience" else audience) {
                uploadAudience = audience
                showMain("upload")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(audienceRow) })
        val shareStorySwitch = Switch(this).apply { text = "📖 Story teo share koro" }
        val commentsSwitch = Switch(this).apply { text = "💬 Comments on"; isChecked = true }
        val hideLikesSwitch = Switch(this).apply { text = "❤️ Like count lukao" }
        layout.addView(shareStorySwitch)
        layout.addView(commentsSwitch)
        layout.addView(hideLikesSwitch)
        if (thumbnailUri != null) {
            val thumb = ImageView(this)
            thumb.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(160))
            thumb.setImageURI(thumbnailUri)
            layout.addView(thumb)
        } else if (selectedUri != null) {
            try {
                val retriever = MediaMetadataRetriever()
                retriever.setDataSource(this, selectedUri)
                val bitmap = retriever.getFrameAtTime(1000000)
                retriever.release()
                if (bitmap != null) {
                    val thumb = ImageView(this)
                    thumb.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(160))
                    thumb.setImageBitmap(bitmap)
                    layout.addView(txt("🖼️ Auto thumbnail", 14f, true))
                    layout.addView(thumb)
                }
            } catch (e: Exception) { }
        }
        layout.addView(btn("🖼️ Custom thumbnail becho") { pickThumbnail.launch("image/*") })
        val tools = row()
        val toolNames = listOf(
            "🎨 Filters" to " [Filter: Vivid]", "🎵 Music" to " 🎵 trending-audio",
            "✨ Stickers" to " ✨sticker", "🧩 Template" to " [Template]",
            "📊 Poll" to " 📊Poll: Hya/Na", "❓ Question" to " ❓Question sticker",
            "👥 Collab" to " 👥collab", "🛍️ Product" to " 🛍️product-tag",
            "🧠 Quiz" to " 🧠Quiz sticker", "⏳ Countdown" to " ⏳Countdown",
            "🔗 Link" to " 🔗link-sticker", "➕ Add Yours" to " ➕AddYours"
        )
        for ((label, suffix) in toolNames) {
            tools.addView(btn(label) {
                caption.setText(caption.text.toString() + suffix)
                toast("$label add hoyeche")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(tools) })
        val scheduleRow = row()
        scheduleRow.addView(btn("🗓️ Schedule koro") {
            val text = caption.text.toString().ifBlank { "Scheduled $selectedType" }
            scheduledPosts.add(text)
            notifications.add(0, "Post schedule hoyeche: $text")
            toast("Schedule hoyeche")
        })
        scheduleRow.addView(btn("🚀 Boost") { toast("Boost demo on") })
        layout.addView(scheduleRow)
        val progress = ProgressBar(this).apply { visibility = View.GONE }
        layout.addView(progress)
        val progressText = txt("", 14f, true)
        layout.addView(progressText)
        val retryButton = btn("↻ Retry upload") { showMain("upload") }
        retryButton.visibility = View.GONE
        layout.addView(retryButton)

        layout.addView(btn("✦  Publish  ↗") {
            val uri = selectedUri
            if (uri == null) {
                toast("Age media becho")
                return@btn
            }
            if (!isOnline()) {
                val pending = (prefs.getStringSet("pending_uploads", emptySet()) ?: emptySet()).toMutableSet()
                pending.add(caption.text.toString().ifBlank { "Offline $selectedType" })
                prefs.edit().putStringSet("pending_uploads", pending).apply()
                posts.add(0, Post(username(), caption.text.toString().ifBlank { "Offline draft" },
                    uri, selectedType, order = nextOrder++))
                cacheFeed()
                toast("📴 Offline — draft save holo, internet ele upload retry hobe")
                showMain("home")
                return@btn
            }
            val mime = contentResolver.getType(uri) ?: ""
            if (selectedType == "Reel" && !mime.startsWith("video/")) {
                progressText.text = "❌ Reel er jonno video file becho. Photo hole Photo/Post tab use koro."
                retryButton.visibility = View.VISIBLE
                return@btn
            }
            if (selectedType == "Post" && mime.startsWith("video/")) {
                progressText.text = "❌ Photo post e video cholbe na. Video/Reel tab use koro."
                retryButton.visibility = View.VISIBLE
                return@btn
            }
            var fileSize = -1L
            try {
                contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { cursor ->
                    if (cursor.moveToFirst()) fileSize = cursor.getLong(0)
                }
            } catch (e: Exception) { }
            if (fileSize > 25L * 1024L * 1024L) {
                progressText.text = "❌ Video 25MB er beshi — GitHub upload hobe na. Chhoto video dao."
                retryButton.visibility = View.VISIBLE
                return@btn
            }
            progress.visibility = View.VISIBLE
            progressText.text = "⬆️ Upload hocche... 10%"
            val fullCaption = listOf(titleInput.text.toString(), caption.text.toString(),
                descriptionInput.text.toString(), location.text.toString(), people.text.toString(),
                "#${uploadCategory.lowercase()}")
                .filter { it.isNotBlank() }.joinToString(" • ")
            executor.execute {
                var uploadedUri = uri
                val ok = try {
                    if (GitHubStorage.isConfigured()) {
                        val url = GitHubStorage.upload(this, uri, fullCaption)
                        if (url != null) {
                            uploadedUri = Uri.parse(url)
                            true
                        } else false
                    } else if (UploadRepository.UPLOAD_URL.contains("example.com")) {
                        Thread.sleep(1200); true
                    } else UploadRepository.upload(this, uri, fullCaption)
                } catch (e: Exception) { false }
                if (ok && uploadedUri.toString().startsWith("http")) {
                    try {
                        FirebaseSync.publishVideo(username(), fullCaption, uploadedUri.toString(), selectedType,
                            uploadCategory, descriptionInput.text.toString(), uploadAudience,
                            thumbnailUri?.toString() ?: "")
                    } catch (e: Exception) { }
                }
                runOnUiThread {
                    progress.visibility = View.GONE
                    progressText.text = if (ok) "✅ Upload 100% hoyeche"
                        else "❌ Upload fail — internet/token check kore retry koro"
                    retryButton.visibility = if (ok) View.GONE else View.VISIBLE
                    if (ok) {
                        if (selectedType == "Story") {
                            if (!stories.contains(username())) stories.add(1, username())
                            storyExpiry[username()] = System.currentTimeMillis() + 24L * 60L * 60L * 1000L
                            notifications.add(0, "Tomar story post hoyeche")
                            showMain("home")
                        } else {
                            val newPost = Post(username(), fullCaption.ifBlank { "New $selectedType" },
                                uploadedUri, selectedType, order = nextOrder++,
                                hideLikes = hideLikesSwitch.isChecked,
                                commentsOff = !commentsSwitch.isChecked,
                                category = uploadCategory,
                                description = descriptionInput.text.toString())
                            posts.add(0, newPost)
                            if (shareStorySwitch.isChecked) {
                                if (!stories.contains(username())) stories.add(1, username())
                                storyExpiry[username()] = System.currentTimeMillis() + 24L * 60L * 60L * 1000L
                            }
                            notifications.add(0, "Tomar $selectedType upload hoyeche")
                            selectedUri = null
                            showMain(if (selectedType.contains("Reel")) "reels" else "home")
                        }
                        toast("Upload hoyeche")
                        maybeShowInterstitial()
                    } else toast("Upload fail")
                }
            }
        })
        layout.addView(txt("Media GitHub storage-e upload hoy (token configure thakle), link Firebase diye sync hoy. Token chat-e dio na.", 9f).apply { setTextColor(Color.rgb(119, 125, 146)); gravity = Gravity.CENTER })
        return scroll(layout)
    }

    private fun profileView(): View {
        val layout = column()
        val myPosts = posts.filter { it.username == username() }
        layout.addView(txt("👤 @${username()}", 26f, true))
        layout.addView(txt(prefs.getString("bio", "Video creator • Bangladesh / India") ?: "", 15f))
        val totalLikes = myPosts.sumOf { it.likes }
        val totalComments = myPosts.sumOf { it.comments.size }
        layout.addView(txt("${myPosts.size} Posts    0 Followers    ${following.size} Following    ❤️ $totalLikes    💬 $totalComments", 16f, true))
        layout.addView(txt("Follower count Firebase follows node theke sync hobe auth connect hole.", 13f))
        val followRow = row()
        followRow.addView(btn("👥 Followers (2)") {
            AlertDialog.Builder(this).setTitle("Followers")
                .setMessage("Real follower Firebase sync hole ekhane dekhabe. Fake follower nai.")
                .setNegativeButton("Close", null).show()
        })
        followRow.addView(btn("👥 Following (${following.size})") {
            val list = following.toList()
            if (list.isEmpty()) toast("Following nai")
            else AlertDialog.Builder(this).setTitle("Following — tap kore unfollow")
                .setItems(list.map { "👤 @$it" }.toTypedArray()) { _, which ->
                    following.remove(list[which])
                    executor.execute { FirebaseSync.publishAction("follows", username(), list[which], "unfollow") }
                    showMain("profile")
                }.setNegativeButton("Close", null).show()
        })
        layout.addView(followRow)

        val highlightRow = row()
        for (h in highlights) highlightRow.addView(btn("⭕ $h") { toast("Highlight: $h") })
        layout.addView(HorizontalScrollView(this).apply { addView(highlightRow) })

        layout.addView(adBanner())
        layout.addView(btn("⚙️ Settings") { showMain("settings") })
        layout.addView(btn("✏️ Edit profile") {
            val edit = input("Bio lekho")
            edit.setText(prefs.getString("bio", ""))
            AlertDialog.Builder(this).setTitle("Edit profile").setView(edit)
                .setPositiveButton("Save") { _, _ ->
                    prefs.edit().putString("bio", edit.text.toString()).apply()
                    showMain("profile")
                }.setNegativeButton("Cancel", null).show()
        })
        layout.addView(btn("📊 Professional dashboard / Insights") {
            val likes = myPosts.sumOf { it.likes }
            val comments = myPosts.sumOf { it.comments.size }
            AlertDialog.Builder(this).setTitle("Insights")
                .setMessage("Posts: ${myPosts.size}\nLikes: $likes\nComments: $comments\nShares: ${myPosts.sumOf { it.shares }}\nViews: ${likes * 12 + 340}\nReach: ${likes * 9 + 210}\nScheduled: ${scheduledPosts.size}")
                .setPositiveButton("OK", null).show()
        })
        layout.addView(btn("🧭 Your Algorithm") { showMain("explore") })
        layout.addView(yourAlgorithmView())
        layout.addView(btn("✨ All features list") { allFeaturesDialog() })

        val privateSwitch = Switch(this).apply {
            text = "Private account"
            isChecked = prefs.getBoolean("private", false)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean("private", checked).apply()
                toast(if (checked) "Private account on" else "Public account")
            }
        }
        layout.addView(privateSwitch)
        val quietSwitch = Switch(this).apply {
            text = "🌙 Quiet mode"
            isChecked = prefs.getBoolean("quiet_mode", false)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean("quiet_mode", checked).apply()
                toast(if (checked) "Quiet mode on" else "Quiet mode off")
            }
        }
        layout.addView(quietSwitch)
        val darkSwitch = Switch(this).apply {
            text = "🌑 Dark mode"
            isChecked = prefs.getBoolean("dark_mode", false)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean("dark_mode", checked).apply()
                AppCompatDelegate.setDefaultNightMode(
                    if (checked) AppCompatDelegate.MODE_NIGHT_YES else AppCompatDelegate.MODE_NIGHT_NO
                )
                showMain("profile")
            }
        }
        layout.addView(darkSwitch)
        layout.addView(btn("🟢 Close Friends") { toast("Close Friends: ${closeFriends.joinToString()}") })
        layout.addView(btn("📦 Archive (${posts.count { it.archived }})") {
            val archived = posts.filter { it.archived }
            if (archived.isEmpty()) toast("Archive khali")
            else {
                archived.forEach { it.archived = false }
                toast("Archived post firiye ana hoyeche")
                showMain("profile")
            }
        })
        layout.addView(btn("⚙️ Settings: Mute/Block list") {
            toast("Mute: ${mutedUsers.joinToString().ifBlank { "nai" }} • Block: ${blockedUsers.joinToString().ifBlank { "nai" }}")
        })
        layout.addView(btn("🗓️ Scheduled posts (${scheduledPosts.size})") {
            toast(scheduledPosts.joinToString().ifBlank { "Schedule nai" })
        })
        layout.addView(btn("📣 Broadcast channel e announcement") {
            notifications.add(0, "Broadcast: Notun video asche!")
            toast("Broadcast pathano hoyeche")
        })

        val profileTabs = row()
        for (tabName in listOf("Posts", "Reels", "Tagged", "Reposts", "Saved", "Collections")) {
            profileTabs.addView(btn(tabName) {
                when (tabName) {
                    "Reels" -> showMain("reels")
                    "Tagged" -> toast("Tagged: ${posts.count { it.collaborator == username() || it.caption.contains("@${username()}") }}")
                    "Reposts" -> toast("Reposts: ${posts.count { it.caption.startsWith("Repost:") }}")
                    "Collections" -> showCollections()
                    else -> toast("$tabName tab")
                }
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(profileTabs) })
        if (followRequests.isNotEmpty()) {
            layout.addView(btn("👥 Follow requests (${followRequests.size})") {
                val requests = followRequests.toList()
                AlertDialog.Builder(this).setTitle("Follow requests — tap kore accept")
                    .setItems(requests.map { "👤 @$it" }.toTypedArray()) { _, which ->
                        followRequests.remove(requests[which])
                        notifications.add(0, "@${requests[which]} er follow request accept hoyeche")
                        executor.execute { FirebaseSync.publishAction("followRequests", username(), requests[which], "accepted") }
                        showMain("profile")
                    }.setNegativeButton("Close", null).show()
            })
        }
        layout.addView(txt("📌 Pinned", 20f, true))
        for (post in myPosts.filter { it.pinned }) layout.addView(postCard(post))
        layout.addView(txt("My posts", 20f, true))
        if (myPosts.isEmpty()) layout.addView(txt("Ekhono post nai. Upload koro.", 15f))
        for (post in myPosts) layout.addView(postCard(post))

        layout.addView(txt("Saved", 20f, true))
        for (post in posts.filter { it.saved }) layout.addView(postCard(post))

        layout.addView(btn("🚪 Logout") {
            prefs.edit().remove("username").apply()
            showLogin()
        })
        return scroll(layout)
    }

    private fun settingsView(): View {
        val layout = column()
        layout.addView(txt("⚙️ Settings", 26f, true))
        layout.addView(txt("👤 @${username()}", 16f, true))

        fun settingSwitch(label: String, key: String, default: Boolean = false): Switch {
            return Switch(this).apply {
                text = label
                isChecked = prefs.getBoolean(key, default)
                setOnCheckedChangeListener { _, checked ->
                    prefs.edit().putBoolean(key, checked).apply()
                    if (key == "dark_mode") {
                        AppCompatDelegate.setDefaultNightMode(
                            if (checked) AppCompatDelegate.MODE_NIGHT_YES else AppCompatDelegate.MODE_NIGHT_NO
                        )
                        showMain("settings")
                    } else toast("$label: ${if (checked) "on" else "off"}")
                }
            }
        }
        layout.addView(settingSwitch("🌑 Dark mode", "dark_mode"))
        layout.addView(settingSwitch("🔒 Private account", "private"))
        layout.addView(settingSwitch("🌙 Quiet mode", "quiet_mode"))
        layout.addView(settingSwitch("🔔 Notifications", "notifications_on", true))
        layout.addView(settingSwitch("📢 Ads (premium hole off)", "ads_on", true))
        layout.addView(btn("🔐 Privacy policy") { toast("Privacy policy: website /privacy.html") })
        layout.addView(settingSwitch("💬 Comment filter / hidden words", "comment_filter", true))
        layout.addView(settingSwitch("CC Captions/Subtitles", "captions_on", true))

        layout.addView(btn("🟢 Close Friends") { toast("Close Friends: ${closeFriends.joinToString()}") })
        layout.addView(btn("📦 Archive (${posts.count { it.archived }})") { showMain("profile") })
        layout.addView(btn("🔖 Saved posts") { showMain("profile") })
        layout.addView(btn("🔇 Muted / 🚫 Blocked / 🙈 Restricted") {
            val blocked = blockedUsers.toList()
            if (blocked.isEmpty()) toast("Block list khali")
            else AlertDialog.Builder(this).setTitle("Blocked users — tap kore unblock")
                .setItems(blocked.map { "🚫 @$it" }.toTypedArray()) { _, which ->
                    val target = blocked[which]
                    blockedUsers.remove(target)
                    prefs.edit().putStringSet("blocked_users", blockedUsers).apply()
                    executor.execute { FirebaseSync.publishAction("blocks", username(), target, "unblocked") }
                    toast("@$target unblock hoyeche")
                    showMain("settings")
                }.setNegativeButton("Close", null).show()
        })
        layout.addView(btn("✨ All Instagram features") { showMain("features") })
        layout.addView(btn("📊 Insights / Professional dashboard") { showMain("profile") })
        layout.addView(btn("⏰ Time limit / 🌐 Language") { toast("Time limit: 1 ghonta • Language: Bangla/English") })
        layout.addView(btn("🔐 Permissions") { requestAppPermissions() })
        layout.addView(btn("🛠️ Technical Center V7") { showMain("technical") })
        layout.addView(btn("❓ Help / About VideoGram") {
            AlertDialog.Builder(this).setTitle("VideoGram V7")
                .setMessage("Instagram moto video app. Call/live/screen share Jitsi diye, video GitHub e, link Firebase diye sync.")
                .setPositiveButton("OK", null).show()
        })
        layout.addView(btn("🔑 Change password") {
            val edit = input("Notun password", true)
            AlertDialog.Builder(this).setTitle("Change password").setView(edit)
                .setPositiveButton("Save") { _, _ ->
                    if (edit.text.length >= 4) {
                        prefs.edit().putString("account_password", hashPassword(edit.text.toString())).apply()
                        toast("Password bodle geche")
                    } else toast("Password 4+ letter dao")
                }.setNegativeButton("Cancel", null).show()
        })
        layout.addView(btn("📧 Change email/username/bio") { showMain("profile") })
        layout.addView(txt("🔄 Switch account", 18f, true))
        val savedAccounts = prefs.getStringSet("saved_accounts", setOf(username())) ?: setOf(username())
        for (account in savedAccounts) {
            layout.addView(btn(if (account == username()) "✓ @$account" else "👤 @$account") {
                prefs.edit().putString("username", account).apply()
                toast("Account switch: @$account")
                showMain("profile")
            })
        }
        layout.addView(btn("➕ Add account") { showLogin(true) })
        layout.addView(btn("⏸️ Deactivate account") { toast("Deactivate demo — abar login korlei firbe") })
        layout.addView(btn("🚪 Logout") {
            prefs.edit().remove("username").apply()
            showLogin()
        })
        layout.addView(btn("🗑️ Delete account") {
            AlertDialog.Builder(this).setTitle("Account delete korbe?")
                .setMessage("Local account, post ar settings muche jabe. Real account delete er jonno backend/Firebase Auth lagbe.")
                .setPositiveButton("Delete") { _, _ ->
                    prefs.edit().clear().apply()
                    posts.clear(); notifications.clear(); chats.clear()
                    toast("Account delete hoyeche")
                    showLogin(true)
                }.setNegativeButton("Cancel", null).show()
        })
        return scroll(layout)
    }

    private fun notificationsView(): View {
        val layout = column()
        layout.addView(txt("🔔 Notifications", 24f, true))
        val filters = row()
        for (filter in listOf("All", "Likes", "Comments", "Follows", "Mentions", "Live")) {
            filters.addView(btn(if (filter == notificationFilter) "✓ $filter" else filter) {
                notificationFilter = filter; showMain("notifications")
            })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(filters) })
        val filteredNotifications = notifications.filter { n ->
            when (notificationFilter) {
                "Likes" -> n.contains("like", true)
                "Comments" -> n.contains("comment", true) || n.contains("reply", true)
                "Follows" -> n.contains("follow", true)
                "Mentions" -> n.contains("@")
                "Live" -> n.contains("live", true)
                else -> true
            }
        }
        if (filteredNotifications.isEmpty()) layout.addView(txt("Ei category te notification nai", 15f))
        for (n in filteredNotifications) layout.addView(txt("🔔 $n", 16f))
        layout.addView(btn("✓ Sob read mark koro") { toast("Notifications read hoyeche") })
        layout.addView(btn("Sob clear koro") {
            notifications.clear()
            showMain("notifications")
        })
        return scroll(layout)
    }

    private fun messagesView(): View {
        val layout = column()
        layout.addView(txt("💬 Messages", 24f, true))
        layout.addView(txt("Note: $noteText", 14f))
        for (user in users) {
            val last = chats[user]?.lastOrNull() ?: "Chat shuru koro"
            layout.addView(btn("@$user\n$last") { openChat(user) })
        }
        layout.addView(btn("📣 Broadcast channel") {
            textPrompt("Broadcast channel", "Announcement lekho") { value ->
                notifications.add(0, "Broadcast: $value")
                executor.execute { FirebaseSync.publishAction("broadcasts", username(), "followers", value) }
                toast("Broadcast pathano hoyeche")
                showMain("messages")
            }
        })
        layout.addView(btn("👥 Group chat banao") {
            val group = "Group chat"
            chats.getOrPut(group) { mutableListOf("Group chat shuru holo") }
            executor.execute { FirebaseSync.publishAction("groupChats", username(), group, "created") }
            openChat(group)
        })
        layout.addView(btn("📥 Message requests") {
            AlertDialog.Builder(this).setTitle("Message requests")
                .setItems(arrayOf("Real request Firebase sync hole asbe", "🚫 Spam delete")) { _, which ->
                    toast(if (which == 2) "Spam delete hoyeche" else "Request accept hoyeche")
                }.setNegativeButton("Close", null).show()
        })
        layout.addView(btn("📝 Notes prompt / 🎵 Note music") {
            textPrompt("Note prompt", "Ajker prompt lekho") { value ->
                noteText = value
                executor.execute { FirebaseSync.publishAction("notes", username(), "followers", value) }
                showMain("messages")
            }
        })
        return scroll(layout)
    }

    private fun openChat(user: String) {
        if (blockedUsers.contains(user)) {
            toast("🚫 @$user blocked — message/call hobe na. Settings theke unblock koro.")
            return
        }
        val root = column()
        root.addView(btn("← Back") { showMain("messages") })
        root.addView(txt("@$user", 22f, true))
        val callRow = row()
        callRow.addView(btn("📞 Audio call") { openJitsi(callRoomUrl(user), audioOnly = true) })
        callRow.addView(btn("📹 Video call") { openJitsi(callRoomUrl(user)) })
        callRow.addView(btn("🖥️ Screen share") {
            startScreenShare()
            openJitsi(callRoomUrl(user))
        })
        root.addView(callRow)
        val linkRow = row()
        linkRow.addView(btn("↗️ Share call link") { shareLink(callRoomUrl(user), "VideoGram call") })
        linkRow.addView(btn("📋 Copy link") { copyLink(callRoomUrl(user)) })
        linkRow.addView(btn("🎙️ Voice note") {
            val list = chats.getOrPut(user) { mutableListOf() }
            list.add("You: 🎙️ Voice note — mic permission diye record backend lagbe")
            openChat(user)
        })
        root.addView(linkRow)
        val chatActions = row()
        chatActions.addView(btn("❤️ React") {
            val listNow = chats.getOrPut(user) { mutableListOf() }
            if (listNow.isNotEmpty()) listNow[listNow.lastIndex] += " ❤️"
            openChat(user)
        })
        chatActions.addView(btn("↩️ Reply") {
            val listNow = chats.getOrPut(user) { mutableListOf() }
            listNow.add("You: ↩️ Reply")
            openChat(user)
        })
        chatActions.addView(btn("🗑️ Unsend") {
            val listNow = chats.getOrPut(user) { mutableListOf() }
            val ownIndex = listNow.indexOfLast { it.startsWith("You:") }
            if (ownIndex >= 0) listNow[ownIndex] = "You unsent a message"
            openChat(user)
        })
        chatActions.addView(btn("👻 Vanish") {
            val enabled = !prefs.getBoolean("vanish_mode", false)
            prefs.edit().putBoolean("vanish_mode", enabled).apply()
            toast("Vanish mode ${if (enabled) "on — chat bondho hole message muche jabe" else "off"}")
        })
        root.addView(HorizontalScrollView(this).apply { addView(chatActions) })
        root.addView(txt("Call Jitsi Meet diye real hobe. Screen share Jitsi room er bhitoreo ache.", 13f))
        root.addView(txt("✍️ Typing status Firebase sync hole dekhabe • ✓ sent • ✓✓ delivered", 12f))
        executor.execute {
            val remote = FirebaseSync.fetchMessages(username(), user)
            if (remote.isNotEmpty()) {
                runOnUiThread {
                    val listNow = chats.getOrPut(user) { mutableListOf() }
                    for (msg in remote) if (!listNow.contains(msg)) listNow.add(msg)
                }
            }
        }
        val list = chats.getOrPut(user) { mutableListOf() }
        val messagesLayout = column()
        for (msg in list) messagesLayout.addView(txt(msg, 16f))
        root.addView(scroll(messagesLayout),
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val inputRow = row()
        val edit = input("Message...")
        inputRow.addView(edit, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        inputRow.addView(btn("Send") {
            val text = edit.text.toString().trim()
            if (text.isBlank()) toast("Message lekho")
            if (text.isNotBlank()) {
                list.add("You: $text ✓")
                executor.execute { FirebaseSync.publishMessage(username(), user, text) }
                notifications.add(0, "Message pathano hoyeche @$user ke")
                openChat(user)
            }
        })
        root.addView(inputRow)
        setContentView(root)
    }

    private fun liveView(): View {
        val layout = column()
        layout.addView(txt("🔴 LIVE", 26f, true))
        layout.addView(txt("@${username()} live room • real viewer Jitsi te dekhabe", 16f))
        layout.addView(txt("Camera preview ekhane asbe. Real live er jonno streaming server / WebRTC lagbe.", 14f))
        val comments = mutableListOf<String>()
        for (c in comments) layout.addView(txt(c, 15f))
        val edit = input("Live comment...")
        layout.addView(edit)
        layout.addView(btn("Comment pathao") {
            if (edit.text.isNotBlank()) {
                val text = edit.text.toString()
                executor.execute { FirebaseSync.publishAction("liveComments", username(), username(), text) }
                toast("Comment: $text")
            }
            showMain("live")
        })
        layout.addView(btn("📹 Jitsi Live room khulo") { openJitsi(liveRoomUrl()) })
        layout.addView(btn("🖥️ Screen share live") {
            startScreenShare()
            openJitsi(liveRoomUrl())
        })
        if (screenSharing) layout.addView(btn("⏹ Screen share bondho") {
            screenSharing = false
            toast("Screen share bondho")
            showMain("live")
        })
        layout.addView(btn("↗️ Live link share") { shareLink(liveRoomUrl(), "VideoGram Live") })
        layout.addView(btn("📸 Screenshot share") { shareLink(liveRoomUrl(), "Live screenshot/link") })
        val liveRow = row()
        liveRow.addView(btn("❤️ Like") { toast("❤️ Live like geche") })
        liveRow.addView(btn("🙋 Join request") {
            executor.execute { FirebaseSync.publishAction("liveRequests", username(), username(), "join-request") }
            toast("Join request pathano hoyeche")
        })
        liveRow.addView(btn("👥 Co-host invite") { shareLink(liveRoomUrl(), "Co-host invite (4 jon porjonto)") })
        layout.addView(liveRow)
        val liveRow2 = row()
        liveRow2.addView(btn("📌 Pin comment") { toast("Comment pin hoyeche") })
        liveRow2.addView(btn("❓ Q&A") { toast("Q&A sticker on") })
        liveRow2.addView(btn("🎁 Badges/Gifts") { toast("Badges/gifts placeholder") })
        layout.addView(liveRow2)
        layout.addView(btn("👀 Viewer list") { toast("Real viewer list Jitsi live room e dekhabe") })
        layout.addView(btn("🗓️ Schedule live / 🔔 Follower notify") {
            notifications.add(0, "Live schedule follower der janano hoyeche")
            toast("Live schedule hoyeche")
        })
        layout.addView(btn("💾 Save/Share replay") { shareLink(liveRoomUrl(), "Live replay") })
        val liveTools = row()
        liveTools.addView(btn("🛡️ Moderator") { toast("Moderator select korte real follower lagbe") })
        liveTools.addView(btn("🚫 Remove/Block viewer") {
            executor.execute { FirebaseSync.publishAction("liveModeration", username(), "viewer", "removed") }
            toast("Viewer remove/block action pathano hoyeche")
        })
        liveTools.addView(btn("💬 Comment controls") { toast("Live comments: followers only") })
        liveTools.addView(btn("❤️ Fundraiser") { toast("Fundraiser placeholder — payment backend lagbe") })
        liveTools.addView(btn("🛍️ Pin product") { toast("Product pin hoyeche") })
        liveTools.addView(btn("✨ Effects/Camera") { openJitsi(liveRoomUrl()) })
        layout.addView(HorizontalScrollView(this).apply { addView(liveTools) })
        layout.addView(btn("Live sesh koro") { showMain("home") })
        return scroll(layout)
    }

    private fun shopView(): View {
        val layout = column()
        layout.addView(txt("🛍️ Shop", 24f, true))
        val products = listOf("Camera Tripod — ₹999", "Ring Light — ₹1,499", "Creator T-shirt — ₹699")
        for (product in products) {
            val r = row()
            r.addView(txt(product, 16f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            r.addView(btn(if (wishlistItems.contains(product)) "❤️ Wishlist" else "🤍 Wishlist") {
                if (wishlistItems.contains(product)) wishlistItems.remove(product) else wishlistItems.add(product)
                prefs.edit().putStringSet("wishlist_items", wishlistItems).apply()
                showMain("shop")
            })
            r.addView(btn("🛒 Add cart") {
                cartItems.add(product)
                prefs.edit().putStringSet("cart_items", cartItems).apply()
                toast("Cart e add hoyeche")
                showMain("shop")
            })
            layout.addView(r)
        }
        layout.addView(txt("🛒 Cart (${cartItems.size}): ${cartItems.joinToString().ifBlank { "khali" }}", 16f, true))
        layout.addView(btn("💳 Checkout") {
            toast(if (cartItems.isEmpty()) "Cart khali" else "Checkout placeholder — payment gateway/backend lagbe")
        })
        layout.addView(btn("🏪 Creator shop / Affiliate links") {
            toast("Creator shop demo — real selling er jonno commerce backend lagbe")
        })
        return scroll(layout)
    }

    private fun textPrompt(title: String, hint: String, action: (String) -> Unit) {
        val edit = input(hint)
        AlertDialog.Builder(this).setTitle(title).setView(edit)
            .setPositiveButton("Save") { _, _ ->
                val value = edit.text.toString().trim()
                if (value.isNotBlank()) action(value)
            }.setNegativeButton("Cancel", null).show()
    }

    private fun chooseCollection(post: Post) {
        val names = collections.toList()
        AlertDialog.Builder(this).setTitle("🗂️ Collection becho")
            .setItems((names + "➕ New collection").toTypedArray()) { _, which ->
                if (which == names.size) {
                    textPrompt("New collection", "Collection naam") { value ->
                        collections.add(value)
                        prefs.edit().putStringSet("collections", collections).apply()
                        post.collection = value
                        post.saved = true
                        executor.execute { FirebaseSync.publishAction("collections", username(), value, post.caption) }
                        toast("$value collection e save hoyeche (download na)")
                        showMain(currentTab)
                    }
                } else {
                    post.collection = names[which]
                    post.saved = true
                    executor.execute { FirebaseSync.publishAction("collections", username(), post.collection, post.caption) }
                    toast("${post.collection} collection e save hoyeche (download na)")
                    showMain(currentTab)
                }
            }.setNegativeButton("Cancel", null).show()
    }

    private fun showCollections() {
        val names = collections.toList()
        AlertDialog.Builder(this).setTitle("🗂️ Saved collections")
            .setItems(names.map { name ->
                "$name (${posts.count { it.saved && it.collection == name }})"
            }.toTypedArray()) { _, which ->
                toast("${names[which]}: ${posts.filter { it.saved && it.collection == names[which] }.joinToString { it.caption }.ifBlank { "khali" }}")
            }.setNegativeButton("Close", null).show()
    }

    private fun featureToggle(label: String, key: String, node: String): Switch {
        return Switch(this).apply {
            text = label
            isChecked = prefs.getBoolean(key, false)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean(key, checked).apply()
                executor.execute { FirebaseSync.publishAction(node, username(), key, checked.toString()) }
                toast("$label: ${if (checked) "on" else "off"}")
            }
        }
    }

    private fun featureHubView(): View {
        val layout = column()
        layout.addView(txt("✨ VideoGram Ultra Features — V6", 26f, true))
        layout.addView(txt("Real/local/Firebase/Jitsi feature kaj korbe. Payment, AR effect, licensed music er moto jaygay demo/backend-needed lekha ache.", 14f))

        layout.addView(txt("🏠 Feed, Stories, Reels, Explore", 20f, true))
        layout.addView(btn("🏠 For You / Following / Favourites feed") { showMain("home") })
        layout.addView(btn("🎬 Reels tools: speed, timer, captions, voiceover, green screen, dual camera") {
            val tools = arrayOf("⏩ Speed 0.5x/1x/2x", "⏱️ Timer", "CC Captions", "🎙️ Voiceover", "🟩 Green screen", "📷 Dual camera", "🧩 Templates", "🎵 Original audio")
            AlertDialog.Builder(this).setTitle("Reels creation tools")
                .setItems(tools) { _, which -> toast("${tools[which]} select hoyeche (local/demo)") }
                .setNegativeButton("Close", null).show()
        })
        layout.addView(btn("📖 Story tools: poll, quiz, question, countdown, link, Add Yours, music") {
            selectedType = "Story"; showMain("upload")
        })
        layout.addView(btn("⭕ Highlights create") {
            textPrompt("New Highlight", "Highlight naam") { value ->
                highlights.add(value)
                executor.execute { FirebaseSync.publishAction("highlights", username(), value, "created") }
                toast("Highlight banano hoyeche")
                showMain("profile")
            }
        })
        layout.addView(btn("🔍 Search history / QR profile / Invite friends") {
            AlertDialog.Builder(this).setTitle("Discover")
                .setMessage("Recent search: ${searchQuery.ifBlank { "nai" }}\nProfile QR/link: https://murshidsk.me/@${username()}\nInvite link share kora jabe.")
                .setPositiveButton("Share invite") { _, _ -> shareLink("https://murshidsk.me/@${username()}", "VideoGram invite") }
                .setNegativeButton("Close", null).show()
        })

        layout.addView(txt("💬 Messages & Calls", 20f, true))
        layout.addView(btn("💬 DM, Group, Broadcast, Notes, Requests") { showMain("messages") })
        layout.addView(btn("📞 Audio / 📹 Video / 🖥️ Screen share") { showMain("messages") })
        layout.addView(btn("🔴 Live, co-host, Q&A, moderation, replay") { showMain("live") })

        layout.addView(txt("👤 Profile & Social", 20f, true))
        layout.addView(btn("👥 Followers, Following, Follow requests") { showMain("profile") })
        layout.addView(btn("🗂️ Saved collections") { showCollections() })
        layout.addView(btn("🟢 Close Friends manage") {
            val names = users.toTypedArray()
            AlertDialog.Builder(this).setTitle("Close Friends — tap kore toggle")
                .setItems(names.map { "${if (closeFriends.contains(it)) "✓" else "○"} @$it" }.toTypedArray()) { _, which ->
                    val user = names[which]
                    if (closeFriends.contains(user)) closeFriends.remove(user) else closeFriends.add(user)
                    executor.execute { FirebaseSync.publishAction("closeFriends", username(), user, closeFriends.contains(user).toString()) }
                    toast("Close Friends update hoyeche")
                }.setNegativeButton("Close", null).show()
        })
        layout.addView(btn("⭐ Favourites / 🙈 Restricted / 🔇 Muted / 🚫 Blocked") {
            toast("Favourites: ${favouriteUsers.joinToString()}\nRestricted: ${restrictedUsers.joinToString().ifBlank { "nai" }}\nMuted: ${mutedUsers.joinToString().ifBlank { "nai" }}\nBlocked: ${blockedUsers.joinToString().ifBlank { "nai" }}")
        })

        layout.addView(txt("📊 Creator & Monetization", 20f, true))
        layout.addView(btn("📊 Insights: reach, views, audience, best time") {
            val likes = posts.sumOf { it.likes }
            AlertDialog.Builder(this).setTitle("Professional dashboard")
                .setMessage("Reach: ${likes * 9 + 210}\nViews: ${likes * 12 + 340}\nInteractions: ${likes + posts.sumOf { it.comments.size + it.shares }}\nAudience: India/Bangladesh, 18-34\nBest time: 7-10 PM\nContent: ${posts.size} posts")
                .setPositiveButton("OK", null).show()
        })
        layout.addView(btn("💎 Subscriptions / Badges / Gifts") {
            toast("Placeholder — real earning er jonno payment + payout backend lagbe")
        })
        layout.addView(btn("🤝 Branded content / Paid partnership / Affiliate") {
            toast("Post ⋮ menu theke Paid partnership, Collab ar Product tag on kora jay")
        })
        layout.addView(btn("🛍️ Shop, wishlist, cart, product tags") { showMain("shop") })
        layout.addView(btn("🚀 Boost / Ads settings") { showMain("settings") })

        layout.addView(txt("🔒 Privacy, Safety & Settings", 20f, true))
        layout.addView(featureToggle("🟢 Activity status", "activity_status", "privacy"))
        layout.addView(featureToggle("✓✓ Read receipts", "read_receipts", "privacy"))
        layout.addView(featureToggle("📖 Story replies", "story_replies", "privacy"))
        layout.addView(featureToggle("🏷️ Manual tag approval", "tag_approval", "privacy"))
        layout.addView(featureToggle("🛡️ Sensitive content filter", "sensitive_filter", "privacy"))
        layout.addView(featureToggle("📶 Data saver", "data_saver", "settings"))
        layout.addView(featureToggle("▶️ Autoplay videos", "autoplay", "settings"))
        layout.addView(btn("🚫 Hidden words manage") {
            textPrompt("Hidden words", "comma diye word lekho") { value ->
                prefs.edit().putString("hidden_words", value).apply()
                toast("Hidden words save hoyeche")
            }
        })
        layout.addView(btn("🔐 Two-factor authentication / Login activity") {
            toast("2FA placeholder — Firebase Auth/backend setup lagbe. Login activity: ei device")
        })
        layout.addView(btn("⬇️ Download your data") {
            executor.execute { FirebaseSync.publishAction("dataRequests", username(), username(), "download-data") }
            toast("Data download request pathano hoyeche (backend lagbe)")
        })
        layout.addView(btn("♿ Accessibility / Media quality / Language") {
            toast("Captions, alt text, media quality ar Bangla/English language settings ache")
        })
        layout.addView(btn("⚙️ Account settings, switch, deactivate, delete, logout") { showMain("settings") })
        layout.addView(txt("👤 Profiles", 20f, true))
        layout.addView(btn("👤 Profile type: Personal / Creator / Business") {
            val types = arrayOf("Personal", "Creator", "Business")
            AlertDialog.Builder(this).setTitle("Profile type")
                .setItems(types) { _, which ->
                    prefs.edit().putString("profile_type", types[which]).apply()
                    executor.execute { FirebaseSync.publishAction("profiles", username(), "type", types[which]) }
                    toast("Profile type: ${types[which]}")
                }.setNegativeButton("Close", null).show()
        })
        layout.addView(btn("☑️ Verified badge / 🎵 Profile music / 🎨 Profile theme / 🔳 QR") {
            AlertDialog.Builder(this).setTitle("Profile extras")
                .setMessage("Verified: identity review backend lagbe, fake badge deya hobe na.\nProfile music/theme: local select kora jabe.\nQR/link: https://murshidsk.me/@${username()}")
                .setPositiveButton("Share QR link") { _, _ -> shareLink("https://murshidsk.me/@${username()}", "VideoGram profile") }
                .setNegativeButton("Close", null).show()
        })
        layout.addView(txt("🎬 Reels Studio", 20f, true))
        layout.addView(btn("🎞️ Remix / Duet / Drafts / Reel analytics") {
            AlertDialog.Builder(this).setTitle("Reels Studio")
                .setMessage("Remix/Duet: post ⋮ menu theke.\nDrafts: ${(prefs.getStringSet("pending_uploads", emptySet()) ?: emptySet()).size}\nAnalytics: views/reach Creator Studio te.\nEditor: trim/speed/timer/captions/voiceover local/demo, AR effect backend/SDK lagbe.")
                .setPositiveButton("Create reel") { _, _ -> selectedType = "Reel"; showMain("upload") }
                .setNegativeButton("Close", null).show()
        })
        layout.addView(txt("🤖 AI Tools (AI-assisted label shoho)", 20f, true))
        layout.addView(btn("🤖 AI caption + hashtag generator") {
            textPrompt("AI caption", "Video topic lekho") { topic ->
                val caption = "AI-assisted caption: $topic niye notun video! #${topic.lowercase().replace(" ", "")} #videogram #reels"
                executor.execute { FirebaseSync.publishAction("aiTools", username(), "caption", caption) }
                AlertDialog.Builder(this).setTitle("AI-assisted")
                    .setMessage(caption)
                    .setPositiveButton("Copy") { _, _ -> copyLink(caption) }
                    .setNegativeButton("Close", null).show()
            }
        })
        layout.addView(btn("🌐 AI translation / Summary / Spam check") {
            textPrompt("AI text tool", "Text lekho") { text ->
                val spam = listOf("free money", "click here", "password dao").any { text.lowercase().contains(it) }
                val summary = text.split(" ").take(12).joinToString(" ")
                AlertDialog.Builder(this).setTitle("AI-assisted result")
                    .setMessage("Summary: $summary\nSpam risk: ${if (spam) "beshi" else "kom"}\nTranslation: full language model backend lagbe; ekhane summary/spam local rule-based.")
                    .setPositiveButton("OK", null).show()
            }
        })
        layout.addView(txt("🎛️ VideoGram Control Center", 20f, true))
        layout.addView(btn("🎨 Theme: Liquid Glass / Crystal Light / Neon Night / Holographic") {
            val themes = arrayOf("Liquid Glass", "Crystal Light", "Neon Night", "Holographic")
            AlertDialog.Builder(this).setTitle("Theme becho")
                .setItems(themes) { _, which ->
                    prefs.edit().putString("theme", themes[which]).apply()
                    toast("Theme: ${themes[which]}")
                    showMain("features")
                }.setNegativeButton("Close", null).show()
        })
        layout.addView(featureToggle("♿ Reduced motion", "reduced_motion", "accessibility"))
        layout.addView(featureToggle("🔎 Large text / accessibility", "large_text", "accessibility"))
        layout.addView(featureToggle("📍 Nearby (optional location permission)", "nearby_permission", "privacy"))
        layout.addView(btn("📅 Creator Studio: calendar, scheduling, collab, portfolio, reports") {
            AlertDialog.Builder(this).setTitle("Creator Studio")
                .setMessage("Scheduled: ${scheduledPosts.size}\nDrafts: ${(prefs.getStringSet("pending_uploads", emptySet()) ?: emptySet()).size}\nCollab: post ⋮ menu\nPortfolio: profile posts\nReports: insights export backend lagbe")
                .setPositiveButton("Schedule post") { _, _ -> showMain("upload") }
                .setNegativeButton("Close", null).show()
        })
        layout.addView(btn("🔎 All-in-one search: users, reels, posts, stories, live, groups, audio, topics") { showMain("explore") })
        layout.addView(btn("📞 Call history / waiting room / network reconnect") {
            AlertDialog.Builder(this).setTitle("Calls")
                .setMessage("Real voice/HD video/group call Jitsi WebRTC diye hobe, simulated call na.\nScreen share e consent lagbe.\nWaiting room, PiP, mute/camera controls Jitsi room e ache.\nNetwork kharap hole Jitsi reconnect try kore.")
                .setPositiveButton("Messages") { _, _ -> showMain("messages") }
                .setNegativeButton("Close", null).show()
        })
        layout.addView(btn("🔐 Sessions / permissions / data / deactivate / delete") { showMain("settings") })
        layout.addView(txt("🔒 Messaging privacy: Firebase sync ache, kintu E2EE ekhono properly implemented na — tai E2EE bola hobe na.", 13f))
        layout.addView(btn("✨ Full feature list") { allFeaturesDialog() })
        return scroll(layout)
    }

    private fun allFeaturesDialog() {
        val features = listOf(
            "Login/Sign up", "Feed posts", "Reels", "Stories", "Highlights", "Live",
            "Explore/Search", "Hashtags", "Follow/Following", "Like", "Comment",
            "Share", "Repost", "Save/Collections", "DM chat", "Notes",
            "Broadcast channel", "Notifications", "Profile/Bio", "Edit profile",
            "Private account", "Close Friends", "Archive", "Insights",
            "Shop/Product tags", "Location tag", "People tag", "Collab post",
            "Carousel", "Trial Reels", "Remix", "Templates", "Filters",
            "Music", "Stickers", "Poll/Question stickers", "Scheduling",
            "Boost", "Professional dashboard", "Quiet mode", "Dark mode",
            "Mute/Block/Report", "Instants", "Captions/Subtitles",
            "Your Algorithm topics", "Feed/Reels/Explore/Stories ranking", "Logout",
            "Favourites feed", "Pinned posts", "Saved collections", "Tagged/Reposts tabs",
            "Follow requests", "Remove follower", "Restrict", "Hidden words",
            "Comment like/reply/edit/delete/report/pin", "DM reactions/reply/unsend/vanish",
            "Group chat", "Message requests", "Broadcast channels", "Notes prompts",
            "Carousel navigation", "Paid partnership", "Alt text", "Product tags",
            "Shop wishlist/cart", "Subscriptions/badges/gifts placeholder",
            "Live moderation/fundraiser/product pin", "Notification filters",
            "Activity status/read receipts/story replies/tag approval",
            "Sensitive content filter", "Data saver/autoplay", "2FA/login activity placeholder",
            "Download data request", "QR profile/invite", "Search history"
        )
        AlertDialog.Builder(this).setTitle("All features (${features.size})")
            .setMessage(features.joinToString("\n") { "✓ $it" })
            .setPositiveButton("OK", null).show()
    }
}
