package com.example.videogram

import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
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
        val comments: MutableList<String> = mutableListOf()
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
    private val posts = mutableListOf(
        Post("priya", "Sunset reel #travel #reels", type = "Reel", likes = 128, comments = mutableListOf("sneha: Khub sundor")),
        Post("arjun", "New song cover #music", type = "Post", likes = 86),
        Post("sneha", "Food vlog #food #explore", type = "Reel", likes = 214, comments = mutableListOf("kabir: Recipe dao"))
    )

    private val pickMedia = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            selectedUri = uri
            toast("Media select hoyeche")
            showMain("upload")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (prefs.getString("username", "").isNullOrBlank()) showLogin() else showMain("home")
        startFirebaseSync()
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

    private fun username(): String = prefs.getString("username", "you") ?: "you"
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

    private fun showLogin() {
        val layout = column().apply { gravity = Gravity.CENTER }
        layout.addView(txt("VideoGram", 34f, true))
        layout.addView(txt("Instagram moto video platform", 16f))
        val user = input("Username")
        val pass = input("Password", true)
        layout.addView(user)
        layout.addView(pass)
        layout.addView(btn("Login / Sign up") {
            val name = user.text.toString().trim().ifBlank { "you" }
            prefs.edit().putString("username", name).apply()
            notifications.add(0, "Welcome @$name")
            showMain("home")
        })
        layout.addView(txt("Demo login: username dilei dhukte parbe. Real login er jonno Firebase/Auth server lagbe.", 13f))
        setContentView(scroll(layout))
    }

    private fun showMain(tab: String) {
        currentTab = tab
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        val top = row()
        top.addView(txt("VideoGram", 24f, true), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(btn("＋") { showMain("upload") })
        top.addView(btn("♥") { showMain("notifications") })
        top.addView(btn("✉") { showMain("messages") })
        root.addView(top)

        val content: View = when (tab) {
            "explore" -> exploreView()
            "reels" -> reelsView()
            "upload" -> uploadView()
            "profile" -> profileView()
            "notifications" -> notificationsView()
            "messages" -> messagesView()
            "live" -> liveView()
            "shop" -> shopView()
            else -> homeView()
        }
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val nav = row()
        val tabs = listOf("home" to "⌂ Home", "explore" to "⌕ Explore", "reels" to "▶ Reels", "upload" to "＋ Upload", "profile" to "◉ Profile")
        for ((key, label) in tabs) {
            val b = btn(label) { showMain(key) }
            if (key == tab) b.setTypeface(b.typeface, Typeface.BOLD)
            nav.addView(b, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        root.addView(nav)
        setContentView(root)
    }

    private fun homeView(): View {
        val layout = column()
        val storyRow = row()
        for (story in stories) {
            storyRow.addView(btn("◎\n$story") {
                if (story == "Your story") {
                    selectedType = "Story"
                    pickMedia.launch("image/*")
                } else {
                    AlertDialog.Builder(this).setTitle(story)
                        .setMessage("Story • 24 ghonta thakbe\nClose Friends / Highlights e add kora jabe.")
                        .setPositiveButton("Reply") { _, _ -> openChat(story) }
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
        layout.addView(btn("● Live shuru koro") { showMain("live") })

        for (post in posts) layout.addView(postCard(post))
        return scroll(layout)
    }

    private fun postCard(post: Post): View {
        val card = column()
        card.setBackgroundColor(Color.rgb(245, 245, 245))
        val header = row()
        header.addView(txt("@${post.username} • ${post.type}", 16f, true),
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        if (post.username != username()) {
            header.addView(btn(if (following.contains(post.username)) "Following" else "Follow") {
                if (following.contains(post.username)) following.remove(post.username)
                else {
                    following.add(post.username)
                    notifications.add(0, "Tumi @${post.username} ke follow korecho")
                }
                showMain(currentTab)
            })
        }
        card.addView(header)

        if (post.uri != null && (post.type == "Reel" || post.type == "Post")) {
            val video = VideoView(this)
            video.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(240))
            video.setBackgroundColor(Color.BLACK)
            video.setVideoURI(post.uri)
            video.setMediaController(MediaController(this))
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
            controls.addView(btn("⏹ Stop") {
                if (video.isPlaying) video.pause()
                video.seekTo(0)
            })
            card.addView(controls)
        } else {
            card.addView(txt("▦ ${post.type} media", 22f, true))
        }

        card.addView(txt(post.caption, 16f))
        val actions = row()
        actions.addView(btn(if (post.liked) "♥ ${post.likes}" else "♡ ${post.likes}") {
            post.liked = !post.liked
            post.likes += if (post.liked) 1 else -1
            if (post.liked) notifications.add(0, "Tumi @${post.username} er post e like dile")
            showMain(currentTab)
        })
        actions.addView(btn("💬 ${post.comments.size}") { commentDialog(post) })
        actions.addView(btn("↗ Share") { sharePost(post) })
        actions.addView(btn("↻ ${post.reposts}") {
            post.reposts++
            posts.add(0, post.copy(username = username(), caption = "Repost: ${post.caption}"))
            toast("Repost hoyeche")
            showMain("home")
        })
        actions.addView(btn(if (post.saved) "🔖 Saved" else "🔖 Save") {
            post.saved = !post.saved
            toast(if (post.saved) "Saved collection e geche" else "Save sorano hoyeche")
            showMain(currentTab)
        })
        card.addView(actions)
        for (comment in post.comments.takeLast(2)) card.addView(txt(comment, 14f))
        return card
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
        layout.addView(txt("Explore", 24f, true))
        val search = input("Search user, hashtag, caption...")
        search.setText(searchQuery)
        layout.addView(search)
        layout.addView(btn("Search") {
            searchQuery = search.text.toString().trim()
            showMain("explore")
        })
        val tags = row()
        for (tag in listOf("#reels", "#travel", "#music", "#food")) {
            tags.addView(btn(tag) { searchQuery = tag; showMain("explore") })
        }
        layout.addView(HorizontalScrollView(this).apply { addView(tags) })
        layout.addView(btn("🛍 Shop / Product tags") { showMain("shop") })

        val filtered = posts.filter {
            searchQuery.isBlank() || it.caption.contains(searchQuery, true) ||
                it.username.contains(searchQuery.removePrefix("@"), true)
        }
        if (filtered.isEmpty()) layout.addView(txt("Kichu pawa jayni", 16f))
        for (post in filtered) layout.addView(postCard(post))

        layout.addView(txt("Suggested users", 18f, true))
        for (user in users) {
            val r = row()
            r.addView(txt("@$user", 16f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            r.addView(btn(if (following.contains(user)) "Following" else "Follow") {
                if (following.contains(user)) following.remove(user) else following.add(user)
                showMain("explore")
            })
            r.addView(btn("Message") { openChat(user) })
            layout.addView(r)
        }
        return scroll(layout)
    }

    private fun reelsView(): View {
        val layout = column()
        layout.addView(txt("Reels", 24f, true))
        val reels = posts.filter { it.type == "Reel" }
        if (reels.isEmpty()) layout.addView(txt("Reel nai. Upload koro.", 16f))
        for (post in reels) layout.addView(postCard(post))
        layout.addView(btn("＋ Reel upload") {
            selectedType = "Reel"
            showMain("upload")
        })
        return scroll(layout)
    }

    private fun uploadView(): View {
        val layout = column()
        layout.addView(txt("Create", 24f, true))
        val types = row()
        for (type in listOf("Post", "Reel", "Story", "Live")) {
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
        layout.addView(caption)
        layout.addView(location)
        layout.addView(people)
        val progress = ProgressBar(this).apply { visibility = View.GONE }
        layout.addView(progress)

        layout.addView(btn("Upload / Share") {
            val uri = selectedUri
            if (uri == null) {
                toast("Age media becho")
                return@btn
            }
            progress.visibility = View.VISIBLE
            val fullCaption = listOf(caption.text.toString(), location.text.toString(), people.text.toString())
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
                        FirebaseSync.publishVideo(username(), fullCaption, uploadedUri.toString(), selectedType)
                    } catch (e: Exception) { }
                }
                runOnUiThread {
                    progress.visibility = View.GONE
                    if (ok) {
                        if (selectedType == "Story") {
                            stories.add(1, username())
                            notifications.add(0, "Tomar story post hoyeche")
                            showMain("home")
                        } else {
                            posts.add(0, Post(username(), fullCaption.ifBlank { "New $selectedType" }, uploadedUri, selectedType))
                            notifications.add(0, "Tomar $selectedType upload hoyeche")
                            selectedUri = null
                            showMain(if (selectedType == "Reel") "reels" else "home")
                        }
                        toast("Upload hoyeche")
                    } else toast("Upload fail")
                }
            }
        })
        layout.addView(txt("Filters, music, stickers, collab, scheduling: caption e likhe demo rakha ache. Real server e egulo backend diye hobe.", 13f))
        return scroll(layout)
    }

    private fun profileView(): View {
        val layout = column()
        val myPosts = posts.filter { it.username == username() }
        layout.addView(txt("◉ @${username()}", 26f, true))
        layout.addView(txt(prefs.getString("bio", "Video creator • Bangladesh / India") ?: "", 15f))
        layout.addView(txt("${myPosts.size} Posts    1,248 Followers    ${following.size} Following", 16f, true))

        val highlightRow = row()
        for (h in highlights) highlightRow.addView(btn("◎ $h") { toast("Highlight: $h") })
        layout.addView(HorizontalScrollView(this).apply { addView(highlightRow) })

        layout.addView(btn("Edit profile") {
            val edit = input("Bio lekho")
            edit.setText(prefs.getString("bio", ""))
            AlertDialog.Builder(this).setTitle("Edit profile").setView(edit)
                .setPositiveButton("Save") { _, _ ->
                    prefs.edit().putString("bio", edit.text.toString()).apply()
                    showMain("profile")
                }.setNegativeButton("Cancel", null).show()
        })
        layout.addView(btn("📊 Insights") {
            val likes = myPosts.sumOf { it.likes }
            val comments = myPosts.sumOf { it.comments.size }
            AlertDialog.Builder(this).setTitle("Insights")
                .setMessage("Posts: ${myPosts.size}\nLikes: $likes\nComments: $comments\nViews: ${likes * 12 + 340}")
                .setPositiveButton("OK", null).show()
        })
        layout.addView(btn("All features list") { allFeaturesDialog() })

        val privateSwitch = Switch(this).apply {
            text = "Private account"
            isChecked = prefs.getBoolean("private", false)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean("private", checked).apply()
                toast(if (checked) "Private account on" else "Public account")
            }
        }
        layout.addView(privateSwitch)
        layout.addView(btn("Close Friends") { toast("Close Friends: priya, sneha") })
        layout.addView(btn("Archive") { toast("Archived posts ekhane dekhabe") })
        layout.addView(btn("Broadcast channel e announcement") {
            notifications.add(0, "Broadcast: Notun video asche!")
            toast("Broadcast pathano hoyeche")
        })

        layout.addView(txt("My posts", 20f, true))
        if (myPosts.isEmpty()) layout.addView(txt("Ekhono post nai. Upload koro.", 15f))
        for (post in myPosts) layout.addView(postCard(post))

        layout.addView(txt("Saved", 20f, true))
        for (post in posts.filter { it.saved }) layout.addView(postCard(post))

        layout.addView(btn("Logout") {
            prefs.edit().remove("username").apply()
            showLogin()
        })
        return scroll(layout)
    }

    private fun notificationsView(): View {
        val layout = column()
        layout.addView(txt("Notifications", 24f, true))
        for (n in notifications) layout.addView(txt("♥ $n", 16f))
        layout.addView(btn("Sob clear koro") {
            notifications.clear()
            showMain("notifications")
        })
        return scroll(layout)
    }

    private fun messagesView(): View {
        val layout = column()
        layout.addView(txt("Messages", 24f, true))
        layout.addView(txt("Note: $noteText", 14f))
        for (user in users) {
            val last = chats[user]?.lastOrNull() ?: "Chat shuru koro"
            layout.addView(btn("@$user\n$last") { openChat(user) })
        }
        layout.addView(btn("Broadcast channel") {
            notifications.add(0, "Broadcast channel update")
            toast("Channel khola hoyeche")
        })
        return scroll(layout)
    }

    private fun openChat(user: String) {
        val root = column()
        root.addView(btn("← Back") { showMain("messages") })
        root.addView(txt("@$user", 22f, true))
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
                list.add("You: $text")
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
        layout.addView(txt("● LIVE", 26f, true))
        layout.addView(txt("@${username()} live e ache • 128 viewers", 16f))
        layout.addView(txt("Camera preview ekhane asbe. Real live er jonno streaming server / WebRTC lagbe.", 14f))
        val comments = mutableListOf("priya: Hi!", "rahim: Darun live", "sneha: ❤")
        for (c in comments) layout.addView(txt(c, 15f))
        val edit = input("Live comment...")
        layout.addView(edit)
        layout.addView(btn("Comment pathao") {
            if (edit.text.isNotBlank()) toast("Comment: ${edit.text}")
            showMain("live")
        })
        layout.addView(btn("Live sesh koro") { showMain("home") })
        return scroll(layout)
    }

    private fun shopView(): View {
        val layout = column()
        layout.addView(txt("Shop", 24f, true))
        val products = listOf("Camera Tripod — ₹999", "Ring Light — ₹1,499", "Creator T-shirt — ₹699")
        for (product in products) {
            val r = row()
            r.addView(txt(product, 16f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            r.addView(btn("Buy") { toast("Checkout demo: $product") })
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
            "Shop/Product tags", "Location tag", "People tag", "Collab caption",
            "Scheduling note", "Logout"
        )
        AlertDialog.Builder(this).setTitle("All features (${features.size})")
            .setMessage(features.joinToString("\n") { "✓ $it" })
            .setPositiveButton("OK", null).show()
    }
}
