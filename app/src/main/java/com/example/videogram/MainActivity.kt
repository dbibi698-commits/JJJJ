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
        var description: String = ""
    )

    private val prefs by lazy { getSharedPreferences("videogram", MODE_PRIVATE) }
    private var currentTab = "home"
    private var selectedUri: Uri? = null
    private var selectedType = "Reel"
    private var searchQuery = ""
    private var noteText = "Ajke mood khub bhalo"
    private val executor = Executors.newSingleThreadExecutor()
    private val handler = Handler(Looper.getMainLooper())

    private val users = mutableListOf("rahim", "priya", "arjun", "sneha", "kabir")
    private val following = mutableSetOf("priya", "arjun")
    private val stories = mutableListOf("Your story", "rahim", "priya", "arjun", "sneha", "kabir")
    private val highlights = mutableListOf("Travel", "Food", "Friends", "Work")
    private val notifications = mutableListOf(
        "priya tomar post e like diyeche",
        "arjun tomake follow koreche",
        "sneha comment koreche: Darun video!"
    )
    private val chats = mutableMapOf<String, MutableList<String>>(
        "priya" to mutableListOf("Priya: Hi! Video ta darun chilo"),
        "rahim" to mutableListOf("Rahim: Kal live e asbe?")
    )
    private val closeFriends = mutableSetOf("priya", "sneha")
    private val mutedUsers = mutableSetOf<String>()
    private val blockedUsers = mutableSetOf<String>()
    private val scheduledPosts = mutableListOf<String>()
    private val instants = mutableListOf("priya: Instant photo", "sneha: Instant photo")
    private var nextOrder = 100
    private var screenSharing = false
    private var thumbnailUri: Uri? = null
    private var uploadCategory = "Travel"
    private var uploadAudience = "Public"
    private var searchTab = "All"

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

    private val posts = mutableListOf(
        Post("priya", "Sunset reel #travel #reels", type = "Reel", likes = 128, comments = mutableListOf("sneha: Khub sundor")),
        Post("arjun", "New song cover #music", type = "Post", likes = 86),
        Post("sneha", "Food vlog #food #explore", type = "Reel", likes = 214, comments = mutableListOf("kabir: Recipe dao"))
    )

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
        layout.addView(txt("🧭 Your Algorithm", 20f, true))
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
        if (Build.VERSION.SDK_INT >= 31) wanted.add(Manifest.permission.BLUETOOTH_CONNECT)
        if (Build.VERSION.SDK_INT >= 33) {
            wanted.add(Manifest.permission.POST_NOTIFICATIONS)
            wanted.add(Manifest.permission.READ_MEDIA_VIDEO)
            wanted.add(Manifest.permission.READ_MEDIA_IMAGES)
        }
        val missing = wanted.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isNotEmpty()) requestPermissions(missing.toTypedArray(), 1001)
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
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(full)))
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
            setBackgroundColor(if (prefs.getBoolean("dark_mode", false)) Color.rgb(18, 18, 24) else Color.rgb(250, 250, 252))
        }

        val top = row()
        top.addView(txt("VideoGram", 24f, true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(btn("➕ Create") { showMain("upload") })
        top.addView(btn("🔔") { showMain("notifications") })
        top.addView(btn("💬") { showMain("messages") })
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
            else -> homeView()
        }
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val nav = row()
        val tabs = listOf("home" to "🏠 Home", "explore" to "🔍 Explore", "reels" to "🎬 Reels", "upload" to "➕ Upload", "profile" to "👤 Profile")
        for ((key, label) in tabs) {
            val b = btn(label) { showMain(key) }
            if (key == tab) {
                b.setTypeface(b.typeface, Typeface.BOLD)
                b.background = GradientDrawable(
                    GradientDrawable.Orientation.LEFT_RIGHT,
                    intArrayOf(Color.rgb(252, 175, 69), Color.rgb(193, 53, 132), Color.rgb(131, 58, 180))
                ).apply { cornerRadius = dp(18).toFloat() }
                b.setTextColor(Color.WHITE)
            }
            nav.addView(b, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        root.addView(nav)
        setContentView(root)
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
            storyRow.addView(btn(if (closeFriends.contains(story)) "🟢\n$story" else "⭕\n$story") {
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

        rankedFeed().forEachIndexed { index, post ->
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
        if (post.type == "Carousel") card.addView(txt("● ○ ○  Carousel 1/3 — swipe demo", 14f, true))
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
        actions.addView(btn(if (post.saved) "🔖 Saved" else "🔖 Save") {
            post.saved = !post.saved
            toast(if (post.saved) "Saved collection e geche (download na)" else "Save sorano hoyeche")
            showMain(currentTab)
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
            "❤️ Hide/show like count", "🎞️ Remix koro", "🚀 Boost post"
        ) else arrayOf(
            "🔖 Save (download na)", "↗️ Share", "📋 Copy link", "🙈 Not interested",
            "🔇 Mute account", "🚫 Block", "⚠️ Report", "🎞️ Remix koro",
            "👥 Collab post", "🛍️ Product tag"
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
                    "👥 Collab post" -> toast("Collab invite geche")
                    "🛍️ Product tag" -> showMain("shop")
                }
            }.setNegativeButton("Close", null).show()
    }

    private fun commentDialog(post: Post) {
        val edit = input("Comment lekho...")
        AlertDialog.Builder(this).setTitle("Comments")
            .setMessage(post.comments.joinToString("\n").ifBlank { "Ekhono comment nai" })
            .setView(edit)
            .setPositiveButton("Post") { _, _ ->
                val text = edit.text.toString().trim()
                if (text.isNotBlank()) {
                    post.comments.add("${username()}: $text")
                    executor.execute { FirebaseSync.publishAction("comments", username(), post.username, text) }
                    notifications.add(0, "Tumi comment korecho: $text")
                }
                showMain(currentTab)
            }.setNegativeButton("Close", null).show()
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

    private fun uploadView(): View {
        val layout = column()
        layout.addView(txt("➕ Create", 24f, true))
        val types = row()
        for (type in listOf("Post", "Carousel", "Reel", "Trial Reel", "Story", "Live")) {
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
            layout.addView(txt("Age photo / video becho", 16f))
        }

        layout.addView(btn("🎥 Video becho") { pickMedia.launch("video/*") })
        layout.addView(btn("🖼 Photo becho") { pickMedia.launch("image/*") })
        val caption = input("Caption, #hashtag, @mention...")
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

        layout.addView(btn("⬆️ Upload / Share") {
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
        layout.addView(txt("🎨 Filters, 🎵 music, ✨ stickers, 🧩 templates, 📊 poll, 🗓️ scheduling, 👥 collab — sob tool upore ache (local/demo).", 13f))
        return scroll(layout)
    }

    private fun profileView(): View {
        val layout = column()
        val myPosts = posts.filter { it.username == username() }
        layout.addView(txt("👤 @${username()}", 26f, true))
        layout.addView(txt(prefs.getString("bio", "Video creator • Bangladesh / India") ?: "", 15f))
        val totalLikes = myPosts.sumOf { it.likes }
        val totalComments = myPosts.sumOf { it.comments.size }
        layout.addView(txt("${myPosts.size} Posts    2 Followers    ${following.size} Following    ❤️ $totalLikes    💬 $totalComments", 16f, true))
        layout.addView(txt("Follower count Firebase follows node theke sync hobe auth connect hole.", 13f))
        val followRow = row()
        followRow.addView(btn("👥 Followers (2)") {
            AlertDialog.Builder(this).setTitle("Followers")
                .setItems(arrayOf("👤 priya • mutual • Follow back", "👤 arjun • mutual • Remove")) { _, _ -> toast("Follower action demo") }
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
        layout.addView(btn("📊 Insights / Professional dashboard") { showMain("profile") })
        layout.addView(btn("⏰ Time limit / 🌐 Language") { toast("Time limit: 1 ghonta • Language: Bangla/English") })
        layout.addView(btn("🔐 Permissions") { requestAppPermissions(); toast("Camera/mic/notification permission check koro") })
        layout.addView(btn("❓ Help / About VideoGram") {
            AlertDialog.Builder(this).setTitle("VideoGram V5")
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
        for (n in notifications) layout.addView(txt("🔔 $n", 16f))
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
            notifications.add(0, "Broadcast channel update")
            toast("Channel khola hoyeche")
        })
        layout.addView(btn("👥 Group chat banao") { toast("Group chat: priya, rahim, sneha") })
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
            list.add("You: 🎙️ Voice note (demo)")
            openChat(user)
        })
        root.addView(linkRow)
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
            if (text.isNotBlank()) {
                list.add("You: $text ✓")
                executor.execute { FirebaseSync.publishMessage(username(), user, text) }
                notifications.add(0, "Message pathano hoyeche @$user ke")
                openChat(user)
                handler.postDelayed({
                    list.add("$user: Bujhlam! Darun")
                    notifications.add(0, "@$user reply diyeche")
                    toast("@$user reply diyeche")
                }, 1200)
            }
        })
        root.addView(inputRow)
        setContentView(root)
    }

    private fun liveView(): View {
        val layout = column()
        layout.addView(txt("🔴 LIVE", 26f, true))
        layout.addView(txt("@${username()} live e ache • 128 viewers", 16f))
        layout.addView(txt("Camera preview ekhane asbe. Real live er jonno streaming server / WebRTC lagbe.", 14f))
        val comments = mutableListOf("priya: Hi!", "rahim: Darun live", "sneha: ❤")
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
        layout.addView(btn("👀 Viewer list (128)") { toast("Viewers: priya, rahim, sneha...") })
        layout.addView(btn("🗓️ Schedule live / 🔔 Follower notify") {
            notifications.add(0, "Live schedule follower der janano hoyeche")
            toast("Live schedule hoyeche")
        })
        layout.addView(btn("💾 Save/Share replay") { shareLink(liveRoomUrl(), "Live replay") })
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
            r.addView(btn("🛒 Buy") { toast("Checkout demo: $product") })
            layout.addView(r)
        }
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
            "Your Algorithm topics", "Feed/Reels/Explore/Stories ranking", "Logout"
        )
        AlertDialog.Builder(this).setTitle("All features (${features.size})")
            .setMessage(features.joinToString("\n") { "✓ $it" })
            .setPositiveButton("OK", null).show()
    }
}
