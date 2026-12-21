import type { ProjectFile } from './gradleAndResources';

export const KOTLIN_CORE_FILES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/myzyra/jovix/data/SupabaseProvider.kt',
    language: 'kotlin',
    group: 'Core & MVVM',
    content: `package com.myzyra.jovix.data

import com.myzyra.jovix.BuildConfig
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.realtime.Realtime
import io.github.jan.supabase.storage.Storage

object SupabaseProvider {
    const val MEDIA_BUCKET = "media"

    val client: SupabaseClient by lazy {
        createSupabaseClient(
            supabaseUrl = BuildConfig.SUPABASE_URL,
            supabaseKey = BuildConfig.SUPABASE_ANON_KEY
        ) {
            install(Auth)
            install(Postgrest)
            install(Storage)
            install(Realtime)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/data/models/JovixModels.kt',
    language: 'kotlin',
    group: 'Core & MVVM',
    content: `package com.myzyra.jovix.data.models

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class Profile(
    val id: String,
    val username: String,
    @SerialName("full_name") val fullName: String? = null,
    val bio: String? = null,
    @SerialName("avatar_url") val avatarUrl: String? = null,
    @SerialName("is_private") val isPrivate: Boolean = false,
    @SerialName("website_url") val websiteUrl: String? = null,
    @SerialName("profile_song_name") val profileSongName: String? = null,
    @SerialName("profile_song_url") val profileSongUrl: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class Post(
    val id: String = "",
    @SerialName("user_id") val userId: String,
    @SerialName("media_url") val mediaUrl: String,
    @SerialName("media_type") val mediaType: String = "image",
    val caption: String? = null,
    @SerialName("filter_name") val filterName: String? = "Normal",
    @SerialName("music_name") val musicName: String? = null,
    @SerialName("music_url") val musicUrl: String? = null,
    val mentions: List<String>? = null,
    val location: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class Reel(
    val id: String = "",
    @SerialName("user_id") val userId: String,
    @SerialName("video_url") val videoUrl: String,
    val caption: String? = null,
    @SerialName("audio_name") val audioName: String? = null,
    @SerialName("filter_name") val filterName: String? = "Normal",
    @SerialName("music_url") val musicUrl: String? = null,
    val mentions: List<String>? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class Story(
    val id: String = "",
    @SerialName("user_id") val userId: String,
    @SerialName("media_url") val mediaUrl: String,
    @SerialName("media_type") val mediaType: String = "image",
    @SerialName("filter_name") val filterName: String? = "Normal",
    @SerialName("music_name") val musicName: String? = null,
    @SerialName("music_url") val musicUrl: String? = null,
    val mentions: List<String>? = null,
    @SerialName("text_overlay") val textOverlay: String? = null,
    @SerialName("sticker_text") val stickerText: String? = null,
    val location: String? = null,
    val caption: String? = null,
    val audience: String? = "public",
    @SerialName("overlays_json") val overlaysJson: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("expires_at") val expiresAt: String
)

@Serializable
data class LikeRow(
    val id: String? = null,
    @SerialName("user_id") val userId: String,
    @SerialName("post_id") val postId: String? = null,
    @SerialName("reel_id") val reelId: String? = null,
    @SerialName("story_id") val storyId: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class CommentRow(
    val id: String? = null,
    @SerialName("user_id") val userId: String,
    @SerialName("post_id") val postId: String? = null,
    @SerialName("reel_id") val reelId: String? = null,
    @SerialName("story_id") val storyId: String? = null,
    val content: String,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class FollowRow(
    @SerialName("follower_id") val followerId: String,
    @SerialName("following_id") val followingId: String,
    val status: String = "accepted",
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class MessageRow(
    val id: String? = null,
    @SerialName("sender_id") val senderId: String,
    @SerialName("receiver_id") val receiverId: String,
    val content: String,
    @SerialName("is_read") val isRead: Boolean = false,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class NotificationRow(
    val id: String? = null,
    @SerialName("user_id") val userId: String,
    @SerialName("actor_id") val actorId: String,
    val type: String,
    @SerialName("post_id") val postId: String? = null,
    @SerialName("reel_id") val reelId: String? = null,
    @SerialName("is_read") val isRead: Boolean = false,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class SavedItemRow(
    val id: String? = null,
    @SerialName("user_id") val userId: String,
    @SerialName("post_id") val postId: String? = null,
    @SerialName("reel_id") val reelId: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class NoteRow(
    val id: String? = null,
    @SerialName("user_id") val userId: String,
    val content: String,
    @SerialName("music_name") val musicName: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("expires_at") val expiresAt: String
)

@Serializable
data class CloseFriendRow(
    @SerialName("user_id") val userId: String,
    @SerialName("friend_id") val friendId: String,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class BlockedUserRow(
    @SerialName("blocker_id") val blockerId: String,
    @SerialName("blocked_id") val blockedId: String,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class HighlightRow(
    val id: String = "",
    @SerialName("user_id") val userId: String,
    val title: String,
    @SerialName("cover_url") val coverUrl: String? = null,
    @SerialName("story_ids") val storyIds: List<String> = emptyList(),
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class RepostRow(
    val id: String = "",
    @SerialName("user_id") val userId: String,
    @SerialName("post_id") val postId: String? = null,
    @SerialName("reel_id") val reelId: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

data class StoryGroup(
    val profile: Profile,
    val stories: List<Story>
)

@Serializable
data class StoryReshareCard(
    val kind: String, // "post" or "reel"
    val id: String,
    val mediaUrl: String,
    val mediaType: String, // "image" or "video"
    val creatorUsername: String,
    val creatorAvatarUrl: String? = null,
    val caption: String? = null
)
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/theme/JovixTheme.kt',
    language: 'kotlin',
    group: 'Core & MVVM',
    content: `package com.myzyra.jovix.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix

val JovixBg = Color(0xFF050507)
val JovixSurface = Color(0xFF0F0F13)
val JovixElevated = Color(0xFF18181F)
val JovixBorder = Color(0xFF24242E)
val JovixText = Color(0xFFF5F5F7)
val JovixMuted = Color(0xFF9494A3)

val JovixOrange = Color(0xFFFF6B2B)
val JovixPink = Color(0xFFEC4899)
val JovixPurple = Color(0xFF8B5CF6)

val JovixGradientBrush: Brush = Brush.linearGradient(
    colors = listOf(JovixOrange, JovixPink, JovixPurple)
)

private val JovixDarkColors = darkColorScheme(
    primary = JovixPink,
    secondary = JovixOrange,
    tertiary = JovixPurple,
    background = JovixBg,
    surface = JovixSurface,
    surfaceVariant = JovixElevated,
    onPrimary = Color.White,
    onBackground = JovixText,
    onSurface = JovixText,
    onSurfaceVariant = JovixMuted,
    outline = JovixBorder
)

val FilterNames = listOf("Normal", "Warm", "Cool", "Vintage", "Neon", "Toxic Glitch", "B&W")

fun colorFilterForPreset(name: String?): ColorFilter? = when (name) {
    "Warm" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                1.18f, 0f, 0f, 0f, 16f,
                0f, 1.04f, 0f, 0f, 6f,
                0f, 0f, 0.86f, 0f, -8f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    "Cool" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                0.88f, 0f, 0f, 0f, -8f,
                0f, 1.03f, 0f, 0f, 4f,
                0f, 0f, 1.2f, 0f, 16f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    "B&W" -> ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0f) })
    "Vintage" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                0.393f, 0.769f, 0.189f, 0f, 0f,
                0.349f, 0.686f, 0.168f, 0f, 0f,
                0.272f, 0.534f, 0.131f, 0f, 0f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    "Neon" -> ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.65f) })
    "Toxic Glitch" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                0.85f, 0.55f, 0f, 0f, -15f,
                0.1f, 1.45f, 0.25f, 0f, 12f,
                0.65f, 0f, 1.25f, 0f, 18f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    else -> null
}

fun colorFilterForEffect(effect: String?): ColorFilter? = when (effect) {
    "Super HD" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                1.18f, 0f, 0f, 0f, 6f,
                0f, 1.18f, 0f, 0f, 6f,
                0f, 0f, 1.18f, 0f, 6f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    "Hyperscape Aura" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                1.25f, 0f, 0.28f, 0f, 8f,
                0f, 1.05f, 0.18f, 0f, 4f,
                0.25f, 0f, 1.32f, 0f, 16f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    "Flame Edge" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                1.42f, 0.18f, 0f, 0f, 18f,
                0.08f, 0.96f, 0f, 0f, -4f,
                0f, 0f, 0.72f, 0f, -18f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    "Sketch" -> ColorFilter.colorMatrix(
        ColorMatrix(
            floatArrayOf(
                0.7f, 0.7f, 0.7f, 0f, -80f,
                0.7f, 0.7f, 0.7f, 0f, -80f,
                0.7f, 0.7f, 0.7f, 0f, -80f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    )
    else -> null
}

@Composable
fun JovixTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = JovixDarkColors,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/data/JovixRepository.kt',
    language: 'kotlin',
    group: 'Core & MVVM',
    content: `package com.myzyra.jovix.data

import com.myzyra.jovix.data.models.*
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.builtin.Email
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.query.Order
import io.github.jan.supabase.storage.storage
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID

class JovixRepository {
    private val client = SupabaseProvider.client

    fun currentUserId(): String? = client.auth.currentUserOrNull()?.id

    suspend fun signUp(fullName: String, username: String, email: String, password: String) {
        client.auth.signUpWith(Email) {
            this.email = email.trim()
            this.password = password
            data = buildJsonObject {
                put("username", username.trim().lowercase())
                put("full_name", fullName.trim())
            }
        }
    }

    suspend fun signIn(email: String, password: String) {
        client.auth.signInWith(Email) {
            this.email = email.trim()
            this.password = password
        }
    }

    suspend fun signOut() {
        client.auth.signOut()
    }

    suspend fun uploadToMedia(bytes: ByteArray, folder: String, extension: String): String {
        val uid = currentUserId() ?: error("Not signed in")
        val path = "$folder/$uid/\${UUID.randomUUID()}.$extension"
        val bucket = client.storage.from(SupabaseProvider.MEDIA_BUCKET)
        bucket.upload(path, bytes) { upsert = false }
        return bucket.publicUrl(path)
    }

    suspend fun fetchProfiles(): List<Profile> =
        client.from("profiles").select().decodeList()

    /**
     * Ensures the signed-in user has a row in profiles.
     * If missing, upserts a default row using auth.uid(), email prefix as username,
     * and metadata full_name. Retries with a short uid suffix on username conflicts.
     */
    suspend fun ensureOwnProfile(): Profile? {
        val user = client.auth.currentUserOrNull() ?: return null
        val existing = client.from("profiles").select {
            filter { eq("id", user.id) }
        }.decodeList<Profile>().firstOrNull()
        if (existing != null) return existing

        val emailPrefix = user.email?.substringBefore("@")?.takeIf { it.isNotBlank() } ?: "user"
        val metaUsername = user.userMetadata?.get("username")?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
        val metaFullName = user.userMetadata?.get("full_name")?.jsonPrimitive?.contentOrNull?.trim().orEmpty()
        val rawUsername = (metaUsername.ifBlank { emailPrefix })
            .lowercase()
            .replace(Regex("[^a-z0-9._]"), "")
        val baseUsername = if (rawUsername.length >= 3) rawUsername.take(24) else "\${rawUsername.ifBlank { "user" }}\${user.id.take(4)}"
        val fullName = metaFullName.ifBlank { emailPrefix }

        val firstAttempt = runCatching {
            val row = Profile(
                id = user.id,
                username = baseUsername,
                fullName = fullName,
                isPrivate = false
            )
            client.from("profiles").upsert(row) {
                onConflict = "id"
                select()
            }.decodeSingle<Profile>()
        }

        return firstAttempt.getOrElse {
            val fallbackRow = Profile(
                id = user.id,
                username = "\${baseUsername.take(22)}_\${user.id.take(6)}",
                fullName = fullName,
                isPrivate = false
            )
            client.from("profiles").upsert(fallbackRow) {
                onConflict = "id"
                select()
            }.decodeSingle<Profile>()
        }
    }

    suspend fun searchProfiles(query: String): List<Profile> =
        client.from("profiles").select {
            filter {
                or {
                    ilike("username", "%$query%")
                    ilike("full_name", "%$query%")
                }
            }
        }.decodeList()

    suspend fun updateProfile(userId: String, fullName: String, username: String, bio: String, isPrivate: Boolean, avatarUrl: String?) {
        client.from("profiles").update(
            buildJsonObject {
                put("full_name", fullName)
                put("username", username)
                put("bio", bio)
                put("is_private", isPrivate)
                if (avatarUrl != null) put("avatar_url", avatarUrl)
            }
        ) {
            filter { eq("id", userId) }
        }
    }

    suspend fun fetchPosts(): List<Post> =
        client.from("posts").select {
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun createPost(post: Post) {
        client.from("posts").insert(post)
    }

    suspend fun fetchReels(): List<Reel> =
        client.from("reels").select {
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun createReel(reel: Reel) {
        client.from("reels").insert(reel)
    }

    suspend fun fetchActiveStories(): List<Story> =
        client.from("stories").select {
            filter { gt("expires_at", Instant.now().toString()) }
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun fetchArchivedStories(userId: String): List<Story> =
        client.from("stories").select {
            filter {
                eq("user_id", userId)
                lt("expires_at", Instant.now().toString())
            }
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun createStory(story: Story) {
        val attempt = runCatching { client.from("stories").insert(story) }
        if (attempt.isFailure && story.overlaysJson != null) {
            val msg = attempt.exceptionOrNull()?.message.orEmpty()
            if (msg.contains("overlays_json", ignoreCase = true)) {
                client.from("stories").insert(story.copy(overlaysJson = null))
                return
            }
        }
        attempt.getOrThrow()
    }

    suspend fun fetchLikes(): List<LikeRow> =
        client.from("likes").select().decodeList()

    suspend fun addLike(row: LikeRow) {
        client.from("likes").insert(row)
    }

    suspend fun removePostLike(userId: String, postId: String) {
        client.from("likes").delete {
            filter {
                eq("user_id", userId)
                eq("post_id", postId)
            }
        }
    }

    suspend fun removeReelLike(userId: String, reelId: String) {
        client.from("likes").delete {
            filter {
                eq("user_id", userId)
                eq("reel_id", reelId)
            }
        }
    }

    suspend fun removeStoryLike(userId: String, storyId: String) {
        client.from("likes").delete {
            filter {
                eq("user_id", userId)
                eq("story_id", storyId)
            }
        }
    }

    suspend fun fetchCommentsFor(column: String, targetId: String): List<CommentRow> =
        client.from("comments").select {
            filter { eq(column, targetId) }
            order("created_at", Order.ASCENDING)
        }.decodeList()

    suspend fun addComment(comment: CommentRow) {
        client.from("comments").insert(comment)
    }

    suspend fun fetchSaved(userId: String): List<SavedItemRow> =
        client.from("saved_items").select {
            filter { eq("user_id", userId) }
        }.decodeList()

    suspend fun saveItem(item: SavedItemRow) {
        client.from("saved_items").insert(item)
    }

    suspend fun unsavePost(userId: String, postId: String) {
        client.from("saved_items").delete {
            filter {
                eq("user_id", userId)
                eq("post_id", postId)
            }
        }
    }

    suspend fun unsaveReel(userId: String, reelId: String) {
        client.from("saved_items").delete {
            filter {
                eq("user_id", userId)
                eq("reel_id", reelId)
            }
        }
    }

    suspend fun fetchFollows(): List<FollowRow> =
        client.from("follows").select().decodeList()

    suspend fun followUser(followerId: String, followingId: String, isPrivate: Boolean) {
        val status = if (isPrivate) "pending" else "accepted"
        client.from("follows").insert(FollowRow(followerId, followingId, status))
        client.from("notifications").insert(
            NotificationRow(
                userId = followingId,
                actorId = followerId,
                type = if (isPrivate) "follow_request" else "follow"
            )
        )
    }

    suspend fun unfollowUser(followerId: String, followingId: String) {
        client.from("follows").delete {
            filter {
                eq("follower_id", followerId)
                eq("following_id", followingId)
            }
        }
    }

    suspend fun acceptFollowRequest(actorId: String, targetUserId: String, notifId: String) {
        client.from("follows").update(buildJsonObject { put("status", "accepted") }) {
            filter {
                eq("follower_id", actorId)
                eq("following_id", targetUserId)
            }
        }
        client.from("notifications").update(buildJsonObject { put("type", "follow") }) {
            filter { eq("id", notifId) }
        }
    }

    suspend fun declineFollowRequest(actorId: String, targetUserId: String, notifId: String) {
        unfollowUser(actorId, targetUserId)
        client.from("notifications").delete {
            filter { eq("id", notifId) }
        }
    }

    suspend fun fetchMessages(userId: String): List<MessageRow> =
        client.from("messages").select {
            filter {
                or {
                    eq("sender_id", userId)
                    eq("receiver_id", userId)
                }
            }
            order("created_at", Order.ASCENDING)
        }.decodeList()

    suspend fun sendMessage(senderId: String, receiverId: String, content: String) {
        client.from("messages").insert(
            MessageRow(senderId = senderId, receiverId = receiverId, content = content)
        )
    }

    suspend fun fetchNotifications(userId: String): List<NotificationRow> =
        client.from("notifications").select {
            filter { eq("user_id", userId) }
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun fetchActiveNotes(): List<NoteRow> =
        client.from("notes").select {
            filter { gt("expires_at", Instant.now().toString()) }
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun upsertNote(userId: String, content: String, musicName: String?) {
        client.from("notes").delete { filter { eq("user_id", userId) } }
        val expiresAt = Instant.now().plus(24, ChronoUnit.HOURS).toString()
        client.from("notes").insert(
            NoteRow(userId = userId, content = content, musicName = musicName, expiresAt = expiresAt)
        )
    }

    suspend fun fetchCloseFriends(userId: String): List<CloseFriendRow> =
        client.from("close_friends").select {
            filter { eq("user_id", userId) }
        }.decodeList()

    suspend fun addCloseFriend(userId: String, friendId: String) {
        client.from("close_friends").insert(CloseFriendRow(userId = userId, friendId = friendId))
    }

    suspend fun removeCloseFriend(userId: String, friendId: String) {
        client.from("close_friends").delete {
            filter {
                eq("user_id", userId)
                eq("friend_id", friendId)
            }
        }
    }

    suspend fun fetchHighlights(userId: String): List<HighlightRow> =
        client.from("highlights").select {
            filter { eq("user_id", userId) }
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun createHighlight(userId: String, title: String, coverUrl: String?, storyIds: List<String>) {
        client.from("highlights").insert(
            HighlightRow(userId = userId, title = title, coverUrl = coverUrl, storyIds = storyIds)
        )
    }

    suspend fun fetchReposts(userId: String): List<RepostRow> =
        client.from("reposts").select {
            filter { eq("user_id", userId) }
            order("created_at", Order.DESCENDING)
        }.decodeList()

    suspend fun updateProfileSong(userId: String, songName: String, songUrl: String?) {
        client.from("profiles").update(
            buildJsonObject {
                put("profile_song_name", songName)
                if (songUrl != null) put("profile_song_url", songUrl)
            }
        ) {
            filter { eq("id", userId) }
        }
    }

    suspend fun fetchBlockedUsers(userId: String): List<BlockedUserRow> =
        client.from("blocked_users").select {
            filter {
                or {
                    eq("blocker_id", userId)
                    eq("blocked_id", userId)
                }
            }
        }.decodeList()

    suspend fun blockUser(blockerId: String, blockedId: String) {
        runCatching {
            client.from("blocked_users").insert(
                BlockedUserRow(blockerId = blockerId, blockedId = blockedId)
            )
        }
        // Remove any follows and close_friends rows in both directions
        runCatching {
            client.from("follows").delete {
                filter { eq("follower_id", blockerId); eq("following_id", blockedId) }
            }
        }
        runCatching {
            client.from("follows").delete {
                filter { eq("follower_id", blockedId); eq("following_id", blockerId) }
            }
        }
        runCatching {
            client.from("close_friends").delete {
                filter { eq("user_id", blockerId); eq("friend_id", blockedId) }
            }
        }
        runCatching {
            client.from("close_friends").delete {
                filter { eq("user_id", blockedId); eq("friend_id", blockerId) }
            }
        }
    }

    suspend fun unblockUser(blockerId: String, blockedId: String) {
        client.from("blocked_users").delete {
            filter {
                eq("blocker_id", blockerId)
                eq("blocked_id", blockedId)
            }
        }
    }

    private fun extractStoragePath(publicUrl: String?): String? {
        if (publicUrl.isNullOrBlank()) return null
        val marker = "/storage/v1/object/public/media/"
        val idx = publicUrl.indexOf(marker)
        if (idx == -1) return null
        return publicUrl.substring(idx + marker.length).substringBefore("?").takeIf { it.isNotBlank() }
    }

    private suspend fun deleteStorageObject(publicUrl: String?) {
        val path = extractStoragePath(publicUrl) ?: return
        runCatching {
            client.storage.from("media").delete(path)
        }
    }

    suspend fun deletePost(postId: String, userId: String, mediaUrl: String?) {
        client.from("posts").delete {
            filter {
                eq("id", postId)
                eq("user_id", userId)
            }
        }
        deleteStorageObject(mediaUrl)
    }

    suspend fun deleteReel(reelId: String, userId: String, videoUrl: String?) {
        client.from("reels").delete {
            filter {
                eq("id", reelId)
                eq("user_id", userId)
            }
        }
        deleteStorageObject(videoUrl)
    }

    suspend fun deleteStory(storyId: String, userId: String, mediaUrl: String?, skipStorageDelete: Boolean = false) {
        client.from("stories").delete {
            filter {
                eq("id", storyId)
                eq("user_id", userId)
            }
        }
        if (!skipStorageDelete) {
            deleteStorageObject(mediaUrl)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/MainViewModel.kt',
    language: 'kotlin',
    group: 'Core & MVVM',
    content: `package com.myzyra.jovix.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.myzyra.jovix.data.JovixRepository
import com.myzyra.jovix.data.models.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class JovixUiState(
    val isAuthenticated: Boolean = false,
    val currentUserId: String? = null,
    val profiles: List<Profile> = emptyList(),
    val posts: List<Post> = emptyList(),
    val reels: List<Reel> = emptyList(),
    val stories: List<Story> = emptyList(),
    val archivedStories: List<Story> = emptyList(),
    val likes: List<LikeRow> = emptyList(),
    val saved: List<SavedItemRow> = emptyList(),
    val follows: List<FollowRow> = emptyList(),
    val messages: List<MessageRow> = emptyList(),
    val notifications: List<NotificationRow> = emptyList(),
    val notes: List<NoteRow> = emptyList(),
    val closeFriends: List<CloseFriendRow> = emptyList(),
    val blockedUsers: List<BlockedUserRow> = emptyList(),
    val highlights: List<HighlightRow> = emptyList(),
    val reposts: List<RepostRow> = emptyList(),
    val isLoading: Boolean = false,
    val errorMessage: String? = null
) {
    val blockedByMeIds: Set<String>
        get() = blockedUsers.filter { it.blockerId == currentUserId }.map { it.blockedId }.toSet()

    val blockedMeIds: Set<String>
        get() = blockedUsers.filter { it.blockedId == currentUserId }.map { it.blockerId }.toSet()

    val hiddenUserIds: Set<String>
        get() = blockedByMeIds + blockedMeIds
}

class MainViewModel(
    private val repo: JovixRepository = JovixRepository()
) : ViewModel() {

    private val _state = MutableStateFlow(JovixUiState())
    val state: StateFlow<JovixUiState> = _state.asStateFlow()

    init {
        val uid = repo.currentUserId()
        if (uid != null) {
            _state.update { it.copy(isAuthenticated = true, currentUserId = uid) }
            refreshAll()
        }
    }

    fun signIn(email: String, password: String) = viewModelScope.launch {
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        runCatching { repo.signIn(email, password) }
            .onSuccess {
                _state.update {
                    it.copy(
                        isAuthenticated = true,
                        currentUserId = repo.currentUserId(),
                        isLoading = false
                    )
                }
                refreshAll()
            }
            .onFailure { e ->
                _state.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
    }

    fun signUp(fullName: String, username: String, email: String, password: String) = viewModelScope.launch {
        _state.update { it.copy(isLoading = true, errorMessage = null) }
        runCatching { repo.signUp(fullName, username, email, password) }
            .onSuccess {
                val uid = repo.currentUserId()
                _state.update {
                    it.copy(
                        isAuthenticated = uid != null,
                        currentUserId = uid,
                        isLoading = false,
                        errorMessage = if (uid == null) "Check your email to confirm your account." else null
                    )
                }
                if (uid != null) refreshAll()
            }
            .onFailure { e ->
                _state.update { it.copy(isLoading = false, errorMessage = e.message) }
            }
    }

    fun signOut() = viewModelScope.launch {
        runCatching { repo.signOut() }
        _state.value = JovixUiState()
    }

    fun ensureOwnProfile() = viewModelScope.launch {
        runCatching { repo.ensureOwnProfile() }
            .onSuccess { ensured ->
                if (ensured != null) {
                    _state.update { current ->
                        val updated = current.profiles.filterNot { it.id == ensured.id } + ensured
                        current.copy(profiles = updated)
                    }
                }
            }
    }

    fun refreshAll() = viewModelScope.launch {
        val uid = repo.currentUserId() ?: return@launch
        _state.update { it.copy(isLoading = true) }
        runCatching {
            runCatching { repo.ensureOwnProfile() }
            val profiles = repo.fetchProfiles()
            val posts = repo.fetchPosts()
            val reels = repo.fetchReels()
            val stories = repo.fetchActiveStories()
            val archivedStories = runCatching { repo.fetchArchivedStories(uid) }.getOrDefault(emptyList())
            val likes = repo.fetchLikes()
            val saved = repo.fetchSaved(uid)
            val follows = repo.fetchFollows()
            val messages = repo.fetchMessages(uid)
            val notifications = repo.fetchNotifications(uid)
            val notes = repo.fetchActiveNotes()
            val closeFriends = runCatching { repo.fetchCloseFriends(uid) }.getOrDefault(emptyList())
            val blockedUsers = runCatching { repo.fetchBlockedUsers(uid) }.getOrDefault(emptyList())
            val highlights = runCatching { repo.fetchHighlights(uid) }.getOrDefault(emptyList())
            val reposts = runCatching { repo.fetchReposts(uid) }.getOrDefault(emptyList())
            _state.update {
                it.copy(
                    profiles = profiles,
                    posts = posts,
                    reels = reels,
                    stories = stories,
                    archivedStories = archivedStories,
                    likes = likes,
                    saved = saved,
                    follows = follows,
                    messages = messages,
                    notifications = notifications,
                    notes = notes,
                    closeFriends = closeFriends,
                    blockedUsers = blockedUsers,
                    highlights = highlights,
                    reposts = reposts,
                    isLoading = false
                )
            }
        }.onFailure { e ->
            _state.update { it.copy(isLoading = false, errorMessage = e.message) }
        }
    }

    fun blockUser(targetUserId: String) = viewModelScope.launch {
        val uid = repo.currentUserId() ?: return@launch
        if (targetUserId == uid) return@launch
        runCatching { repo.blockUser(uid, targetUserId) }
            .onSuccess { refreshAll() }
            .onFailure { e -> _state.update { it.copy(errorMessage = e.message) } }
    }

    fun unblockUser(targetUserId: String) = viewModelScope.launch {
        val uid = repo.currentUserId() ?: return@launch
        runCatching { repo.unblockUser(uid, targetUserId) }
            .onSuccess { refreshAll() }
            .onFailure { e -> _state.update { it.copy(errorMessage = e.message) } }
    }

    fun deletePost(post: Post) = viewModelScope.launch {
        val uid = repo.currentUserId() ?: return@launch
        if (post.userId != uid) return@launch
        runCatching { repo.deletePost(post.id, uid, post.mediaUrl) }
            .onSuccess {
                _state.update { it.copy(posts = it.posts.filterNot { p -> p.id == post.id }) }
            }
            .onFailure { e -> _state.update { it.copy(errorMessage = e.message) } }
    }

    fun deleteReel(reel: Reel) = viewModelScope.launch {
        val uid = repo.currentUserId() ?: return@launch
        if (reel.userId != uid) return@launch
        runCatching { repo.deleteReel(reel.id, uid, reel.videoUrl) }
            .onSuccess {
                _state.update { it.copy(reels = it.reels.filterNot { r -> r.id == reel.id }) }
            }
            .onFailure { e -> _state.update { it.copy(errorMessage = e.message) } }
    }

    fun deleteStory(story: Story, isReshare: Boolean) = viewModelScope.launch {
        val uid = repo.currentUserId() ?: return@launch
        if (story.userId != uid) return@launch
        runCatching { repo.deleteStory(story.id, uid, story.mediaUrl, skipStorageDelete = isReshare) }
            .onSuccess {
                _state.update { it.copy(stories = it.stories.filterNot { s -> s.id == story.id }) }
            }
            .onFailure { e -> _state.update { it.copy(errorMessage = e.message) } }
    }

    fun profileFor(userId: String): Profile? = _state.value.profiles.find { it.id == userId }

    fun repository(): JovixRepository = repo
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/data/ItunesMusicRepository.kt',
    language: 'kotlin',
    group: 'Core & MVVM',
    content: `package com.myzyra.jovix.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class ItunesSong(
    val id: String,
    val title: String,
    val artist: String,
    val artworkUrl: String?,
    val previewUrl: String,
    val durationSec: Int = 30
)

object ItunesMusicRepository {
    private const val DEFAULT_URL =
        "https://itunes.apple.com/search?term=arijit+singh+bollywood&media=music&entity=song&limit=25"

    suspend fun searchSongs(query: String, limit: Int = 25): List<ItunesSong> =
        withContext(Dispatchers.IO) {
            val trimmed = query.trim()
            val urlStr = if (trimmed.isEmpty()) {
                DEFAULT_URL
            } else {
                val encoded = URLEncoder.encode(trimmed, "UTF-8")
                "https://itunes.apple.com/search?term=\$encoded&media=music&entity=song&limit=\$limit"
            }

            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 8000
            }
            try {
                if (conn.responseCode !in 200..299) return@withContext emptyList()
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val results = JSONObject(body).optJSONArray("results") ?: return@withContext emptyList()
                val seen = mutableSetOf<String>()
                val out = mutableListOf<ItunesSong>()
                for (i in 0 until results.length()) {
                    val row = results.optJSONObject(i) ?: continue
                    val title = row.optString("trackName").trim()
                    val artist = row.optString("artistName").trim().ifBlank { "Unknown artist" }
                    val previewUrl = row.optString("previewUrl").trim()
                    if (title.isBlank() || (!previewUrl.startsWith("https://") && !previewUrl.startsWith("http://"))) {
                        continue
                    }
                    val key = "\${title.lowercase()} - \${artist.lowercase()}"
                    if (!seen.add(key)) continue
                    val rawArt = row.optString("artworkUrl100").trim().takeIf { it.isNotBlank() }
                    val artworkUrl = rawArt?.replace("100x100bb", "300x300bb")
                    out.add(
                        ItunesSong(
                            id = row.optString("trackId", key),
                            title = title,
                            artist = artist,
                            artworkUrl = artworkUrl,
                            previewUrl = previewUrl,
                            durationSec = 30
                        )
                    )
                }
                out
            } catch (_: Exception) {
                emptyList()
            } finally {
                conn.disconnect()
            }
        }
}
`,
  },
];
