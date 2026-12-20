package com.example.videogram

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class VideoAdapter(
    private val items: MutableList<VideoItem>,
    private val onPlay: (VideoItem) -> Unit
) : RecyclerView.Adapter<VideoAdapter.ViewHolder>() {

    class ViewHolder(view: View) : RecyclerView.ViewHolder(view) {
        val username: TextView = view.findViewById(R.id.usernameText)
        val caption: TextView = view.findViewById(R.id.captionText)
        val status: TextView = view.findViewById(R.id.statusText)
        val like: Button = view.findViewById(R.id.likeButton)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
        val view = LayoutInflater.from(parent.context)
            .inflate(R.layout.item_video, parent, false)
        return ViewHolder(view)
    }

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(holder: ViewHolder, position: Int) {
        val item = items[position]
        holder.username.text = item.username
        holder.caption.text = item.caption.ifBlank { "No caption" }
        holder.status.text = item.status
        holder.like.text = if (item.liked) "♥ ${item.likeCount}" else "♡ Like ${item.likeCount}"
        holder.itemView.setOnClickListener { onPlay(item) }
        holder.like.setOnClickListener {
            item.liked = !item.liked
            item.likeCount += if (item.liked) 1 else -1
            notifyItemChanged(holder.bindingAdapterPosition)
        }
    }
}
