import type { ProjectFile } from './gradleAndResources';

export const KOTLIN_SCREEN_FILES: ProjectFile[] = [
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/AuthScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.myzyra.jovix.ui.theme.*

@Composable
fun AuthScreen(
    isLoading: Boolean,
    errorMessage: String?,
    onSignIn: (String, String) -> Unit,
    onSignUp: (String, String, String, String) -> Unit
) {
    var isSignUp by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JovixBg)
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "Jovix",
            style = TextStyle(
                brush = JovixGradientBrush,
                fontSize = 42.sp,
                fontWeight = FontWeight.ExtraBold
            )
        )
        Spacer(Modifier.height(24.dp))

        if (isSignUp) {
            OutlinedTextField(
                value = fullName,
                onValueChange = { fullName = it },
                label = { Text("Full Name") },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = username,
                onValueChange = { username = it },
                label = { Text("Username") },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            )
            Spacer(Modifier.height(10.dp))
        }

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp)
        )
        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp)
        )

        errorMessage?.let {
            Spacer(Modifier.height(10.dp))
            Text(text = it, color = MaterialTheme.colorScheme.error, fontSize = 12.sp)
        }

        Spacer(Modifier.height(18.dp))
        Button(
            onClick = {
                if (isSignUp) onSignUp(fullName, username, email, password)
                else onSignIn(email, password)
            },
            enabled = !isLoading,
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .background(JovixGradientBrush, RoundedCornerShape(14.dp)),
            colors = ButtonDefaults.buttonColors(containerColor = androidx.compose.ui.graphics.Color.Transparent),
            shape = RoundedCornerShape(14.dp)
        ) {
            if (isLoading) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
            else Text(if (isSignUp) "Create Account" else "Sign In", fontWeight = FontWeight.Bold)
        }

        Spacer(Modifier.height(12.dp))
        TextButton(onClick = { isSignUp = !isSignUp }) {
            Text(
                text = if (isSignUp) "Already have an account? Sign In" else "New to Jovix? Sign Up",
                color = JovixMuted
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/CameraCaptureScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FlashOff
import androidx.compose.material.icons.filled.FlashOn
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.myzyra.jovix.ui.theme.JovixBg
import com.myzyra.jovix.ui.theme.JovixPink
import kotlinx.coroutines.delay
import java.io.File

@Composable
fun CameraCaptureScreen(
    videoOnly: Boolean = false,
    onClose: () -> Unit,
    onCaptured: (Uri, Boolean) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    var hasPermissions by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED &&
                ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { result ->
        hasPermissions = (result[Manifest.permission.CAMERA] == true)
    }

    LaunchedEffect(Unit) {
        if (!hasPermissions) {
            permissionLauncher.launch(
                arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
            )
        }
    }

    var lensFacing by remember { mutableIntStateOf(CameraSelector.LENS_FACING_BACK) }
    var flashOn by remember { mutableStateOf(false) }
    var captureMode by remember { mutableStateOf(if (videoOnly) "Video" else "Photo") }
    var isRecording by remember { mutableStateOf(false) }
    var recordSec by remember { mutableIntStateOf(0) }
    var cameraRef by remember { mutableStateOf<Camera?>(null) }
    var activeRecording by remember { mutableStateOf<Recording?>(null) }

    val previewView = remember { PreviewView(context) }
    val imageCapture = remember {
        ImageCapture.Builder()
            .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
            .build()
    }
    val videoCapture = remember {
        val recorder = Recorder.Builder()
            .setQualitySelector(QualitySelector.from(Quality.HD))
            .build()
        VideoCapture.withOutput(recorder)
    }

    LaunchedEffect(hasPermissions, lensFacing) {
        if (!hasPermissions) return@LaunchedEffect
        val providerFuture = ProcessCameraProvider.getInstance(context)
        providerFuture.addListener({
            val cameraProvider = providerFuture.get()
            val preview = Preview.Builder().build().also {
                it.setSurfaceProvider(previewView.surfaceProvider)
            }
            val selector = CameraSelector.Builder().requireLensFacing(lensFacing).build()
            runCatching {
                cameraProvider.unbindAll()
                cameraRef = cameraProvider.bindToLifecycle(
                    lifecycleOwner,
                    selector,
                    preview,
                    imageCapture,
                    videoCapture
                )
            }
        }, ContextCompat.getMainExecutor(context))
    }

    LaunchedEffect(flashOn, cameraRef) {
        imageCapture.flashMode = if (flashOn) ImageCapture.FLASH_MODE_ON else ImageCapture.FLASH_MODE_OFF
        cameraRef?.cameraControl?.enableTorch(flashOn)
    }

    LaunchedEffect(isRecording) {
        if (isRecording) {
            recordSec = 0
            while (isRecording) {
                delay(1000L)
                recordSec++
            }
        }
    }

    if (!hasPermissions) {
        Box(
            modifier = Modifier.fillMaxSize().background(JovixBg),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(24.dp)) {
                Text("Camera permission required", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(onClick = onClose) { Text("Cancel", color = Color.White) }
                    Button(onClick = {
                        permissionLauncher.launch(arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO))
                    }) { Text("Allow Camera") }
                }
            }
        }
        return
    }

    fun takePhoto() {
        val outFile = File(context.cacheDir, "jovix_cam_\${System.currentTimeMillis()}.jpg")
        val options = ImageCapture.OutputFileOptions.Builder(outFile).build()
        imageCapture.takePicture(
            options,
            ContextCompat.getMainExecutor(context),
            object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
                    onCaptured(Uri.fromFile(outFile), false)
                }
                override fun onError(exception: ImageCaptureException) {
                    // Handled gracefully by keeping camera open
                }
            }
        )
    }

    fun toggleVideoRecording() {
        if (isRecording) {
            activeRecording?.stop()
            activeRecording = null
            isRecording = false
            return
        }
        val outFile = File(context.cacheDir, "jovix_vid_\${System.currentTimeMillis()}.mp4")
        val options = FileOutputOptions.Builder(outFile).build()
        val hasAudio = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        var pending = videoCapture.output.prepareRecording(context, options)
        if (hasAudio) {
            pending = pending.withAudioEnabled()
        }
        isRecording = true
        activeRecording = pending.start(ContextCompat.getMainExecutor(context)) { event ->
            if (event is VideoRecordEvent.Finalize) {
                isRecording = false
                if (!event.hasError()) {
                    onCaptured(Uri.fromFile(outFile), true)
                }
            }
        }
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())

        // Top controls
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 22.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(
                onClick = {
                    activeRecording?.stop()
                    onClose()
                },
                modifier = Modifier.background(Color.Black.copy(alpha = 0.45f), CircleShape)
            ) {
                Icon(Icons.Default.Close, contentDescription = "Close camera", tint = Color.White)
            }

            if (isRecording) {
                Surface(color = Color.Red.copy(alpha = 0.85f), shape = RoundedCornerShape(20.dp)) {
                    Text(
                        text = "REC \${recordSec / 60}:\${(recordSec % 60).toString().padStart(2, '0')}",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                IconButton(
                    onClick = { flashOn = !flashOn },
                    modifier = Modifier.background(Color.Black.copy(alpha = 0.45f), CircleShape)
                ) {
                    Icon(
                        if (flashOn) Icons.Default.FlashOn else Icons.Default.FlashOff,
                        contentDescription = "Flash",
                        tint = if (flashOn) Color(0xFFFACC15) else Color.White
                    )
                }
                IconButton(
                    onClick = {
                        lensFacing = if (lensFacing == CameraSelector.LENS_FACING_BACK)
                            CameraSelector.LENS_FACING_FRONT else CameraSelector.LENS_FACING_BACK
                    },
                    modifier = Modifier.background(Color.Black.copy(alpha = 0.45f), CircleShape)
                ) {
                    Icon(Icons.Default.Cameraswitch, contentDescription = "Flip camera", tint = Color.White)
                }
            }
        }

        // Bottom mode switcher + shutter button
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(bottom = 36.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (!videoOnly) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    listOf("Photo", "Video").forEach { m ->
                        Text(
                            text = m,
                            color = if (captureMode == m) JovixPink else Color.White.copy(alpha = 0.7f),
                            fontWeight = if (captureMode == m) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 14.sp,
                            modifier = Modifier
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color.Black.copy(alpha = if (captureMode == m) 0.55f else 0.2f))
                                .clickable(enabled = !isRecording) { captureMode = m }
                                .padding(horizontal = 14.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            Box(
                modifier = Modifier
                    .size(78.dp)
                    .border(4.dp, Color.White, CircleShape)
                    .padding(6.dp)
                    .clip(if (isRecording) RoundedCornerShape(12.dp) else CircleShape)
                    .background(if (captureMode == "Video" || isRecording) Color.Red else Color.White)
                    .clickable {
                        if (captureMode == "Video" || videoOnly) toggleVideoRecording()
                        else takePhoto()
                    }
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/HomeScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.myzyra.jovix.data.models.Post
import com.myzyra.jovix.data.models.Reel
import com.myzyra.jovix.data.models.StoryGroup
import com.myzyra.jovix.data.models.StoryReshareCard
import com.myzyra.jovix.ui.JovixUiState
import com.myzyra.jovix.ui.theme.*
import java.time.Instant

private sealed class HomeFeedEntry(val key: String, val createdAt: String?) {
    class PostEntry(val post: Post) : HomeFeedEntry("post_\${post.id}", post.createdAt)
    class ReelEntry(val reel: Reel) : HomeFeedEntry("reel_\${reel.id}", reel.createdAt)
}

@Composable
fun HomeScreen(
    state: JovixUiState,
    onOpenNotifications: () -> Unit,
    onOpenMessages: () -> Unit,
    onOpenCreateStory: () -> Unit,
    onOpenCreatePost: () -> Unit,
    onOpenStoryGroup: (Int) -> Unit,
    onOpenReel: (String) -> Unit,
    onLikePost: (Post) -> Unit,
    onSavePost: (Post) -> Unit,
    onLikeReel: (Reel) -> Unit,
    onSaveReel: (Reel) -> Unit,
    onShareToStory: (StoryReshareCard) -> Unit = {},
    onDeletePost: (Post) -> Unit = {},
    onDeleteReel: (Reel) -> Unit = {},
    onOpenProfile: (String) -> Unit
) {
    val hiddenIds = state.hiddenUserIds
    var pendingDeletePost by remember { mutableStateOf<Post?>(null) }
    var pendingDeleteReel by remember { mutableStateOf<Reel?>(null) }
    var shareSheetCard by remember { mutableStateOf<StoryReshareCard?>(null) }
    val storyGroups: List<StoryGroup> = state.stories
        .filter { it.userId !in hiddenIds }
        .groupBy { it.userId }
        .mapNotNull { (uid, list) ->
            state.profiles.find { it.id == uid }?.let { StoryGroup(it, list) }
        }
    val unreadCount = state.notifications.count { !it.isRead }
    val feedEntries = (
        state.posts.filter { it.userId !in hiddenIds }.map { HomeFeedEntry.PostEntry(it) } +
            state.reels.filter { it.userId !in hiddenIds }.map { HomeFeedEntry.ReelEntry(it) }
        ).sortedByDescending { entry ->
        runCatching { entry.createdAt?.let { Instant.parse(it).toEpochMilli() } ?: 0L }.getOrDefault(0L)
    }

    Scaffold(
        containerColor = JovixBg,
        topBar = {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp)
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Jovix",
                    style = TextStyle(
                        brush = JovixGradientBrush,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                )
                Row {
                    BadgedBox(
                        badge = {
                            if (unreadCount > 0) Badge(containerColor = JovixPink) { Text("$unreadCount") }
                        }
                    ) {
                        IconButton(onClick = onOpenNotifications) {
                            Icon(Icons.Outlined.FavoriteBorder, contentDescription = "Notifications", tint = JovixText)
                        }
                    }
                    IconButton(onClick = onOpenMessages) {
                        Icon(Icons.Outlined.Send, contentDescription = "Messages", tint = JovixText)
                    }
                }
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Stories Tray
            item {
                val ownProfile = state.currentUserId?.let { uid -> state.profiles.find { it.id == uid } }
                val myStoryGroupIndex = storyGroups.indexOfFirst { it.profile.id == state.currentUserId }
                val hasMyActiveStory = myStoryGroupIndex >= 0

                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    item {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.width(72.dp)
                        ) {
                            Box(modifier = Modifier.size(68.dp)) {
                                Box(
                                    modifier = Modifier
                                        .size(68.dp)
                                        .clip(CircleShape)
                                        .then(
                                            if (hasMyActiveStory) {
                                                Modifier.background(JovixGradientBrush, CircleShape).padding(3.dp)
                                            } else {
                                                Modifier
                                                    .background(JovixElevated, CircleShape)
                                                    .border(1.dp, JovixBorder, CircleShape)
                                                    .padding(2.dp)
                                            }
                                        )
                                        .clickable {
                                            if (hasMyActiveStory) onOpenStoryGroup(myStoryGroupIndex)
                                            else onOpenCreateStory()
                                        }
                                ) {
                                    AsyncImage(
                                        model = ownProfile?.avatarUrl,
                                        contentDescription = if (hasMyActiveStory) "View your active story" else "Create your story",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .clip(CircleShape)
                                            .background(JovixSurface)
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .size(22.dp)
                                        .clip(CircleShape)
                                        .background(JovixGradientBrush)
                                        .border(2.dp, JovixBg, CircleShape)
                                        .clickable { onOpenCreateStory() },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        Icons.Default.Add,
                                        contentDescription = "Add to your story",
                                        tint = androidx.compose.ui.graphics.Color.White,
                                        modifier = Modifier.size(14.dp)
                                    )
                                }
                            }
                            Spacer(Modifier.height(4.dp))
                            Text("Your story", fontSize = 11.sp, color = JovixMuted, maxLines = 1)
                        }
                    }
                    items(storyGroups.size) { index ->
                        val group = storyGroups[index]
                        if (group.profile.id != state.currentUserId) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier
                                    .width(72.dp)
                                    .clickable { onOpenStoryGroup(index) }
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(68.dp)
                                        .background(JovixGradientBrush, CircleShape)
                                        .padding(3.dp)
                                ) {
                                    AsyncImage(
                                        model = group.profile.avatarUrl,
                                        contentDescription = group.profile.username,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .clip(CircleShape)
                                            .background(JovixSurface)
                                    )
                                }
                                Spacer(Modifier.height(4.dp))
                                Text(group.profile.username, fontSize = 11.sp, color = JovixText, maxLines = 1)
                            }
                        }
                    }
                }
            }

            if (feedEntries.isEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("No posts or reels yet", fontWeight = FontWeight.Bold, color = JovixText)
                        Spacer(Modifier.height(6.dp))
                        Text("Share your first photo, video, or reel.", color = JovixMuted, fontSize = 13.sp)
                        Spacer(Modifier.height(14.dp))
                        Button(onClick = onOpenCreatePost) {
                            Text("Create Post")
                        }
                    }
                }
            } else {
                items(feedEntries, key = { it.key }) { entry ->
                    when (entry) {
                        is HomeFeedEntry.PostEntry -> {
                            val post = entry.post
                            val author = state.profiles.find { it.id == post.userId }
                            val isLiked = state.likes.any { it.postId == post.id && it.userId == state.currentUserId }
                            val isSaved = state.saved.any { it.postId == post.id }
                            val likeCount = state.likes.count { it.postId == post.id }

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(JovixSurface)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        modifier = Modifier.weight(1f).clickable { onOpenProfile(post.userId) },
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        AsyncImage(
                                            model = author?.avatarUrl,
                                            contentDescription = author?.username,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier
                                                .size(36.dp)
                                                .clip(CircleShape)
                                                .background(JovixElevated)
                                        )
                                        Spacer(Modifier.width(10.dp))
                                        Column {
                                            Text(author?.username ?: "user", fontWeight = FontWeight.SemiBold, color = JovixText, fontSize = 14.sp)
                                            val sub = listOfNotNull(post.location, post.musicName).joinToString(" · ")
                                            if (sub.isNotBlank()) Text(sub, color = JovixMuted, fontSize = 11.sp)
                                        }
                                    }
                                    if (post.userId == state.currentUserId) {
                                        var showPostMenu by remember { mutableStateOf(false) }
                                        Box {
                                            IconButton(onClick = { showPostMenu = true }) {
                                                Icon(Icons.Default.MoreVert, contentDescription = "Post options", tint = JovixMuted)
                                            }
                                            DropdownMenu(expanded = showPostMenu, onDismissRequest = { showPostMenu = false }) {
                                                DropdownMenuItem(
                                                    text = { Text("Delete post", color = Color(0xFFEF4444), fontWeight = FontWeight.SemiBold) },
                                                    onClick = {
                                                        showPostMenu = false
                                                        pendingDeletePost = post
                                                    }
                                                )
                                            }
                                        }
                                    }
                                }

                                AsyncImage(
                                    model = post.mediaUrl,
                                    contentDescription = post.caption,
                                    colorFilter = colorFilterForPreset(post.filterName),
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .aspectRatio(1f)
                                        .background(JovixBg)
                                )

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 6.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row {
                                        IconButton(onClick = { onLikePost(post) }) {
                                            Icon(
                                                if (isLiked) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                                                contentDescription = "Like",
                                                tint = if (isLiked) JovixPink else JovixText
                                            )
                                        }
                                        IconButton(onClick = {}) {
                                            Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = "Comment", tint = JovixText)
                                        }
                                        IconButton(onClick = {
                                            if (author?.isPrivate != true) {
                                                shareSheetCard = StoryReshareCard(
                                                    kind = "post",
                                                    id = post.id,
                                                    mediaUrl = post.mediaUrl,
                                                    mediaType = post.mediaType,
                                                    creatorUsername = author?.username ?: "user",
                                                    creatorAvatarUrl = author?.avatarUrl,
                                                    caption = post.caption
                                                )
                                            }
                                        }) {
                                            Icon(Icons.Outlined.Send, contentDescription = "Share", tint = JovixText)
                                        }
                                    }
                                    IconButton(onClick = { onSavePost(post) }) {
                                        Icon(
                                            if (isSaved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                                            contentDescription = "Save",
                                            tint = JovixText
                                        )
                                    }
                                }

                                Column(Modifier.padding(horizontal = 14.dp, vertical = 2.dp)) {
                                    Text("$likeCount likes", fontWeight = FontWeight.Bold, color = JovixText, fontSize = 13.sp)
                                    post.caption?.let {
                                        Spacer(Modifier.height(2.dp))
                                        Text("\${author?.username ?: ""} $it", color = JovixText, fontSize = 13.sp)
                                    }
                                    Spacer(Modifier.height(10.dp))
                                }
                            }
                        }

                        is HomeFeedEntry.ReelEntry -> {
                            val reel = entry.reel
                            val author = state.profiles.find { it.id == reel.userId }
                            val isLiked = state.likes.any { it.reelId == reel.id && it.userId == state.currentUserId }
                            val isSaved = state.saved.any { it.reelId == reel.id }
                            val likeCount = state.likes.count { it.reelId == reel.id }

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(JovixSurface)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        modifier = Modifier.weight(1f).clickable { onOpenProfile(reel.userId) },
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(38.dp)
                                                .background(JovixGradientBrush, CircleShape)
                                                .padding(2.dp)
                                        ) {
                                            AsyncImage(
                                                model = author?.avatarUrl,
                                                contentDescription = author?.username,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .fillMaxSize()
                                                    .clip(CircleShape)
                                                    .background(JovixElevated)
                                            )
                                        }
                                        Spacer(Modifier.width(10.dp))
                                        Column {
                                            Text(author?.username ?: "user", fontWeight = FontWeight.SemiBold, color = JovixText, fontSize = 14.sp)
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Icon(Icons.Default.Movie, contentDescription = null, tint = JovixPink, modifier = Modifier.size(12.dp))
                                                Text("Reel\${reel.audioName?.let { " · $it" } ?: ""}", color = JovixMuted, fontSize = 11.sp, maxLines = 1)
                                            }
                                        }
                                    }
                                    if (reel.userId == state.currentUserId) {
                                        var showReelMenu by remember { mutableStateOf(false) }
                                        Box {
                                            IconButton(onClick = { showReelMenu = true }) {
                                                Icon(Icons.Default.MoreVert, contentDescription = "Reel options", tint = JovixMuted)
                                            }
                                            DropdownMenu(expanded = showReelMenu, onDismissRequest = { showReelMenu = false }) {
                                                DropdownMenuItem(
                                                    text = { Text("Delete reel", color = Color(0xFFEF4444), fontWeight = FontWeight.SemiBold) },
                                                    onClick = {
                                                        showReelMenu = false
                                                        pendingDeleteReel = reel
                                                    }
                                                )
                                            }
                                        }
                                    }
                                }

                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .aspectRatio(0.8f)
                                        .background(JovixBg)
                                        .clickable { onOpenReel(reel.id) }
                                ) {
                                    AsyncImage(
                                        model = reel.videoUrl,
                                        contentDescription = reel.caption,
                                        colorFilter = colorFilterForPreset(reel.filterName),
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                    // Top-left Reels badge
                                    Surface(
                                        color = androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.65f),
                                        shape = RoundedCornerShape(20.dp),
                                        modifier = Modifier.align(Alignment.TopStart).padding(12.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            Icon(Icons.Default.Movie, contentDescription = null, tint = JovixPink, modifier = Modifier.size(14.dp))
                                            Text("Reel", color = androidx.compose.ui.graphics.Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                    // Bottom-left Audio pill
                                    reel.audioName?.takeIf { it.isNotBlank() }?.let { audio ->
                                        Surface(
                                            color = androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.65f),
                                            shape = RoundedCornerShape(20.dp),
                                            modifier = Modifier.align(Alignment.BottomStart).padding(12.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                                            ) {
                                                Icon(Icons.Default.MusicNote, contentDescription = null, tint = androidx.compose.ui.graphics.Color(0xFFFACC15), modifier = Modifier.size(13.dp))
                                                Text(audio, color = androidx.compose.ui.graphics.Color.White, fontSize = 11.sp, maxLines = 1)
                                            }
                                        }
                                    }
                                    // Play icon hint center
                                    Box(
                                        modifier = Modifier
                                            .size(54.dp)
                                            .align(Alignment.Center)
                                            .clip(CircleShape)
                                            .background(androidx.compose.ui.graphics.Color.Black.copy(alpha = 0.45f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Default.PlayArrow, contentDescription = "Open Reel", tint = androidx.compose.ui.graphics.Color.White, modifier = Modifier.size(30.dp))
                                    }
                                }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 6.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row {
                                        IconButton(onClick = { onLikeReel(reel) }) {
                                            Icon(
                                                if (isLiked) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                                                contentDescription = "Like reel",
                                                tint = if (isLiked) JovixPink else JovixText
                                            )
                                        }
                                        IconButton(onClick = { onOpenReel(reel.id) }) {
                                            Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = "Watch reel", tint = JovixText)
                                        }
                                        IconButton(onClick = {
                                            if (author?.isPrivate != true) {
                                                shareSheetCard = StoryReshareCard(
                                                    kind = "reel",
                                                    id = reel.id,
                                                    mediaUrl = reel.videoUrl,
                                                    mediaType = "video",
                                                    creatorUsername = author?.username ?: "user",
                                                    creatorAvatarUrl = author?.avatarUrl,
                                                    caption = reel.caption
                                                )
                                            }
                                        }) {
                                            Icon(Icons.Outlined.Send, contentDescription = "Share", tint = JovixText)
                                        }
                                    }
                                    IconButton(onClick = { onSaveReel(reel) }) {
                                        Icon(
                                            if (isSaved) Icons.Filled.Bookmark else Icons.Outlined.BookmarkBorder,
                                            contentDescription = "Save reel",
                                            tint = JovixText
                                        )
                                    }
                                }

                                Column(Modifier.padding(horizontal = 14.dp, vertical = 2.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text("$likeCount likes", fontWeight = FontWeight.Bold, color = JovixText, fontSize = 13.sp)
                                        Text(
                                            "Watch full reel",
                                            color = JovixPink,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.clickable { onOpenReel(reel.id) }
                                        )
                                    }
                                    reel.caption?.let {
                                        Spacer(Modifier.height(2.dp))
                                        Text("\${author?.username ?: ""} $it", color = JovixText, fontSize = 13.sp)
                                    }
                                    Spacer(Modifier.height(10.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    shareSheetCard?.let { card ->
        AlertDialog(
            onDismissRequest = { shareSheetCard = null },
            containerColor = JovixSurface,
            title = { Text("Share \${card.kind}", color = JovixText, fontWeight = FontWeight.Bold) },
            text = {
                Button(
                    onClick = {
                        shareSheetCard = null
                        onShareToStory(card)
                    },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = JovixPink)
                ) {
                    Icon(Icons.Default.AddCircleOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Add to story", fontWeight = FontWeight.Bold)
                }
            },
            confirmButton = {
                TextButton(onClick = { shareSheetCard = null }) { Text("Close", color = JovixMuted) }
            }
        )
    }

    pendingDeletePost?.let { target ->
        AlertDialog(
            onDismissRequest = { pendingDeletePost = null },
            containerColor = JovixSurface,
            title = { Text("Delete post?", color = JovixText, fontWeight = FontWeight.Bold) },
            text = { Text("This will permanently remove this post from your profile and feed.", color = JovixMuted) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDeletePost = null
                    onDeletePost(target)
                }) { Text("Delete", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeletePost = null }) { Text("Cancel", color = JovixText) }
            }
        )
    }

    pendingDeleteReel?.let { target ->
        AlertDialog(
            onDismissRequest = { pendingDeleteReel = null },
            containerColor = JovixSurface,
            title = { Text("Delete reel?", color = JovixText, fontWeight = FontWeight.Bold) },
            text = { Text("This will permanently remove this reel from your profile and feed.", color = JovixMuted) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDeleteReel = null
                    onDeleteReel(target)
                }) { Text("Delete", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteReel = null }) { Text("Cancel", color = JovixText) }
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/StoryViewerScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material.icons.outlined.VolumeOff
import androidx.compose.material.icons.outlined.VolumeUp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import coil.compose.AsyncImage
import com.myzyra.jovix.data.models.Story
import com.myzyra.jovix.data.models.StoryGroup
import com.myzyra.jovix.data.models.StoryReshareCard
import com.myzyra.jovix.ui.theme.*
import kotlinx.coroutines.delay
import org.json.JSONObject
import kotlin.math.roundToInt

private data class ParsedOverlayPoint(val x: Float, val y: Float, val scale: Float = 1f)

private data class ParsedPlacedSticker(
    val id: String,
    val kind: String,
    val label: String,
    val x: Float,
    val y: Float
)

private data class ParsedStoryLayout(
    val musicMode: String = "sticker",
    val musicStickerStyle: String = "cover_card",
    val musicStartSec: Int = 0,
    val musicDurationSec: Int = 30,
    val text: ParsedOverlayPoint? = null,
    val textFontStyle: String? = null,
    val textBg: Boolean = true,
    val textSize: Float? = null,
    val music: ParsedOverlayPoint? = null,
    val location: ParsedOverlayPoint? = null,
    val mention: ParsedOverlayPoint? = null,
    val sticker: ParsedOverlayPoint? = null,
    val placedStickers: List<ParsedPlacedSticker> = emptyList(),
    val sharedItem: StoryReshareCard? = null
)

private fun parseStoryLayoutJson(raw: String?): ParsedStoryLayout {
    if (raw.isNullOrBlank()) return ParsedStoryLayout()
    return runCatching {
        val obj = JSONObject(raw)
        fun readPoint(key: String): ParsedOverlayPoint? {
            val p = obj.optJSONObject(key) ?: return null
            return ParsedOverlayPoint(
                x = p.optDouble("x", 50.0).toFloat(),
                y = p.optDouble("y", 50.0).toFloat(),
                scale = p.optDouble("scale", 1.0).toFloat()
            )
        }
        val textObj = obj.optJSONObject("text")
        val placedArr = obj.optJSONArray("placedStickers")
        val placedList = buildList {
            if (placedArr != null) {
                for (i in 0 until placedArr.length()) {
                    val s = placedArr.optJSONObject(i) ?: continue
                    add(
                        ParsedPlacedSticker(
                            id = s.optString("id", "st_\$i"),
                            kind = s.optString("kind", "badge"),
                            label = s.optString("label", ""),
                            x = s.optDouble("x", 50.0).toFloat(),
                            y = s.optDouble("y", 55.0).toFloat()
                        )
                    )
                }
            }
        }
        val mMode = obj.optString("musicMode", "sticker")
        val defaultStyle = when (mMode) {
            "vinyl_only" -> "vinyl_only"
            "hidden" -> "hidden"
            else -> "cover_card"
        }
        val sharedObj = obj.optJSONObject("sharedItem")
        val parsedShared = sharedObj?.let { s ->
            val sid = s.optString("id", "")
            val sUrl = s.optString("mediaUrl", "")
            if (sid.isNotBlank() && sUrl.isNotBlank()) {
                StoryReshareCard(
                    kind = s.optString("kind", "post"),
                    id = sid,
                    mediaUrl = sUrl,
                    mediaType = s.optString("mediaType", "image"),
                    creatorUsername = s.optString("creatorUsername", "user"),
                    creatorAvatarUrl = s.optString("creatorAvatarUrl").takeIf { it.isNotBlank() },
                    caption = s.optString("caption").takeIf { it.isNotBlank() }
                )
            } else null
        }
        ParsedStoryLayout(
            musicMode = mMode,
            musicStickerStyle = obj.optString("musicStickerStyle", defaultStyle),
            musicStartSec = obj.optInt("musicStartSec", 0),
            musicDurationSec = obj.optInt("musicDurationSec", 30),
            text = readPoint("text"),
            textFontStyle = textObj?.optString("fontStyle"),
            textBg = textObj?.optBoolean("bg", true) ?: true,
            textSize = textObj?.let { if (it.has("size")) it.optDouble("size", 20.0).toFloat() else null },
            music = readPoint("music"),
            location = readPoint("location"),
            mention = readPoint("mention"),
            sticker = readPoint("sticker"),
            placedStickers = placedList,
            sharedItem = parsedShared
        )
    }.getOrElse { ParsedStoryLayout() }
}

private fun fontFamilyForStory(style: String?): FontFamily = when (style) {
    "Signature" -> FontFamily.Cursive
    "Editor" -> FontFamily.Serif
    "Bubble" -> FontFamily.Monospace
    else -> FontFamily.SansSerif
}

@Composable
private fun AnchoredOverlay(
    canvasSize: IntSize,
    xPct: Float,
    yPct: Float,
    scale: Float = 1f,
    content: @Composable () -> Unit
) {
    var itemSize by remember { mutableStateOf(IntSize.Zero) }
    Box(
        modifier = Modifier
            .onSizeChanged { itemSize = it }
            .offset {
                val px = (canvasSize.width * (xPct / 100f) - itemSize.width / 2f).roundToInt()
                val py = (canvasSize.height * (yPct / 100f) - itemSize.height / 2f).roundToInt()
                IntOffset(px, py)
            }
            .graphicsLayer(scaleX = scale, scaleY = scale)
    ) {
        content()
    }
}

@Composable
fun StoryViewerScreen(
    groups: List<StoryGroup>,
    initialGroupIndex: Int,
    currentUserId: String = "",
    onClose: () -> Unit,
    onLikeStory: (String) -> Unit,
    onReplyStory: (String, String) -> Unit,
    onOpenReel: (String) -> Unit = {},
    onOpenPost: (String) -> Unit = {},
    onDeleteStory: (Story, Boolean) -> Unit = { _, _ -> }
) {
    var groupIdx by remember { mutableIntStateOf(initialGroupIndex) }
    var storyIdx by remember { mutableIntStateOf(0) }
    var reply by remember { mutableStateOf("") }
    var muted by remember { mutableStateOf(false) }
    var showOwnerMenu by remember { mutableStateOf(false) }
    var showDeleteConfirm by remember { mutableStateOf(false) }
    var canvasSize by remember { mutableStateOf(IntSize.Zero) }

    val group = groups.getOrNull(groupIdx) ?: return onClose()
    val story = group.stories.getOrNull(storyIdx) ?: return onClose()
    val context = LocalContext.current
    val layout = remember(story.id, story.overlaysJson) { parseStoryLayoutJson(story.overlaysJson) }
    val isVinylOnly = layout.musicMode == "vinyl_only"
    val trackParts = story.musicName.orEmpty().split(" - ")
    val trackTitle = trackParts.firstOrNull().orEmpty()
    val trackArtist = if (trackParts.size > 1) trackParts.drop(1).joinToString(" - ") else "Original audio"

    val infiniteTransition = rememberInfiniteTransition(label = "viewerVinyl")
    val vinylAngle by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 8500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "viewerVinylAngle"
    )

    // Background audio playback via ExoPlayer honoring trimmed [musicStartSec, musicStartSec + musicDurationSec]
    val exoPlayer = remember(story.id, story.musicUrl) {
        story.musicUrl?.takeIf { it.isNotBlank() }?.let { url ->
            ExoPlayer.Builder(context).build().apply {
                setMediaItem(MediaItem.fromUri(url))
                prepare()
                if (layout.musicStartSec > 0) seekTo(layout.musicStartSec * 1000L)
                playWhenReady = true
            }
        }
    }
    LaunchedEffect(exoPlayer, layout.musicStartSec, layout.musicDurationSec) {
        val p = exoPlayer ?: return@LaunchedEffect
        val endMs = (layout.musicStartSec + layout.musicDurationSec) * 1000L
        while (true) {
            delay(250L)
            if (p.currentPosition >= endMs) p.seekTo(layout.musicStartSec * 1000L)
        }
    }
    LaunchedEffect(exoPlayer, muted) {
        exoPlayer?.volume = if (muted) 0f else 1f
    }
    DisposableEffect(exoPlayer) {
        onDispose { exoPlayer?.release() }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(JovixBg)
            .onSizeChanged { canvasSize = it }
    ) {
        val sharedItem = layout.sharedItem
        if (sharedItem != null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.linearGradient(
                            colors = listOf(Color(0xFF1F1326), Color(0xFF0E0E15), Color(0xFF1B102E))
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    color = JovixSurface,
                    shape = RoundedCornerShape(18.dp),
                    modifier = Modifier
                        .fillMaxWidth(0.74f)
                        .border(1.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(18.dp))
                        .clickable {
                            onClose()
                            if (sharedItem.kind == "reel") onOpenReel(sharedItem.id)
                            else onOpenPost(sharedItem.id)
                        }
                ) {
                    Column {
                        Box(modifier = Modifier.fillMaxWidth().aspectRatio(0.8f).background(Color.Black)) {
                            AsyncImage(
                                model = sharedItem.mediaUrl,
                                contentDescription = sharedItem.creatorUsername,
                                colorFilter = colorFilterForPreset(story.filterName),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                            Surface(
                                color = Color.Black.copy(alpha = 0.65f),
                                shape = RoundedCornerShape(20.dp),
                                modifier = Modifier.align(Alignment.TopStart).padding(10.dp)
                            ) {
                                Text(
                                    text = "@\${sharedItem.creatorUsername}",
                                    color = Color.White,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                            if (sharedItem.kind == "reel") {
                                Icon(
                                    Icons.Default.Movie,
                                    contentDescription = "Reel",
                                    tint = JovixPink,
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(10.dp)
                                        .size(20.dp)
                                )
                            }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = sharedItem.caption ?: "View \${sharedItem.kind}",
                                color = JovixText,
                                fontSize = 12.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "Open",
                                color = JovixPink,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        } else if (isVinylOnly) {
            // Music-only story (NO photo/video): blurred gradient backdrop + spinning vinyl disc
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.linearGradient(
                            colors = listOf(Color(0xFF1B1026), Color(0xFF2B1328), Color(0xFF0A0912))
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .size(204.dp)
                            .graphicsLayer { rotationZ = vinylAngle }
                            .clip(CircleShape)
                            .background(Color(0xFF09090D))
                            .border(6.dp, Color.White.copy(alpha = 0.12f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(144.dp)
                                .border(1.dp, Color.White.copy(alpha = 0.12f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(64.dp)
                                    .clip(CircleShape)
                                    .background(JovixGradientBrush),
                                contentAlignment = Alignment.Center
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(14.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFF09090D))
                                )
                            }
                        }
                    }
                    if (trackTitle.isNotBlank()) {
                        Spacer(Modifier.height(20.dp))
                        Text(trackTitle, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                        Text(trackArtist, color = Color.White.copy(alpha = 0.72f), fontSize = 12.sp)
                    }
                }
            }
        } else {
            // Photo/video story: NEVER cover media with vinyl disc
            AsyncImage(
                model = story.mediaUrl,
                contentDescription = story.textOverlay,
                colorFilter = colorFilterForPreset(story.filterName),
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }

        // Left / right tap zones
        Row(Modifier.fillMaxSize()) {
            Box(
                Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clickable {
                        if (storyIdx > 0) storyIdx--
                        else if (groupIdx > 0) {
                            groupIdx--
                            storyIdx = groups[groupIdx].stories.lastIndex
                        }
                    }
            )
            Box(
                Modifier
                    .weight(2f)
                    .fillMaxHeight()
                    .clickable {
                        if (storyIdx + 1 < group.stories.size) storyIdx++
                        else if (groupIdx + 1 < groups.size) {
                            groupIdx++
                            storyIdx = 0
                        } else onClose()
                    }
            )
        }

        // Positioned Overlays matching exact X/Y coordinates saved in StoryEditorScreen
        if (canvasSize.width > 0 && canvasSize.height > 0) {
            story.textOverlay?.takeIf { it.isNotBlank() }?.let { txt ->
                val p = layout.text ?: ParsedOverlayPoint(50f, 40f, 1f)
                AnchoredOverlay(canvasSize, p.x, p.y, p.scale) {
                    Text(
                        text = txt,
                        color = JovixText,
                        fontSize = (layout.textSize ?: 20f).sp,
                        fontFamily = fontFamilyForStory(layout.textFontStyle),
                        textAlign = TextAlign.Center,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .background(
                                if (layout.textBg) Color.Black.copy(alpha = 0.52f) else Color.Transparent,
                                RoundedCornerShape(14.dp)
                            )
                            .padding(horizontal = 16.dp, vertical = 8.dp)
                    )
                }
            }

            if (layout.placedStickers.isNotEmpty()) {
                layout.placedStickers.forEach { st ->
                    AnchoredOverlay(canvasSize, st.x, st.y) {
                        if (st.kind == "emoji") {
                            Text(st.label, fontSize = 44.sp)
                        } else {
                            Surface(
                                color = if (st.kind == "gif_pack") Color.Transparent else Color.White,
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Text(
                                    text = st.label,
                                    color = if (st.kind == "gif_pack") Color.White else Color.Black,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    modifier = (if (st.kind == "gif_pack") Modifier.background(JovixGradientBrush) else Modifier)
                                        .padding(horizontal = 12.dp, vertical = 7.dp)
                                )
                            }
                        }
                    }
                }
            } else {
                story.stickerText?.takeIf { it.isNotBlank() }?.let { sticker ->
                    val p = layout.sticker ?: ParsedOverlayPoint(50f, 60f)
                    AnchoredOverlay(canvasSize, p.x, p.y) {
                        Text(
                            text = sticker,
                            color = JovixText,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier
                                .background(JovixGradientBrush, RoundedCornerShape(12.dp))
                                .padding(horizontal = 14.dp, vertical = 7.dp)
                        )
                    }
                }
            }

            // Compact Music Sticker — renders Cover Card or Text Badge at saved X/Y coordinates
            if (!isVinylOnly && layout.musicMode == "sticker" && layout.musicStickerStyle != "hidden" && !story.musicName.isNullOrBlank()) {
                val p = layout.music ?: ParsedOverlayPoint(50f, 74f)
                AnchoredOverlay(canvasSize, p.x, p.y) {
                    if (layout.musicStickerStyle == "text_badge") {
                        Surface(
                            color = Color.Black.copy(alpha = 0.65f),
                            shape = RoundedCornerShape(24.dp),
                            modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(24.dp))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(Icons.Default.MusicNote, null, tint = Color(0xFFFACC15), modifier = Modifier.size(15.dp))
                                Text(trackTitle, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("· \$trackArtist", color = Color.White.copy(alpha = 0.7f), fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    } else {
                        Surface(color = Color.White, shape = RoundedCornerShape(16.dp)) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(30.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(JovixGradientBrush),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Default.MusicNote, null, tint = Color.White, modifier = Modifier.size(16.dp))
                                }
                                Column {
                                    Text(trackTitle, color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(trackArtist, color = Color.DarkGray, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            }
                        }
                    }
                }
            }

            // Location chip at saved X/Y position
            story.location?.takeIf { it.isNotBlank() }?.let { loc ->
                val p = layout.location ?: ParsedOverlayPoint(30f, 82f)
                AnchoredOverlay(canvasSize, p.x, p.y) {
                    Surface(color = Color.White, shape = RoundedCornerShape(12.dp)) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(Icons.Default.LocationOn, null, tint = JovixPink, modifier = Modifier.size(14.dp))
                            Text(loc, color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }
            }

            // Mention chips at saved X/Y position
            story.mentions?.takeIf { it.isNotEmpty() }?.let { mentions ->
                val p = layout.mention ?: ParsedOverlayPoint(70f, 82f)
                AnchoredOverlay(canvasSize, p.x, p.y) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        mentions.forEach { uname ->
                            Text(
                                text = "@\${uname.removePrefix("@")}",
                                color = Color.White,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier
                                    .background(Color.Black.copy(alpha = 0.58f), RoundedCornerShape(10.dp))
                                    .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(10.dp))
                                    .padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
            }
        }

        // Top Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 20.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(group.profile.username, color = JovixText, fontWeight = FontWeight.Bold)
                if (layout.musicMode == "sticker" && !story.musicName.isNullOrBlank()) {
                    Text(story.musicName, color = JovixText.copy(alpha = 0.8f), fontSize = 11.sp)
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (exoPlayer != null) {
                    IconButton(onClick = { muted = !muted }) {
                        Icon(
                            if (muted) Icons.Outlined.VolumeOff else Icons.Outlined.VolumeUp,
                            contentDescription = "Toggle audio",
                            tint = JovixText
                        )
                    }
                }
                if (story.userId == currentUserId) {
                    Box {
                        IconButton(onClick = { showOwnerMenu = true }) {
                            Icon(Icons.Default.MoreVert, contentDescription = "Story options", tint = JovixText)
                        }
                        DropdownMenu(expanded = showOwnerMenu, onDismissRequest = { showOwnerMenu = false }) {
                            DropdownMenuItem(
                                text = { Text("Delete story", color = Color(0xFFEF4444), fontWeight = FontWeight.SemiBold) },
                                onClick = {
                                    showOwnerMenu = false
                                    showDeleteConfirm = true
                                }
                            )
                        }
                    }
                }
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = JovixText)
                }
            }
        }

        // Bottom reply + Like + Comment
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = reply,
                onValueChange = { reply = it },
                placeholder = { Text("Reply...") },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(24.dp)
            )
            IconButton(onClick = {
                if (reply.isNotBlank()) {
                    onReplyStory(group.profile.id, reply)
                    reply = ""
                }
            }) { Icon(Icons.Outlined.Send, contentDescription = "Reply", tint = JovixText) }
            IconButton(onClick = { onLikeStory(story.id) }) {
                Icon(Icons.Outlined.FavoriteBorder, contentDescription = "Like Story", tint = JovixPink)
            }
            IconButton(onClick = {}) {
                Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = "Comments", tint = JovixText)
            }
        }

        if (showDeleteConfirm) {
            AlertDialog(
                onDismissRequest = { showDeleteConfirm = false },
                containerColor = JovixSurface,
                title = { Text("Delete story?", color = JovixText, fontWeight = FontWeight.Bold) },
                text = { Text("This will permanently remove this story from your active stories.", color = JovixMuted) },
                confirmButton = {
                    TextButton(onClick = {
                        showDeleteConfirm = false
                        onDeleteStory(story, layout.sharedItem != null)
                        onClose()
                    }) { Text("Delete", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold) }
                },
                dismissButton = {
                    TextButton(onClick = { showDeleteConfirm = false }) { Text("Cancel", color = JovixText) }
                }
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/CreateStudioScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import coil.compose.AsyncImage
import com.myzyra.jovix.data.ItunesMusicRepository
import com.myzyra.jovix.data.ItunesSong
import com.myzyra.jovix.data.JovixRepository
import com.myzyra.jovix.data.models.Post
import com.myzyra.jovix.data.models.Reel
import com.myzyra.jovix.data.models.Story
import com.myzyra.jovix.ui.theme.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.temporal.ChronoUnit
import kotlin.math.max

private data class StudioCatalogTrack(
    val title: String,
    val artist: String,
    val url: String?,
    val artworkUrl: String? = null,
    val durationSec: Int = 30
)

private fun formatClipTime(sec: Int): String {
    val safe = max(0, sec)
    val m = safe / 60
    val r = safe % 60
    return "\$m:\${r.toString().padStart(2, '0')}"
}

@Composable
fun CreateStudioScreen(
    repo: JovixRepository,
    userId: String,
    existingPosts: List<Post> = emptyList(),
    existingReels: List<Reel> = emptyList(),
    existingStories: List<Story> = emptyList(),
    onPublished: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val scrollState = rememberScrollState()

    var mode by remember { mutableStateOf("Post") }
    var mediaUri by remember { mutableStateOf<Uri?>(null) }
    var audioUri by remember { mutableStateOf<Uri?>(null) }
    var selectedTrackUrl by remember { mutableStateOf<String?>(null) }
    var filterName by remember { mutableStateOf("Normal") }
    var caption by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var musicName by remember { mutableStateOf("") }
    var musicArtist by remember { mutableStateOf("") }
    var textOverlay by remember { mutableStateOf("") }
    var stickerText by remember { mutableStateOf("") }
    var uploading by remember { mutableStateOf(false) }
    var showCamera by remember { mutableStateOf(false) }

    // Music Picker + 15s / 30s Clip Trimmer state
    var showMusicPicker by remember { mutableStateOf(false) }
    var musicTab by remember { mutableStateOf("For you") }
    var musicSearch by remember { mutableStateOf("") }
    var musicArtworkUrl by remember { mutableStateOf<String?>(null) }
    var itunesSongs by remember { mutableStateOf<List<ItunesSong>>(emptyList()) }
    var loadingSongs by remember { mutableStateOf(false) }
    val savedTracks = remember { mutableStateListOf<String>() }
    var clipDurationSec by remember { mutableIntStateOf(15) }
    var clipStartSec by remember { mutableIntStateOf(0) }
    var totalDurationSec by remember { mutableIntStateOf(30) }
    var previewPlaying by remember { mutableStateOf(false) }

    val mediaPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri -> mediaUri = uri }

    val audioPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            audioUri = uri
            selectedTrackUrl = null
            clipStartSec = 0
            previewPlaying = false
            if (musicName.isBlank()) musicName = "Original audio"
            if (musicArtist.isBlank()) musicArtist = "Device storage"
            runCatching {
                val retriever = MediaMetadataRetriever()
                retriever.setDataSource(context, uri)
                val durMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
                retriever.release()
                if (durMs != null && durMs > 0L) {
                    val durSec = max(15, (durMs / 1000L).toInt())
                    totalDurationSec = durSec
                    if (durSec < 22) clipDurationSec = 15
                }
            }
            showMusicPicker = false
        }
    }

    // Automatically fetch real trending Bollywood, Hindi, Punjabi & Pop songs from iTunes Search API
    LaunchedEffect(showMusicPicker, musicTab, musicSearch) {
        if (!showMusicPicker || musicTab == "Original audio" || musicTab == "Saved") return@LaunchedEffect
        if (musicSearch.isNotBlank()) delay(280L)
        loadingSongs = true
        val query = musicSearch.trim().ifBlank {
            if (musicTab == "Trending") "hindi punjabi pop hits" else ""
        }
        itunesSongs = ItunesMusicRepository.searchSongs(query, 25)
        loadingSongs = false
    }

    val liveCatalog = remember(itunesSongs, existingPosts, existingReels, existingStories) {
        val map = linkedMapOf<String, StudioCatalogTrack>()
        itunesSongs.forEach { song ->
            val key = "\${song.title.lowercase()} - \${song.artist.lowercase()}"
            map[key] = StudioCatalogTrack(song.title, song.artist, song.previewUrl, song.artworkUrl, song.durationSec)
        }
        fun add(rawName: String?, rawUrl: String?) {
            val clean = rawName?.trim()?.takeIf { it.isNotBlank() } ?: return
            if (rawUrl.isNullOrBlank()) return
            val parts = clean.split(" - ")
            val title = parts.firstOrNull()?.trim().orEmpty()
            val artist = if (parts.size > 1) parts.drop(1).joinToString(" - ").trim() else "Original audio"
            val key = clean.lowercase()
            if (!map.containsKey(key)) map[key] = StudioCatalogTrack(title, artist, rawUrl)
        }
        existingPosts.forEach { add(it.musicName, it.musicUrl) }
        existingReels.forEach { add(it.audioName, it.musicUrl) }
        existingStories.forEach { add(it.musicName, it.musicUrl) }
        map.values.toList()
    }

    val previewSource = audioUri?.toString() ?: selectedTrackUrl
    val previewPlayer = remember(previewSource) {
        previewSource?.takeIf { it.isNotBlank() }?.let { src ->
            ExoPlayer.Builder(context).build().apply {
                setMediaItem(MediaItem.fromUri(src))
                prepare()
            }
        }
    }

    LaunchedEffect(previewPlayer, previewPlaying, clipStartSec, clipDurationSec) {
        val player = previewPlayer ?: return@LaunchedEffect
        if (previewPlaying) {
            player.seekTo(clipStartSec * 1000L)
            player.playWhenReady = true
            while (previewPlaying) {
                delay(250L)
                val endMs = (clipStartSec + clipDurationSec) * 1000L
                if (player.currentPosition >= endMs) {
                    player.seekTo(clipStartSec * 1000L)
                }
            }
        } else {
            player.playWhenReady = false
        }
    }

    DisposableEffect(previewPlayer) {
        onDispose { previewPlayer?.release() }
    }

    val maxClipStart = max(0, totalDurationSec - clipDurationSec)
    val waveHeights = listOf(14, 24, 18, 30, 22, 34, 18, 28, 32, 16, 26, 36, 20, 16, 28, 34, 18, 24, 32, 14, 26, 20, 30, 18)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JovixBg)
            .verticalScroll(scrollState)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Creative Studio", fontWeight = FontWeight.Bold, color = JovixText, fontSize = 18.sp)

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("Post", "Reel", "Story").forEach { item ->
                FilterChip(
                    selected = mode == item,
                    onClick = { mode = item },
                    label = { Text(item) }
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(240.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(JovixSurface)
                .clickable {
                    val mediaType = if (mode == "Reel")
                        ActivityResultContracts.PickVisualMedia.VideoOnly
                    else
                        ActivityResultContracts.PickVisualMedia.ImageAndVideo
                    mediaPicker.launch(PickVisualMediaRequest(mediaType))
                },
            contentAlignment = Alignment.Center
        ) {
            if (mediaUri != null) {
                AsyncImage(
                    model = mediaUri,
                    contentDescription = "Preview",
                    colorFilter = colorFilterForPreset(filterName),
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        if (mode == "Reel") "Choose vertical video or record live" else "Choose photo/video or open camera",
                        color = JovixMuted,
                        fontSize = 13.sp
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { showCamera = true },
                            colors = ButtonDefaults.buttonColors(containerColor = JovixPink)
                        ) {
                            Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Camera", fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(onClick = {
                            val mediaType = if (mode == "Reel")
                                ActivityResultContracts.PickVisualMedia.VideoOnly
                            else
                                ActivityResultContracts.PickVisualMedia.ImageAndVideo
                            mediaPicker.launch(PickVisualMediaRequest(mediaType))
                        }) {
                            Text("Gallery", color = JovixText)
                        }
                    }
                }
            }
        }

        if (showCamera) {
            CameraCaptureScreen(
                videoOnly = (mode == "Reel"),
                onClose = { showCamera = false },
                onCaptured = { uri, _ ->
                    mediaUri = uri
                    showCamera = false
                }
            )
            return
        }

        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(FilterNames) { preset ->
                FilterChip(
                    selected = filterName == preset,
                    onClick = { filterName = preset },
                    label = { Text(preset) }
                )
            }
        }

        OutlinedTextField(
            value = if (mode == "Story") textOverlay else caption,
            onValueChange = { if (mode == "Story") textOverlay = it else caption = it },
            label = { Text(if (mode == "Story") "Text overlay / @mentions" else "Caption / @mentions") },
            modifier = Modifier.fillMaxWidth()
        )
        if (mode == "Story") {
            OutlinedTextField(
                value = stickerText,
                onValueChange = { stickerText = it },
                label = { Text("Sticker text") },
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Music Picker + 15s / 30s Clip Trimmer
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Music & 15s / 30s Clip Trimmer", color = JovixMuted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            if (musicName.isNotBlank()) {
                TextButton(onClick = {
                    previewPlaying = false
                    musicName = ""
                    musicArtist = ""
                    audioUri = null
                    selectedTrackUrl = null
                }) {
                    Icon(Icons.Default.Close, null, modifier = Modifier.size(14.dp), tint = JovixMuted)
                    Spacer(Modifier.width(4.dp))
                    Text("Remove", color = JovixMuted, fontSize = 11.sp)
                }
            }
        }

        if (musicName.isNotBlank()) {
            Surface(
                color = JovixSurface,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth().border(1.dp, JovixBorder, RoundedCornerShape(16.dp))
            ) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        IconButton(
                            onClick = { if (previewPlayer != null) previewPlaying = !previewPlaying },
                            enabled = previewPlayer != null,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(JovixGradientBrush)
                        ) {
                            Icon(
                                if (previewPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = "Preview clip",
                                tint = Color.White
                            )
                        }
                        Column(Modifier.weight(1f)) {
                            Text(musicName, color = JovixText, fontWeight = FontWeight.Bold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("\${musicArtist.ifBlank { "Original audio" }} · \${clipDurationSec}s clip", color = JovixMuted, fontSize = 11.sp, maxLines = 1)
                        }
                        TextButton(onClick = { showMusicPicker = !showMusicPicker }) {
                            Text("Change", color = JovixPink, fontSize = 12.sp)
                        }
                    }

                    // 15s / 30s toggle
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Clip length", color = JovixText, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf(15, 30).forEach { len ->
                                FilterChip(
                                    selected = clipDurationSec == len,
                                    onClick = {
                                        clipDurationSec = len
                                        clipStartSec = clipStartSec.coerceAtMost(max(0, totalDurationSec - len))
                                    },
                                    label = { Text("\${len}s", fontWeight = FontWeight.Bold) }
                                )
                            }
                        }
                    }

                    // Waveform scrubber preview
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFF0B0B10))
                            .padding(horizontal = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val startFrac = if (totalDurationSec > 0) clipStartSec.toFloat() / totalDurationSec else 0f
                        val endFrac = if (totalDurationSec > 0) (clipStartSec + clipDurationSec).toFloat() / totalDurationSec else 0.25f
                        waveHeights.forEachIndexed { idx, h ->
                            val frac = idx.toFloat() / waveHeights.size
                            val inside = frac in startFrac..endFrac
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(h.dp)
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(if (inside) JovixPink else Color(0xFF2C2C3A))
                            )
                        }
                    }

                    Slider(
                        value = clipStartSec.toFloat().coerceIn(0f, max(1f, maxClipStart.toFloat())),
                        onValueChange = { clipStartSec = it.toInt() },
                        valueRange = 0f..max(1f, maxClipStart.toFloat())
                    )

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(formatClipTime(clipStartSec), color = JovixMuted, fontSize = 11.sp)
                        Text(
                            "\${formatClipTime(clipStartSec)} – \${formatClipTime((clipStartSec + clipDurationSec).coerceAtMost(totalDurationSec))}",
                            color = JovixPink,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(formatClipTime(totalDurationSec), color = JovixMuted, fontSize = 11.sp)
                    }
                }
            }
        } else {
            OutlinedButton(
                onClick = { showMusicPicker = !showMusicPicker },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            ) {
                Icon(Icons.Default.MusicNote, null, tint = JovixPink, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Add music & trim 15s / 30s clip", color = JovixText)
            }
        }

        if (showMusicPicker) {
            Surface(
                color = JovixSurface,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth().border(1.dp, JovixBorder, RoundedCornerShape(16.dp))
            ) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = musicSearch,
                        onValueChange = { musicSearch = it },
                        placeholder = { Text("Search tracks...") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(listOf("For you", "Trending", "Saved", "Original audio")) { t ->
                            FilterChip(selected = musicTab == t, onClick = { musicTab = t }, label = { Text(t) })
                        }
                    }
                    if (musicTab == "Original audio") {
                        OutlinedButton(
                            onClick = { audioPicker.launch("audio/*") },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (audioUri != null) "Audio file selected" else "Pick audio from device storage")
                        }
                        OutlinedTextField(value = musicName, onValueChange = { musicName = it }, label = { Text("Track title") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = musicArtist, onValueChange = { musicArtist = it }, label = { Text("Artist (optional)") }, modifier = Modifier.fillMaxWidth())
                        Button(
                            onClick = { if (musicName.isNotBlank()) showMusicPicker = false },
                            enabled = musicName.isNotBlank(),
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Use Track") }
                    } else {
                        // Separate top option for Original Audio upload
                        OutlinedButton(
                            onClick = { musicTab = "Original audio" },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.MusicNote, null, tint = JovixPink, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Original audio — upload from device", color = JovixText, fontSize = 12.sp)
                        }
                        val filtered = if (musicTab == "Saved") {
                            liveCatalog.filter { savedTracks.contains(it.title) }
                        } else {
                            liveCatalog
                        }
                        if (loadingSongs) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 18.dp),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = JovixPink)
                                Spacer(Modifier.width(8.dp))
                                Text("Loading real songs...", color = JovixMuted, fontSize = 12.sp)
                            }
                        } else if (filtered.isEmpty()) {
                            Text(
                                if (musicTab == "Saved") "No saved songs yet." else "No matching songs found. Try another search.",
                                color = JovixMuted,
                                fontSize = 11.sp
                            )
                        } else {
                            filtered.take(25).forEach { track ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .clickable {
                                            musicName = track.title
                                            musicArtist = track.artist
                                            selectedTrackUrl = track.url
                                            musicArtworkUrl = track.artworkUrl
                                            audioUri = null
                                            totalDurationSec = track.durationSec
                                            clipDurationSec = 15
                                            clipStartSec = 0
                                            previewPlaying = !track.url.isNullOrBlank()
                                            showMusicPicker = false
                                        }
                                        .padding(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        modifier = Modifier.weight(1f),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        if (!track.artworkUrl.isNullOrBlank()) {
                                            AsyncImage(
                                                model = track.artworkUrl,
                                                contentDescription = track.title,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.size(40.dp).clip(RoundedCornerShape(8.dp))
                                            )
                                        } else {
                                            Box(
                                                modifier = Modifier.size(40.dp).clip(RoundedCornerShape(8.dp)).background(JovixGradientBrush),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(Icons.Default.MusicNote, null, tint = Color.White, modifier = Modifier.size(18.dp))
                                            }
                                        }
                                        Column(Modifier.weight(1f)) {
                                            Text(track.title, color = JovixText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            Text(track.artist, color = JovixMuted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        }
                                    }
                                    IconButton(onClick = {
                                        if (savedTracks.contains(track.title)) savedTracks.remove(track.title)
                                        else savedTracks.add(track.title)
                                    }) {
                                        Icon(
                                            if (savedTracks.contains(track.title)) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                            contentDescription = "Save track",
                                            tint = JovixPink
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        if (mode != "Reel") {
            OutlinedTextField(
                value = location,
                onValueChange = { location = it },
                label = { Text("Location") },
                modifier = Modifier.fillMaxWidth()
            )
        }

        Button(
            enabled = mediaUri != null && !uploading,
            onClick = {
                val uri = mediaUri ?: return@Button
                uploading = true
                scope.launch {
                    runCatching {
                        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                            ?: error("Cannot read file")
                        val mime = context.contentResolver.getType(uri).orEmpty()
                        val isVideo = mime.startsWith("video/")
                        val ext = if (isVideo) "mp4" else "jpg"
                        val folder = mode.lowercase() + "s"
                        val uploadedUrl = repo.uploadToMedia(bytes, folder, ext)
                        val audioUrl = audioUri?.let { aUri ->
                            val aBytes = context.contentResolver.openInputStream(aUri)?.use { it.readBytes() }
                            aBytes?.let { repo.uploadToMedia(it, "audio", "mp3") }
                        } ?: selectedTrackUrl
                        val fullMusicName = if (musicName.isBlank()) null
                        else if (musicArtist.isNotBlank() && musicArtist != "Original audio" && !musicName.contains(" - ")) "\$musicName - \$musicArtist"
                        else musicName
                        when (mode) {
                            "Post" -> repo.createPost(
                                Post(
                                    userId = userId,
                                    mediaUrl = uploadedUrl,
                                    mediaType = if (isVideo) "video" else "image",
                                    caption = caption.ifBlank { null },
                                    filterName = filterName,
                                    musicName = fullMusicName,
                                    musicUrl = audioUrl,
                                    location = location.ifBlank { null }
                                )
                            )
                            "Reel" -> repo.createReel(
                                Reel(
                                    userId = userId,
                                    videoUrl = uploadedUrl,
                                    caption = caption.ifBlank { null },
                                    audioName = fullMusicName ?: "Original audio",
                                    filterName = filterName,
                                    musicUrl = audioUrl
                                )
                            )
                            else -> repo.createStory(
                                Story(
                                    userId = userId,
                                    mediaUrl = uploadedUrl,
                                    mediaType = if (isVideo) "video" else "image",
                                    filterName = filterName,
                                    musicName = fullMusicName,
                                    musicUrl = audioUrl,
                                    textOverlay = textOverlay.ifBlank { null },
                                    stickerText = stickerText.ifBlank { null },
                                    location = location.ifBlank { null },
                                    expiresAt = Instant.now().plus(24, ChronoUnit.HOURS).toString()
                                )
                            )
                        }
                    }.onSuccess { onPublished() }
                    uploading = false
                }
            },
            modifier = Modifier.fillMaxWidth().height(50.dp)
        ) {
            Text(if (uploading) "Uploading..." else "Publish \$mode")
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/ReelsScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircleOutline
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import com.myzyra.jovix.data.models.Profile
import com.myzyra.jovix.data.models.Reel
import com.myzyra.jovix.data.models.StoryReshareCard
import com.myzyra.jovix.ui.theme.JovixBg
import com.myzyra.jovix.ui.theme.JovixMuted
import com.myzyra.jovix.ui.theme.JovixPink
import com.myzyra.jovix.ui.theme.JovixSurface
import com.myzyra.jovix.ui.theme.JovixText

@Composable
fun ReelsScreen(
    reels: List<Reel>,
    initialReelId: String? = null,
    currentUserId: String = "",
    profiles: List<Profile> = emptyList(),
    onShareToStory: (StoryReshareCard) -> Unit = {},
    onDeleteReel: (Reel) -> Unit = {}
) {
    var pendingDeleteReel by remember { mutableStateOf<Reel?>(null) }
    var shareSheetCard by remember { mutableStateOf<StoryReshareCard?>(null) }

    if (reels.isEmpty()) {
        Box(Modifier.fillMaxSize().background(JovixBg), contentAlignment = Alignment.Center) {
            Text("No reels yet. Upload a vertical video in Creative Studio.", color = JovixMuted)
        }
        return
    }

    val initialIndex = remember(initialReelId, reels) {
        if (initialReelId.isNullOrBlank()) 0
        else reels.indexOfFirst { it.id == initialReelId }.coerceAtLeast(0)
    }
    val pagerState = rememberPagerState(initialPage = initialIndex, pageCount = { reels.size })
    var muted by remember { mutableStateOf(false) }

    VerticalPager(state = pagerState, modifier = Modifier.fillMaxSize().background(JovixBg)) { page ->
        val reel = reels[page]
        val author = profiles.find { it.id == reel.userId }
        val context = LocalContext.current
        val exoPlayer = remember(reel.id) {
            ExoPlayer.Builder(context).build().apply {
                setMediaItem(MediaItem.fromUri(reel.videoUrl))
                repeatMode = ExoPlayer.REPEAT_MODE_ONE
                prepare()
            }
        }

        LaunchedEffect(pagerState.currentPage, muted) {
            exoPlayer.volume = if (muted) 0f else 1f
            exoPlayer.playWhenReady = (pagerState.currentPage == page)
        }

        DisposableEffect(reel.id) {
            onDispose { exoPlayer.release() }
        }

        Box(Modifier.fillMaxSize().clickable { muted = !muted }) {
            AndroidView(
                factory = { ctx -> PlayerView(ctx).apply { useController = false; player = exoPlayer } },
                modifier = Modifier.fillMaxSize()
            )
            if (reel.userId == currentUserId) {
                var showMenu by remember { mutableStateOf(false) }
                Box(Modifier.align(Alignment.TopEnd).padding(12.dp)) {
                    IconButton(onClick = { showMenu = true }) {
                        Icon(Icons.Default.MoreVert, contentDescription = "Reel options", tint = Color.White)
                    }
                    DropdownMenu(expanded = showMenu, onDismissRequest = { showMenu = false }) {
                        DropdownMenuItem(
                            text = { Text("Delete reel", color = Color(0xFFEF4444), fontWeight = FontWeight.SemiBold) },
                            onClick = {
                                showMenu = false
                                pendingDeleteReel = reel
                            }
                        )
                    }
                }
            }
            IconButton(
                onClick = {
                    if (author?.isPrivate != true) {
                        shareSheetCard = StoryReshareCard(
                            kind = "reel",
                            id = reel.id,
                            mediaUrl = reel.videoUrl,
                            mediaType = "video",
                            creatorUsername = author?.username ?: "user",
                            creatorAvatarUrl = author?.avatarUrl,
                            caption = reel.caption
                        )
                    }
                },
                modifier = Modifier.align(Alignment.BottomEnd).padding(end = 14.dp, bottom = 36.dp)
            ) {
                Icon(Icons.Outlined.Send, contentDescription = "Share reel", tint = Color.White)
            }
            Column(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(16.dp)
            ) {
                reel.caption?.let { Text(it, color = JovixText, fontWeight = FontWeight.Medium) }
                reel.audioName?.let { Text(it, color = JovixMuted) }
            }
        }
    }

    shareSheetCard?.let { card ->
        AlertDialog(
            onDismissRequest = { shareSheetCard = null },
            containerColor = JovixSurface,
            title = { Text("Share reel", color = JovixText, fontWeight = FontWeight.Bold) },
            text = {
                Button(
                    onClick = {
                        shareSheetCard = null
                        onShareToStory(card)
                    },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = JovixPink)
                ) {
                    Icon(Icons.Default.AddCircleOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Add to story", fontWeight = FontWeight.Bold)
                }
            },
            confirmButton = {
                TextButton(onClick = { shareSheetCard = null }) { Text("Close", color = JovixMuted) }
            }
        )
    }

    pendingDeleteReel?.let { target ->
        AlertDialog(
            onDismissRequest = { pendingDeleteReel = null },
            containerColor = JovixSurface,
            title = { Text("Delete reel?", color = JovixText, fontWeight = FontWeight.Bold) },
            text = { Text("This will permanently remove this reel from your profile and feed.", color = JovixMuted) },
            confirmButton = {
                TextButton(onClick = {
                    pendingDeleteReel = null
                    onDeleteReel(target)
                }) { Text("Delete", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteReel = null }) { Text("Cancel", color = JovixText) }
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/ExploreScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.myzyra.jovix.ui.JovixUiState
import com.myzyra.jovix.ui.theme.JovixBg
import com.myzyra.jovix.ui.theme.colorFilterForPreset

@Composable
fun ExploreScreen(state: JovixUiState, onOpenProfile: (String) -> Unit) {
    var query by remember { mutableStateOf("") }
    val hiddenIds = state.hiddenUserIds
    val matchingUsers = state.profiles.filter {
        it.id !in hiddenIds &&
        query.isNotBlank() && (
            it.username.contains(query, ignoreCase = true) ||
            (it.fullName ?: "").contains(query, ignoreCase = true)
        )
    }
    val visiblePosts = state.posts.filter { it.userId !in hiddenIds }

    Column(Modifier.fillMaxSize().background(JovixBg).padding(12.dp)) {
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Search users") },
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(12.dp))
        if (query.isNotBlank()) {
            matchingUsers.forEach { user ->
                Text(
                    text = "@\${user.username} — \${user.fullName ?: ""}",
                    modifier = Modifier.fillMaxWidth().clickable { onOpenProfile(user.id) }.padding(12.dp)
                )
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(3),
                verticalArrangement = Arrangement.spacedBy(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                items(visiblePosts) { post ->
                    AsyncImage(
                        model = post.mediaUrl,
                        contentDescription = post.caption,
                        colorFilter = colorFilterForPreset(post.filterName),
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.aspectRatio(1f)
                    )
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/DirectMessagesScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.myzyra.jovix.data.models.NoteRow
import com.myzyra.jovix.ui.JovixUiState
import com.myzyra.jovix.ui.theme.*

@Composable
fun DirectMessagesScreen(
    state: JovixUiState,
    onSaveNote: (String, String?) -> Unit,
    onSendMessage: (String, String) -> Unit,
    onBlockUser: (String) -> Unit,
    onUnblockUser: (String) -> Unit
) {
    val hiddenIds = state.hiddenUserIds
    val blockedByMeIds = state.blockedByMeIds
    val blockedMeIds = state.blockedMeIds

    var noteDraft by remember { mutableStateOf("") }
    var peerId by remember {
        mutableStateOf(
            state.profiles.firstOrNull { it.id != state.currentUserId && it.id !in blockedMeIds }?.id
        )
    }
    var msgDraft by remember { mutableStateOf("") }
    var peerMenuOpen by remember { mutableStateOf(false) }
    var showBlockDialog by remember { mutableStateOf(false) }

    val activePeer = peerId?.let { id -> state.profiles.find { it.id == id } }
    val isPeerBlockedByMe = peerId != null && peerId in blockedByMeIds
    val isPeerBlockedMe = peerId != null && peerId in blockedMeIds
    val visibleNotes = state.notes.filter { it.userId == state.currentUserId || it.userId !in hiddenIds }

    Column(Modifier.fillMaxSize().background(JovixBg).padding(16.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Notes & Messages", fontWeight = FontWeight.Bold, color = JovixText)
                activePeer?.let {
                    Text("@\${it.username}", color = JovixMuted, fontSize = 12.sp)
                }
            }
            if (activePeer != null && activePeer.id != state.currentUserId) {
                Box {
                    IconButton(onClick = { peerMenuOpen = true }) {
                        Icon(Icons.Default.MoreVert, contentDescription = "Options", tint = JovixText)
                    }
                    DropdownMenu(
                        expanded = peerMenuOpen,
                        onDismissRequest = { peerMenuOpen = false }
                    ) {
                        if (isPeerBlockedByMe) {
                            DropdownMenuItem(
                                text = { Text("Unblock") },
                                onClick = {
                                    peerMenuOpen = false
                                    onUnblockUser(activePeer.id)
                                }
                            )
                        } else {
                            DropdownMenuItem(
                                text = { Text("Block", color = Color(0xFFEF4444), fontWeight = FontWeight.SemiBold) },
                                onClick = {
                                    peerMenuOpen = false
                                    showBlockDialog = true
                                }
                            )
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))

        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            items(visibleNotes) { note: NoteRow ->
                val user = state.profiles.find { it.id == note.userId }
                Surface(color = JovixElevated, shape = RoundedCornerShape(14.dp)) {
                    Column(Modifier.padding(12.dp)) {
                        Text(user?.username ?: "user", fontWeight = FontWeight.Bold, color = JovixPink)
                        Text(note.content, color = JovixText)
                    }
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(value = noteDraft, onValueChange = { noteDraft = it }, label = { Text("Leave a 24h note") }, modifier = Modifier.weight(1f))
            Button(onClick = { if (noteDraft.isNotBlank()) { onSaveNote(noteDraft, null); noteDraft = "" } }) { Text("Post") }
        }

        Spacer(Modifier.height(16.dp))
        LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            items(state.messages.filter { it.senderId == peerId || it.receiverId == peerId }) { msg ->
                Text(msg.content, color = JovixText, modifier = Modifier.padding(8.dp))
            }
        }
        peerId?.let { target ->
            when {
                isPeerBlockedByMe -> Surface(
                    color = JovixSurface,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("You blocked this account", color = JovixText, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Button(
                            onClick = { onUnblockUser(target) },
                            colors = ButtonDefaults.buttonColors(containerColor = JovixElevated)
                        ) { Text("Unblock", color = JovixText) }
                    }
                }
                isPeerBlockedMe -> Surface(
                    color = JovixSurface,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(Modifier.fillMaxWidth().padding(14.dp), contentAlignment = Alignment.Center) {
                        Text("You can't message this account.", color = JovixMuted, fontSize = 13.sp)
                    }
                }
                else -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = msgDraft, onValueChange = { msgDraft = it }, label = { Text("Message...") }, modifier = Modifier.weight(1f))
                    Button(onClick = { if (msgDraft.isNotBlank()) { onSendMessage(target, msgDraft); msgDraft = "" } }) { Text("Send") }
                }
            }
        }
    }

    if (showBlockDialog && activePeer != null) {
        AlertDialog(
            onDismissRequest = { showBlockDialog = false },
            title = { Text("Block @\${activePeer.username}?") },
            text = { Text("They won't be able to find your profile, posts, reels, or stories, and any follow or Close Friends connections will be removed.") },
            confirmButton = {
                TextButton(onClick = {
                    showBlockDialog = false
                    onBlockUser(activePeer.id)
                }) { Text("Block", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showBlockDialog = false }) { Text("Cancel") }
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/NotificationsScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.myzyra.jovix.data.models.NotificationRow
import com.myzyra.jovix.ui.JovixUiState
import com.myzyra.jovix.ui.theme.*

@Composable
fun NotificationsScreen(
    state: JovixUiState,
    onAcceptFollow: (NotificationRow) -> Unit,
    onDeclineFollow: (NotificationRow) -> Unit
) {
    Column(Modifier.fillMaxSize().background(JovixBg).padding(16.dp)) {
        Text("Notifications", fontWeight = FontWeight.Bold, color = JovixText)
        Spacer(Modifier.height(12.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(state.notifications) { n ->
                val actor = state.profiles.find { it.id == n.actorId }
                Row(Modifier.fillMaxWidth().background(JovixSurface).padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("@\${actor?.username ?: "user"} • \${n.type}", color = JovixText)
                    if (n.type == "follow_request") {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Button(onClick = { onAcceptFollow(n) }) { Text("Accept") }
                            OutlinedButton(onClick = { onDeclineFollow(n) }) { Text("Decline") }
                        }
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/StoryEditorScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import android.content.ContentValues
import android.graphics.Bitmap
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Color as AndroidColor
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import coil.compose.AsyncImage
import com.myzyra.jovix.data.ItunesMusicRepository
import com.myzyra.jovix.data.ItunesSong
import com.myzyra.jovix.data.JovixRepository
import com.myzyra.jovix.data.models.Post
import com.myzyra.jovix.data.models.Profile
import com.myzyra.jovix.data.models.Reel
import com.myzyra.jovix.data.models.Story
import com.myzyra.jovix.data.models.StoryReshareCard
import com.myzyra.jovix.ui.theme.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.time.Instant
import java.time.temporal.ChronoUnit
import kotlin.math.max
import kotlin.math.roundToInt

private data class PlacedStorySticker(
    val id: String,
    val kind: String,
    val label: String,
    val photoUri: Uri? = null,
    val xPct: Float = 50f,
    val yPct: Float = 55f
)

private data class StoryMusicTrimmerDraft(
    val title: String,
    val artist: String,
    val url: String? = null,
    val artworkUrl: String? = null,
    val audioUri: Uri? = null,
    val initialTotalDurationSec: Int = 30
)

private data class StoryTrackOption(
    val title: String,
    val artist: String,
    val url: String? = null,
    val artworkUrl: String? = null,
    val durationSec: Int = 30
)

private fun formatTrimmerTime(sec: Int): String {
    val safe = max(0, sec)
    return "\${safe / 60}:\${(safe % 60).toString().padStart(2, '0')}"
}

private fun generateMusicOnlyBackdropJpeg(): ByteArray {
    val bmp = Bitmap.createBitmap(720, 1280, Bitmap.Config.ARGB_8888)
    val canvas = AndroidCanvas(bmp)
    val paint = Paint().apply {
        shader = LinearGradient(
            0f, 0f, 720f, 1280f,
            intArrayOf(
                AndroidColor.parseColor("#1B1026"),
                AndroidColor.parseColor("#2B1328"),
                AndroidColor.parseColor("#0A0912")
            ),
            null,
            Shader.TileMode.CLAMP
        )
    }
    canvas.drawRect(0f, 0f, 720f, 1280f, paint)
    val out = ByteArrayOutputStream()
    bmp.compress(Bitmap.CompressFormat.JPEG, 88, out)
    bmp.recycle()
    return out.toByteArray()
}

@Composable
fun StoryEditorScreen(
    repo: JovixRepository,
    userId: String,
    profiles: List<Profile>,
    existingPosts: List<Post> = emptyList(),
    existingReels: List<Reel> = emptyList(),
    existingStories: List<Story> = emptyList(),
    initialReshare: StoryReshareCard? = null,
    onClose: () -> Unit,
    onPublished: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var mediaUri by remember { mutableStateOf<Uri?>(null) }
    var audioUri by remember { mutableStateOf<Uri?>(null) }
    var reshareItem by remember(initialReshare) { mutableStateOf(initialReshare) }
    var showCamera by remember { mutableStateOf(false) }
    var activeTool by remember { mutableStateOf<String?>(null) }
    var canvasSize by remember { mutableStateOf(IntSize.Zero) }

    // 5. Filters state (Normal, Warm, Cool, Vintage, Neon, Toxic Glitch, B&W)
    var filterName by remember { mutableStateOf("Normal") }

    // 4. Effects state
    var effectName by remember { mutableStateOf("None") }
    var effectDraft by remember { mutableStateOf("None") }
    var effectCategory by remember { mutableStateOf("For you") }

    // 1. Text Tool (Aa) state (positions stored as normalized 0..100 percentages)
    var textOverlay by remember { mutableStateOf("") }
    var fontStyle by remember { mutableStateOf("Poster") }
    var textColor by remember { mutableStateOf(Color.White) }
    var textSizeSp by remember { mutableFloatStateOf(26f) }
    var textBgEnabled by remember { mutableStateOf(true) }
    var textAlign by remember { mutableStateOf(TextAlign.Center) }
    var textPos by remember { mutableStateOf(Offset(50f, 40f)) }
    var textScale by remember { mutableFloatStateOf(1f) }

    // 2. Stickers & Location state (normalized 0..100 percentages)
    var stickerSearch by remember { mutableStateOf("") }
    var stickerText by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var locationPos by remember { mutableStateOf(Offset(30f, 82f)) }
    val placedStickers = remember { mutableStateListOf<PlacedStorySticker>() }

    // 3. Music state + Interactive Clip Trimmer draft
    var musicTab by remember { mutableStateOf("For you") }
    var musicSearch by remember { mutableStateOf("") }
    var musicName by remember { mutableStateOf("") }
    var musicArtist by remember { mutableStateOf("") }
    var musicUrlDraft by remember { mutableStateOf<String?>(null) }
    var musicDisplayMode by remember { mutableStateOf("sticker") }
    var musicStickerStyle by remember { mutableStateOf("cover_card") }
    var musicStartSec by remember { mutableIntStateOf(0) }
    var musicDurationSec by remember { mutableIntStateOf(15) }
    var trimmerDraft by remember { mutableStateOf<StoryMusicTrimmerDraft?>(null) }
    val savedTracks = remember { mutableStateListOf<String>() }
    var musicPos by remember { mutableStateOf(Offset(50f, 74f)) }

    var caption by remember { mutableStateOf("") }
    var mentionQuery by remember { mutableStateOf("") }
    val selectedMentions = remember { mutableStateListOf<String>() }
    var mentionPos by remember { mutableStateOf(Offset(70f, 82f)) }

    val vinylTransition = rememberInfiniteTransition(label = "editorVinyl")
    val vinylAngle by vinylTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 8500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "editorVinylAngle"
    )

    // Freehand drawing
    val drawPaths = remember { mutableStateListOf<Pair<Path, Color>>() }
    var currentPath by remember { mutableStateOf<Path?>(null) }
    var brushColor by remember { mutableStateOf(JovixPink) }
    var uploading by remember { mutableStateOf(false) }

    val mediaPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri -> mediaUri = uri }

    val overlayPhotoPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            placedStickers.add(
                PlacedStorySticker(
                    id = "photo_\${System.currentTimeMillis()}",
                    kind = "photo",
                    label = "Photo",
                    photoUri = uri
                )
            )
            activeTool = null
        }
    }

    val audioPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            trimmerDraft = StoryMusicTrimmerDraft(
                title = musicName.ifBlank { "Original audio" },
                artist = musicArtist.ifBlank { "Device storage" },
                url = null,
                audioUri = uri
            )
        }
    }

    val fontFamilyFor: (String) -> FontFamily = { style ->
        when (style) {
            "Signature" -> FontFamily.Cursive
            "Editor" -> FontFamily.Serif
            "Poster" -> FontFamily.SansSerif
            "Bubble" -> FontFamily.Monospace
            else -> FontFamily.Default
        }
    }

    var itunesSongs by remember { mutableStateOf<List<ItunesSong>>(emptyList()) }
    var loadingItunes by remember { mutableStateOf(false) }

    LaunchedEffect(activeTool, musicTab, musicSearch) {
        if (activeTool != "music" || musicTab == "Original audio" || musicTab == "Saved") return@LaunchedEffect
        if (musicSearch.isNotBlank()) delay(280L)
        loadingItunes = true
        val query = musicSearch.trim().ifBlank {
            if (musicTab == "Trending") "hindi punjabi pop hits" else ""
        }
        itunesSongs = ItunesMusicRepository.searchSongs(query, 25)
        loadingItunes = false
    }

    val liveTracks = remember(itunesSongs, existingPosts, existingReels, existingStories) {
        val map = linkedMapOf<String, StoryTrackOption>()
        itunesSongs.forEach { song ->
            val key = "\${song.title.lowercase()} - \${song.artist.lowercase()}"
            map[key] = StoryTrackOption(song.title, song.artist, song.previewUrl, song.artworkUrl, song.durationSec)
        }
        fun add(rawName: String?, rawUrl: String?) {
            val clean = rawName?.trim()?.takeIf { it.isNotBlank() } ?: return
            if (rawUrl.isNullOrBlank()) return
            val parts = clean.split(" - ")
            val title = parts.firstOrNull()?.trim().orEmpty()
            val artist = if (parts.size > 1) parts.drop(1).joinToString(" - ").trim() else "Original audio"
            val key = clean.lowercase()
            if (!map.containsKey(key)) map[key] = StoryTrackOption(title, artist, rawUrl)
        }
        existingPosts.forEach { add(it.musicName, it.musicUrl) }
        existingReels.forEach { add(it.audioName, it.musicUrl) }
        existingStories.forEach { add(it.musicName, it.musicUrl) }
        map.values.toList()
    }

    fun saveToGallery() {
        val src = mediaUri ?: return
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, "jovix_story_\${System.currentTimeMillis()}.jpg")
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
        }
        val dst = context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
        if (dst != null) {
            context.contentResolver.openInputStream(src)?.use { input ->
                context.contentResolver.openOutputStream(dst)?.use { output ->
                    input.copyTo(output)
                }
            }
        }
    }

    fun publishStory(audience: String) {
        val activeReshare = reshareItem?.takeIf { mediaUri == null }
        val isMusicOnly = mediaUri == null && activeReshare == null && musicName.isNotBlank()
        if (mediaUri == null && activeReshare == null && !isMusicOnly) return
        uploading = true
        scope.launch {
            runCatching {
                val (uploadedUrl, isVideo) = if (activeReshare != null) {
                    activeReshare.mediaUrl to (activeReshare.mediaType == "video")
                } else if (isMusicOnly) {
                    repo.uploadToMedia(generateMusicOnlyBackdropJpeg(), "stories", "jpg") to false
                } else {
                    val uri = mediaUri!!
                    val b = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                        ?: error("Cannot read selected media")
                    val mime = context.contentResolver.getType(uri).orEmpty()
                    val v = mime.startsWith("video/")
                    repo.uploadToMedia(b, "stories", if (v) "mp4" else "jpg") to v
                }
                val musicUrl = audioUri?.let { aUri ->
                    val aBytes = context.contentResolver.openInputStream(aUri)?.use { it.readBytes() }
                    aBytes?.let { repo.uploadToMedia(it, "audio", "mp3") }
                } ?: musicUrlDraft
                val resolvedMode = if (isMusicOnly) "vinyl_only"
                    else if (musicStickerStyle == "hidden" || musicDisplayMode == "hidden") "hidden"
                    else "sticker"
                val fullMusicName = if (musicName.isBlank()) null
                else if (musicArtist.isNotBlank() && musicArtist != "Original audio" && !musicName.contains(" - ")) "\$musicName - \$musicArtist"
                else musicName

                val overlaysJson = JSONObject().apply {
                    put("musicMode", resolvedMode)
                    put("musicStickerStyle", if (isMusicOnly) "vinyl_only" else musicStickerStyle)
                    put("musicStartSec", musicStartSec)
                    put("musicDurationSec", musicDurationSec)
                    if (textOverlay.isNotBlank()) {
                        put("text", JSONObject().apply {
                            put("x", textPos.x.toDouble())
                            put("y", textPos.y.toDouble())
                            put("scale", textScale.toDouble())
                            put("fontStyle", fontStyle)
                            put("bg", textBgEnabled)
                            put("size", textSizeSp.toDouble())
                        })
                    }
                    if (fullMusicName != null) {
                        put("music", JSONObject().apply {
                            put("x", musicPos.x.toDouble())
                            put("y", musicPos.y.toDouble())
                        })
                    }
                    if (location.isNotBlank()) {
                        put("location", JSONObject().apply {
                            put("x", locationPos.x.toDouble())
                            put("y", locationPos.y.toDouble())
                        })
                    }
                    if (selectedMentions.isNotEmpty()) {
                        put("mention", JSONObject().apply {
                            put("x", mentionPos.x.toDouble())
                            put("y", mentionPos.y.toDouble())
                        })
                    }
                    val stArr = JSONArray()
                    placedStickers.filter { it.kind != "photo" }.forEach { st ->
                        stArr.put(JSONObject().apply {
                            put("id", st.id)
                            put("kind", st.kind)
                            put("label", st.label)
                            put("x", st.xPct.toDouble())
                            put("y", st.yPct.toDouble())
                        })
                    }
                    if (stArr.length() > 0) put("placedStickers", stArr)
                    if (activeReshare != null) {
                        put("sharedItem", JSONObject().apply {
                            put("kind", activeReshare.kind)
                            put("id", activeReshare.id)
                            put("mediaUrl", activeReshare.mediaUrl)
                            put("mediaType", activeReshare.mediaType)
                            put("creatorUsername", activeReshare.creatorUsername)
                            activeReshare.creatorAvatarUrl?.let { put("creatorAvatarUrl", it) }
                            activeReshare.caption?.let { put("caption", it) }
                        })
                    }
                }.toString()

                repo.createStory(
                    Story(
                        userId = userId,
                        mediaUrl = uploadedUrl,
                        mediaType = if (isVideo) "video" else "image",
                        filterName = filterName,
                        musicName = fullMusicName,
                        musicUrl = musicUrl,
                        mentions = selectedMentions.toList().ifEmpty { null },
                        textOverlay = textOverlay.ifBlank { null },
                        stickerText = stickerText.ifBlank {
                            placedStickers.firstOrNull { it.kind != "photo" }?.label
                        },
                        location = location.ifBlank { null },
                        caption = caption.ifBlank { null },
                        audience = audience,
                        overlaysJson = overlaysJson,
                        expiresAt = Instant.now().plus(24, ChronoUnit.HOURS).toString()
                    )
                )
            }.onSuccess { onPublished() }
            uploading = false
        }
    }

    val appliedColorFilter = colorFilterForEffect(if (activeTool == "effects") effectDraft else effectName)
        ?: colorFilterForPreset(filterName)

    trimmerDraft?.let { draft ->
        StoryMusicTrimmerOverlay(
            draft = draft,
            mediaUri = mediaUri,
            appliedColorFilter = appliedColorFilter,
            initialStyle = if (mediaUri == null) "vinyl_only" else musicStickerStyle,
            initialStartSec = musicStartSec,
            initialDurationSec = musicDurationSec,
            onCancel = { trimmerDraft = null },
            onDone = { style, startSec, durationSec ->
                musicName = draft.title
                musicArtist = draft.artist
                musicUrlDraft = draft.url
                if (draft.audioUri != null) audioUri = draft.audioUri
                musicStickerStyle = if (mediaUri == null && style == "vinyl_only") "vinyl_only" else style
                musicDisplayMode = if (style == "hidden") "hidden" else "sticker"
                musicStartSec = startSec
                musicDurationSec = durationSec
                trimmerDraft = null
                activeTool = null
            }
        )
        return
    }

    if (showCamera) {
        CameraCaptureScreen(
            videoOnly = false,
            onClose = { showCamera = false },
            onCaptured = { uri, _ ->
                reshareItem = null
                mediaUri = uri
                showCamera = false
            }
        )
        return
    }

    Column(Modifier.fillMaxSize().background(JovixBg)) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(Color.Black)
                .onSizeChanged { canvasSize = it }
                .clickable(enabled = mediaUri == null && reshareItem == null && musicName.isBlank()) {
                    mediaPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                }
        ) {
            val activeResharePreview = reshareItem?.takeIf { mediaUri == null }
            if (mediaUri != null) {
                AsyncImage(
                    model = mediaUri,
                    contentDescription = "Story preview",
                    colorFilter = appliedColorFilter,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            } else if (activeResharePreview != null) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.linearGradient(
                                colors = listOf(Color(0xFF1F1326), Color(0xFF0E0E15), Color(0xFF1B102E))
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Surface(
                        color = JovixSurface,
                        shape = RoundedCornerShape(18.dp),
                        modifier = Modifier
                            .fillMaxWidth(0.74f)
                            .border(1.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(18.dp))
                    ) {
                        Column {
                            Box(modifier = Modifier.fillMaxWidth().aspectRatio(0.8f).background(Color.Black)) {
                                AsyncImage(
                                    model = activeResharePreview.mediaUrl,
                                    contentDescription = activeResharePreview.creatorUsername,
                                    colorFilter = appliedColorFilter,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                                Surface(
                                    color = Color.Black.copy(alpha = 0.65f),
                                    shape = RoundedCornerShape(20.dp),
                                    modifier = Modifier.align(Alignment.TopStart).padding(10.dp)
                                ) {
                                    Text(
                                        text = "@\${activeResharePreview.creatorUsername}",
                                        color = Color.White,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = activeResharePreview.caption ?: "Shared \${activeResharePreview.kind}",
                                    color = JovixText,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                TextButton(onClick = { reshareItem = null }) {
                                    Text("Remove", color = Color(0xFFEF4444), fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            } else if (musicName.isNotBlank()) {
                // Music-only story (NO photo/video): blurred gradient backdrop + spinning vinyl disc
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.linearGradient(
                                colors = listOf(Color(0xFF1B1026), Color(0xFF2B1328), Color(0xFF0A0912))
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier
                                .size(204.dp)
                                .graphicsLayer { rotationZ = vinylAngle }
                                .clip(CircleShape)
                                .background(Color(0xFF09090D))
                                .border(6.dp, Color.White.copy(alpha = 0.12f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(144.dp)
                                    .border(1.dp, Color.White.copy(alpha = 0.12f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(64.dp)
                                        .clip(CircleShape)
                                        .background(JovixGradientBrush),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(14.dp)
                                            .clip(CircleShape)
                                            .background(Color(0xFF09090D))
                                    )
                                }
                            }
                        }
                        Spacer(Modifier.height(18.dp))
                        Text(musicName.substringBefore(" - "), color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                        Text(musicArtist.ifBlank { "Original audio" }, color = Color.White.copy(alpha = 0.72f), fontSize = 12.sp)
                        Spacer(Modifier.height(14.dp))
                        OutlinedButton(onClick = {
                            mediaPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                        }) { Text("Add photo or video background", color = Color.White, fontSize = 11.sp) }
                    }
                }
            } else {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(Icons.Default.AddPhotoAlternate, null, tint = JovixPink, modifier = Modifier.size(48.dp))
                    Spacer(Modifier.height(8.dp))
                    Text("Capture or pick media for your story", color = JovixText, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { showCamera = true },
                            colors = ButtonDefaults.buttonColors(containerColor = JovixPink)
                        ) {
                            Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Camera", fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(onClick = {
                            mediaPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                        }) { Text("Gallery", color = Color.White) }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text("Or open Music for a vinyl-only story", color = JovixMuted, fontSize = 11.sp)
                }
            }

            // Freehand drawing canvas
            Canvas(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(activeTool, brushColor) {
                        if (activeTool == "draw") {
                            detectDragGestures(
                                onDragStart = { start ->
                                    val p = Path().apply { moveTo(start.x, start.y) }
                                    currentPath = p
                                    drawPaths.add(p to brushColor)
                                },
                                onDrag = { change, _ ->
                                    currentPath?.lineTo(change.position.x, change.position.y)
                                }
                            )
                        }
                    }
            ) {
                drawPaths.forEach { (path, color) ->
                    drawPath(
                        path = path,
                        color = color,
                        style = Stroke(width = 10f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                    )
                }
            }

            // Draggable & Pinch-to-Zoom Text Overlay (normalized 0..100 coordinates)
            if (textOverlay.isNotBlank()) {
                var itemSize by remember { mutableStateOf(IntSize.Zero) }
                Box(
                    modifier = Modifier
                        .onSizeChanged { itemSize = it }
                        .offset {
                            IntOffset(
                                (canvasSize.width * (textPos.x / 100f) - itemSize.width / 2f).roundToInt(),
                                (canvasSize.height * (textPos.y / 100f) - itemSize.height / 2f).roundToInt()
                            )
                        }
                        .graphicsLayer(scaleX = textScale, scaleY = textScale)
                        .pointerInput(Unit) {
                            detectTransformGestures { _, pan, zoom, _ ->
                                val dx = if (canvasSize.width > 0) (pan.x / canvasSize.width) * 100f else 0f
                                val dy = if (canvasSize.height > 0) (pan.y / canvasSize.height) * 100f else 0f
                                textPos = Offset(
                                    (textPos.x + dx).coerceIn(6f, 94f),
                                    (textPos.y + dy).coerceIn(8f, 92f)
                                )
                                textScale = (textScale * zoom).coerceIn(0.6f, 2.6f)
                            }
                        }
                        .background(
                            if (textBgEnabled) Color.Black.copy(alpha = 0.55f) else Color.Transparent,
                            RoundedCornerShape(14.dp)
                        )
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Text(
                        text = textOverlay,
                        color = textColor,
                        fontSize = textSizeSp.sp,
                        fontFamily = fontFamilyFor(fontStyle),
                        textAlign = textAlign,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            // Draggable Placed Stickers
            placedStickers.forEachIndexed { idx, st ->
                var itemSize by remember(st.id) { mutableStateOf(IntSize.Zero) }
                Box(
                    modifier = Modifier
                        .onSizeChanged { itemSize = it }
                        .offset {
                            IntOffset(
                                (canvasSize.width * (st.xPct / 100f) - itemSize.width / 2f).roundToInt(),
                                (canvasSize.height * (st.yPct / 100f) - itemSize.height / 2f).roundToInt()
                            )
                        }
                        .pointerInput(st.id) {
                            detectDragGestures { _, drag ->
                                val current = placedStickers.getOrNull(idx) ?: return@detectDragGestures
                                val dx = if (canvasSize.width > 0) (drag.x / canvasSize.width) * 100f else 0f
                                val dy = if (canvasSize.height > 0) (drag.y / canvasSize.height) * 100f else 0f
                                placedStickers[idx] = current.copy(
                                    xPct = (current.xPct + dx).coerceIn(6f, 94f),
                                    yPct = (current.yPct + dy).coerceIn(8f, 92f)
                                )
                            }
                        }
                ) {
                    if (st.kind == "photo" && st.photoUri != null) {
                        AsyncImage(
                            model = st.photoUri,
                            contentDescription = "Overlay photo",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(width = 110.dp, height = 140.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .border(2.dp, Color.White, RoundedCornerShape(16.dp))
                        )
                    } else if (st.kind == "emoji") {
                        Text(st.label, fontSize = 44.sp)
                    } else {
                        Surface(
                            color = if (st.kind == "gif_pack") Color.Transparent else Color.White,
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Text(
                                st.label,
                                color = if (st.kind == "gif_pack") Color.White else Color.Black,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                modifier = (if (st.kind == "gif_pack") Modifier.background(JovixGradientBrush) else Modifier)
                                    .padding(horizontal = 12.dp, vertical = 7.dp)
                            )
                        }
                    }
                }
            }

            // Compact Draggable Music Sticker — Cover Card or Text Badge (NO vinyl on photo/video)
            if (mediaUri != null && musicName.isNotBlank() && musicDisplayMode == "sticker" && musicStickerStyle != "hidden") {
                var itemSize by remember { mutableStateOf(IntSize.Zero) }
                Box(
                    modifier = Modifier
                        .onSizeChanged { itemSize = it }
                        .offset {
                            IntOffset(
                                (canvasSize.width * (musicPos.x / 100f) - itemSize.width / 2f).roundToInt(),
                                (canvasSize.height * (musicPos.y / 100f) - itemSize.height / 2f).roundToInt()
                            )
                        }
                        .pointerInput(Unit) {
                            detectDragGestures { _, drag ->
                                val dx = if (canvasSize.width > 0) (drag.x / canvasSize.width) * 100f else 0f
                                val dy = if (canvasSize.height > 0) (drag.y / canvasSize.height) * 100f else 0f
                                musicPos = Offset(
                                    (musicPos.x + dx).coerceIn(6f, 94f),
                                    (musicPos.y + dy).coerceIn(8f, 92f)
                                )
                            }
                        }
                ) {
                    if (musicStickerStyle == "text_badge") {
                        Surface(
                            color = Color.Black.copy(alpha = 0.65f),
                            shape = RoundedCornerShape(24.dp),
                            modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(24.dp))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(Icons.Default.MusicNote, null, tint = Color(0xFFFACC15), modifier = Modifier.size(15.dp))
                                Text(musicName.substringBefore(" - "), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("· \${musicArtist.ifBlank { "Original audio" }}", color = Color.White.copy(alpha = 0.7f), fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    } else {
                        Surface(color = Color.White, shape = RoundedCornerShape(16.dp)) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(30.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(JovixGradientBrush),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(Icons.Default.MusicNote, null, tint = Color.White, modifier = Modifier.size(16.dp))
                                }
                                Column {
                                    Text(musicName.substringBefore(" - "), color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(musicArtist.ifBlank { "Original audio" }, color = Color.DarkGray, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            }
                        }
                    }
                }
            }

            // Subtle pill indicating hidden background audio mode in editor
            if (mediaUri != null && musicName.isNotBlank() && musicDisplayMode == "hidden") {
                Surface(
                    color = Color.Black.copy(alpha = 0.55f),
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier.align(Alignment.TopStart).padding(top = 60.dp, start = 14.dp)
                ) {
                    Text(
                        "Audio only · Sticker hidden",
                        color = Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }

            // Freely Draggable Location Chip
            if (location.isNotBlank()) {
                var itemSize by remember { mutableStateOf(IntSize.Zero) }
                Surface(
                    color = Color.White,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .onSizeChanged { itemSize = it }
                        .offset {
                            IntOffset(
                                (canvasSize.width * (locationPos.x / 100f) - itemSize.width / 2f).roundToInt(),
                                (canvasSize.height * (locationPos.y / 100f) - itemSize.height / 2f).roundToInt()
                            )
                        }
                        .pointerInput(Unit) {
                            detectDragGestures { _, drag ->
                                val dx = if (canvasSize.width > 0) (drag.x / canvasSize.width) * 100f else 0f
                                val dy = if (canvasSize.height > 0) (drag.y / canvasSize.height) * 100f else 0f
                                locationPos = Offset(
                                    (locationPos.x + dx).coerceIn(6f, 94f),
                                    (locationPos.y + dy).coerceIn(8f, 92f)
                                )
                            }
                        }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Default.LocationOn, null, tint = JovixPink, modifier = Modifier.size(14.dp))
                        Text(location, color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }

            // Freely Draggable Mention Chips
            if (selectedMentions.isNotEmpty()) {
                var itemSize by remember { mutableStateOf(IntSize.Zero) }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier
                        .onSizeChanged { itemSize = it }
                        .offset {
                            IntOffset(
                                (canvasSize.width * (mentionPos.x / 100f) - itemSize.width / 2f).roundToInt(),
                                (canvasSize.height * (mentionPos.y / 100f) - itemSize.height / 2f).roundToInt()
                            )
                        }
                        .pointerInput(Unit) {
                            detectDragGestures { _, drag ->
                                val dx = if (canvasSize.width > 0) (drag.x / canvasSize.width) * 100f else 0f
                                val dy = if (canvasSize.height > 0) (drag.y / canvasSize.height) * 100f else 0f
                                mentionPos = Offset(
                                    (mentionPos.x + dx).coerceIn(6f, 94f),
                                    (mentionPos.y + dy).coerceIn(8f, 92f)
                                )
                            }
                        }
                ) {
                    selectedMentions.forEach { uname ->
                        Text(
                            text = "@\$uname",
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier
                                .background(Color.Black.copy(alpha = 0.58f), RoundedCornerShape(10.dp))
                                .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            // Top Bar per Active Tool
            if (activeTool == "effects") {
                Row(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = { effectDraft = effectName; activeTool = null }) {
                        Text("Cancel", color = Color.White)
                    }
                    Text("Effects", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    TextButton(onClick = { effectName = effectDraft; activeTool = null }) {
                        Text("Done", color = JovixPink, fontWeight = FontWeight.Bold)
                    }
                }
            } else if (activeTool == "text" || activeTool == "filters") {
                Row(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (activeTool == "text") {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            IconButton(
                                onClick = {
                                    textAlign = when (textAlign) {
                                        TextAlign.Center -> TextAlign.Left
                                        TextAlign.Left -> TextAlign.Right
                                        else -> TextAlign.Center
                                    }
                                },
                                modifier = Modifier.size(36.dp).background(Color.Black.copy(alpha = 0.5f), CircleShape)
                            ) { Icon(Icons.Default.FormatAlignCenter, null, tint = Color.White) }
                            IconButton(
                                onClick = { textBgEnabled = !textBgEnabled },
                                modifier = Modifier.size(36.dp).background(if (textBgEnabled) Color.White else Color.Black.copy(alpha = 0.5f), CircleShape)
                            ) { Text("A", color = if (textBgEnabled) Color.Black else Color.White, fontWeight = FontWeight.Bold) }
                        }
                    } else {
                        Text("Filters", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    }
                    Button(
                        onClick = { activeTool = null },
                        colors = ButtonDefaults.buttonColors(containerColor = Color.White),
                        shape = RoundedCornerShape(20.dp),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp)
                    ) { Text("Done", color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
                }
            } else {
                IconButton(
                    onClick = onClose,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(12.dp)
                        .background(Color.Black.copy(alpha = 0.5f), CircleShape)
                ) { Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White) }

                Column(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(top = 12.dp, end = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        "text" to Icons.Default.Title,
                        "stickers" to Icons.Default.EmojiEmotions,
                        "music" to Icons.Default.MusicNote,
                        "effects" to Icons.Default.AutoAwesome,
                        "filters" to Icons.Default.Tune,
                        "mention" to Icons.Default.AlternateEmail,
                        "draw" to Icons.Default.Brush
                    ).forEach { (id, icon) ->
                        IconButton(
                            onClick = {
                                if (id == "effects") effectDraft = effectName
                                activeTool = if (activeTool == id) null else id
                            },
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(if (activeTool == id) JovixPink else Color.Black.copy(alpha = 0.5f))
                        ) { Icon(icon, contentDescription = id, tint = Color.White) }
                    }
                    IconButton(
                        onClick = { saveToGallery() },
                        modifier = Modifier.size(40.dp).clip(CircleShape).background(Color.Black.copy(alpha = 0.5f))
                    ) { Icon(Icons.Default.Download, contentDescription = "Save", tint = Color.White) }
                }
            }

            // Left-side vertical font-size slider during Text Tool
            if (activeTool == "text") {
                Slider(
                    value = textSizeSp,
                    onValueChange = { textSizeSp = it },
                    valueRange = 16f..54f,
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .width(160.dp)
                        .rotate(-90f)
                        .offset(y = (-54).dp)
                )
            }

            // Bottom Tool Sheets
            when (activeTool) {
                "text" -> Column(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(Color.Black.copy(alpha = 0.88f))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = textOverlay,
                        onValueChange = { textOverlay = it },
                        placeholder = { Text("Start typing...") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AssistChip(onClick = { activeTool = "mention" }, label = { Text("@ Mention") })
                        AssistChip(onClick = { activeTool = "stickers" }, label = { Text("Location") })
                    }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(listOf("Signature", "Editor", "Poster", "Bubble", "Deco")) { style ->
                            FilterChip(selected = fontStyle == style, onClick = { fontStyle = style }, label = { Text(style) })
                        }
                    }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(listOf(Color.White, Color.Black, JovixOrange, JovixPink, JovixPurple, Color(0xFF38BDF8), Color(0xFF22C55E), Color(0xFFFACC15))) { c ->
                            Box(
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(c)
                                    .border(if (textColor == c) 2.dp else 1.dp, Color.White, CircleShape)
                                    .clickable { textColor = c }
                            )
                        }
                    }
                }

                "stickers" -> Column(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .fillMaxHeight(0.58f)
                        .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                        .background(JovixSurface.copy(alpha = 0.97f))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedTextField(
                        value = stickerSearch,
                        onValueChange = { stickerSearch = it },
                        placeholder = { Text("Search stickers") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    val chips = listOf("Location", "@mention", "Music", "Add Yours", "Frames", "Photo", "Questions", "Poll", "Link", "#hashtag", "Countdown")
                        .filter { stickerSearch.isBlank() || it.contains(stickerSearch, true) }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(chips) { label ->
                            Button(
                                onClick = {
                                    when (label) {
                                        "@mention" -> activeTool = "mention"
                                        "Music" -> activeTool = "music"
                                        "Photo" -> overlayPhotoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                                        else -> {
                                            stickerText = label
                                            placedStickers.add(PlacedStorySticker("st_\${System.currentTimeMillis()}", "badge", if (label == "Poll") "Poll: Yes / No" else label))
                                            activeTool = null
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Color.White),
                                shape = RoundedCornerShape(24.dp)
                            ) { Text(label, color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
                        }
                    }
                    OutlinedTextField(value = location, onValueChange = { location = it }, label = { Text("Location tag") }, modifier = Modifier.fillMaxWidth())
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(listOf("ON REPEAT", "VIBE CHECK", "GOLDEN HOUR", "NEW DROP", "LATE NIGHT")) { gif ->
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(JovixGradientBrush)
                                    .clickable {
                                        stickerText = gif
                                        placedStickers.add(PlacedStorySticker("gif_\${System.currentTimeMillis()}", "gif_pack", gif))
                                        activeTool = null
                                    }
                                    .padding(horizontal = 12.dp, vertical = 8.dp)
                            ) { Text(gif, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp) }
                        }
                    }
                }

                "music" -> Column(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .fillMaxHeight(0.58f)
                        .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                        .background(JovixSurface.copy(alpha = 0.97f))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedTextField(
                        value = musicSearch,
                        onValueChange = { musicSearch = it },
                        placeholder = { Text("Search music") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(listOf("For you", "Trending", "Saved", "Original audio")) { t ->
                            FilterChip(selected = musicTab == t, onClick = { musicTab = t }, label = { Text(t) })
                        }
                    }
                    // Display mode selector: Sticker Badge vs Audio Only (Hidden Sticker)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        FilterChip(
                            selected = musicDisplayMode == "sticker",
                            onClick = { musicDisplayMode = "sticker" },
                            label = { Text("Sticker Badge", fontSize = 11.sp) },
                            modifier = Modifier.weight(1f)
                        )
                        FilterChip(
                            selected = musicDisplayMode == "hidden",
                            onClick = { musicDisplayMode = "hidden" },
                            label = { Text("Audio Only (Hidden Sticker)", fontSize = 11.sp) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (musicTab == "Original audio") {
                        OutlinedButton(onClick = { audioPicker.launch("audio/*") }, modifier = Modifier.fillMaxWidth()) {
                            Text(if (audioUri != null) "Audio selected — tap to change" else "Pick audio from device storage")
                        }
                        OutlinedTextField(value = musicName, onValueChange = { musicName = it }, label = { Text("Track title") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = musicArtist, onValueChange = { musicArtist = it }, label = { Text("Artist name") }, modifier = Modifier.fillMaxWidth())
                        Button(
                            onClick = {
                                if (musicName.isNotBlank()) {
                                    trimmerDraft = StoryMusicTrimmerDraft(
                                        title = musicName.trim(),
                                        artist = musicArtist.ifBlank { "Original audio" },
                                        url = musicUrlDraft,
                                        audioUri = audioUri
                                    )
                                }
                            },
                            enabled = musicName.isNotBlank(),
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Trim & Style Clip") }
                    } else {
                        // Separate top option for Original Audio upload
                        OutlinedButton(
                            onClick = { musicTab = "Original audio" },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.MusicNote, null, tint = JovixPink, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Original audio — upload from device", color = JovixText, fontSize = 12.sp)
                        }
                        val shown = if (musicTab == "Saved") {
                            liveTracks.filter { savedTracks.contains(it.title) }
                        } else {
                            liveTracks
                        }
                        if (loadingItunes) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 22.dp),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = JovixPink)
                                Spacer(Modifier.width(8.dp))
                                Text("Loading real songs...", color = JovixMuted, fontSize = 12.sp)
                            }
                        } else if (shown.isEmpty()) {
                            Text(
                                if (musicTab == "Saved") "No saved songs yet." else "No matching songs found. Try another search.",
                                color = JovixMuted,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(vertical = 12.dp)
                            )
                        } else {
                            LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.weight(1f)) {
                                items(shown) { track ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(12.dp))
                                            .clickable {
                                                trimmerDraft = StoryMusicTrimmerDraft(
                                                    title = track.title,
                                                    artist = track.artist,
                                                    url = track.url,
                                                    artworkUrl = track.artworkUrl,
                                                    audioUri = null,
                                                    initialTotalDurationSec = track.durationSec
                                                )
                                            }
                                            .padding(10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            modifier = Modifier.weight(1f),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            if (!track.artworkUrl.isNullOrBlank()) {
                                                AsyncImage(
                                                    model = track.artworkUrl,
                                                    contentDescription = track.title,
                                                    contentScale = ContentScale.Crop,
                                                    modifier = Modifier.size(42.dp).clip(RoundedCornerShape(8.dp))
                                                )
                                            } else {
                                                Box(
                                                    modifier = Modifier.size(42.dp).clip(RoundedCornerShape(8.dp)).background(JovixGradientBrush),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Icon(Icons.Default.MusicNote, null, tint = Color.White, modifier = Modifier.size(18.dp))
                                                }
                                            }
                                            Column(Modifier.weight(1f)) {
                                                Text(track.title, color = JovixText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                Text(track.artist, color = JovixMuted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                        }
                                        IconButton(onClick = {
                                            if (savedTracks.contains(track.title)) savedTracks.remove(track.title) else savedTracks.add(track.title)
                                        }) {
                                            Icon(
                                                if (savedTracks.contains(track.title)) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                                contentDescription = "Save track",
                                                tint = JovixPink
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                "effects" -> Column(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                        .background(JovixSurface.copy(alpha = 0.96f))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(listOf("For you", "Spotlight", "Film Effect")) { cat ->
                            FilterChip(selected = effectCategory == cat, onClick = { effectCategory = cat }, label = { Text(cat) })
                        }
                    }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(listOf("None", "Super HD", "Hyperscape Aura", "Flame Edge", "Sketch")) { card ->
                            Surface(
                                color = if (effectDraft == card) Color(0xFF28162C) else JovixElevated,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .width(116.dp)
                                    .clickable { effectDraft = card }
                                    .border(1.dp, if (effectDraft == card) JovixPink else JovixBorder, RoundedCornerShape(16.dp))
                            ) {
                                Column(Modifier.padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Box(Modifier.size(44.dp).clip(RoundedCornerShape(12.dp)).background(JovixGradientBrush))
                                    Spacer(Modifier.height(6.dp))
                                    Text(card, color = JovixText, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }

                "filters" -> LazyRow(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.9f))))
                        .padding(horizontal = 14.dp, vertical = 18.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(FilterNames) { preset ->
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.clickable { filterName = preset }
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(56.dp)
                                    .clip(CircleShape)
                                    .border(2.dp, if (filterName == preset) Color.White else Color.White.copy(alpha = 0.3f), CircleShape)
                                    .padding(3.dp)
                                    .clip(CircleShape)
                                    .background(JovixSurface)
                            ) {
                                if (mediaUri != null) {
                                    AsyncImage(
                                        model = mediaUri,
                                        contentDescription = preset,
                                        colorFilter = colorFilterForPreset(preset),
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(preset, color = if (filterName == preset) Color.White else JovixMuted, fontSize = 11.sp)
                        }
                    }
                }

                "mention" -> Column(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(JovixSurface.copy(alpha = 0.95f), RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(value = mentionQuery, onValueChange = { mentionQuery = it }, label = { Text("Search @username") }, modifier = Modifier.fillMaxWidth())
                    profiles.filter { mentionQuery.isBlank() || it.username.contains(mentionQuery, true) }.take(6).forEach { p ->
                        TextButton(onClick = { if (!selectedMentions.contains(p.username)) selectedMentions.add(p.username); activeTool = null }) {
                            Text("@\${p.username}", color = JovixPink)
                        }
                    }
                }

                "draw" -> Row(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(JovixSurface.copy(alpha = 0.95f))
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    listOf(JovixPink, JovixOrange, JovixPurple, Color.White, Color(0xFF22C55E)).forEach { c ->
                        Box(Modifier.size(30.dp).clip(CircleShape).background(c).clickable { brushColor = c })
                    }
                    TextButton(onClick = { drawPaths.clear() }) { Text("Clear", color = JovixMuted) }
                }
            }
        }

        // Bottom Caption + Your Story / Close Friends Pills
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF07070A))
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            OutlinedTextField(
                value = caption,
                onValueChange = { caption = it },
                placeholder = { Text("Add a caption...") },
                shape = RoundedCornerShape(24.dp),
                modifier = Modifier.fillMaxWidth()
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = { publishStory("public") },
                    enabled = (mediaUri != null || reshareItem != null || musicName.isNotBlank()) && !uploading,
                    shape = RoundedCornerShape(24.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = JovixElevated),
                    modifier = Modifier.weight(1f).height(46.dp)
                ) { Text("Your story", color = Color.White, fontWeight = FontWeight.SemiBold) }
                Button(
                    onClick = { publishStory("close_friends") },
                    enabled = (mediaUri != null || reshareItem != null || musicName.isNotBlank()) && !uploading,
                    shape = RoundedCornerShape(24.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF142A1B)),
                    modifier = Modifier.weight(1f).height(46.dp)
                ) {
                    Icon(Icons.Default.Star, contentDescription = null, tint = Color(0xFF22C55E), modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Close Friends", color = Color.White, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun StoryMusicTrimmerOverlay(
    draft: StoryMusicTrimmerDraft,
    mediaUri: Uri?,
    appliedColorFilter: androidx.compose.ui.graphics.ColorFilter?,
    initialStyle: String,
    initialStartSec: Int,
    initialDurationSec: Int,
    onCancel: () -> Unit,
    onDone: (style: String, startSec: Int, durationSec: Int) -> Unit
) {
    val context = LocalContext.current
    val hasMedia = mediaUri != null
    val initialResolvedStyle = remember(hasMedia, initialStyle) {
        when {
            !hasMedia -> "vinyl_only"
            initialStyle == "cover_card" || initialStyle == "text_badge" || initialStyle == "hidden" -> initialStyle
            else -> "cover_card"
        }
    }

    var stickerStyle by remember { mutableStateOf(initialResolvedStyle) }
    var durationSec by remember { mutableIntStateOf(if (initialDurationSec == 30) 30 else 15) }
    var totalDurationSec by remember(draft.url, draft.audioUri) { mutableIntStateOf(max(15, draft.initialTotalDurationSec)) }
    var startSec by remember { mutableIntStateOf(max(0, initialStartSec)) }
    var dragStartSec by remember { mutableFloatStateOf(max(0, initialStartSec).toFloat()) }
    var isDragging by remember { mutableStateOf(false) }
    var isPlaying by remember { mutableStateOf(true) }
    var trackWidthPx by remember { mutableIntStateOf(1) }

    val waveBars = remember {
        listOf(
            0.28f, 0.54f, 0.42f, 0.76f, 0.58f, 0.92f, 0.46f, 0.68f, 0.86f, 0.36f, 0.64f, 0.98f,
            0.52f, 0.40f, 0.74f, 0.90f, 0.48f, 0.62f, 0.88f, 0.38f, 0.72f, 0.56f, 0.84f, 0.44f,
            0.66f, 0.94f, 0.50f, 0.34f, 0.70f, 0.86f, 0.46f, 0.58f, 0.80f, 0.42f, 0.92f, 0.62f,
            0.36f, 0.74f, 0.56f, 0.82f, 0.44f, 0.68f, 0.90f, 0.52f, 0.38f, 0.64f, 0.78f, 0.48f
        )
    }

    // Read real audio duration for device audio files
    LaunchedEffect(draft.audioUri) {
        val localUri = draft.audioUri ?: return@LaunchedEffect
        runCatching {
            val retriever = MediaMetadataRetriever()
            try {
                retriever.setDataSource(context, localUri)
                val durMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
                if (durMs > 0L) {
                    val durSec = max(15, (durMs / 1000L).toInt())
                    totalDurationSec = durSec
                    startSec = startSec.coerceIn(0, max(0, durSec - durationSec))
                }
            } finally {
                retriever.release()
            }
        }
    }

    val playbackSource = remember(draft.audioUri, draft.url) {
        draft.audioUri ?: draft.url?.takeIf { it.isNotBlank() }?.let { Uri.parse(it) }
    }

    var exoPlayer by remember(playbackSource) { mutableStateOf<ExoPlayer?>(null) }
    DisposableEffect(playbackSource) {
        val player = playbackSource?.let { src ->
            runCatching {
                ExoPlayer.Builder(context).build().apply {
                    setMediaItem(MediaItem.fromUri(src))
                    prepare()
                    if (startSec > 0) seekTo(startSec * 1000L)
                    playWhenReady = isPlaying
                }
            }.getOrNull()
        }
        exoPlayer = player
        onDispose {
            player?.release()
            if (exoPlayer === player) exoPlayer = null
        }
    }

    LaunchedEffect(exoPlayer, isPlaying) {
        val p = exoPlayer ?: return@LaunchedEffect
        p.playWhenReady = isPlaying
    }

    // Loop preview strictly inside [startSec, startSec + durationSec] and sync real duration
    LaunchedEffect(exoPlayer, startSec, durationSec, isPlaying) {
        val p = exoPlayer ?: return@LaunchedEffect
        val endMs = (startSec + durationSec) * 1000L
        while (true) {
            if (p.duration > 0L) {
                val realSec = max(15, (p.duration / 1000L).toInt())
                if (realSec != totalDurationSec) {
                    totalDurationSec = realSec
                    val maxS = max(0, realSec - durationSec)
                    if (startSec > maxS) startSec = maxS
                }
            }
            if (isPlaying && p.currentPosition >= endMs) {
                p.seekTo(startSec * 1000L)
            }
            delay(150L)
        }
    }

    val vinylTransition = rememberInfiniteTransition(label = "trimmerVinyl")
    val vinylAngle by vinylTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 8500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "trimmerVinylAngle"
    )

    val maxStartSec = max(0, totalDurationSec - durationSec)
    val safeStartSec = (if (isDragging) dragStartSec.roundToInt() else startSec).coerceIn(0, maxStartSec)
    val displayStartFloat = (if (isDragging) dragStartSec else startSec.toFloat()).coerceIn(0f, maxStartSec.toFloat())
    val windowFraction = (durationSec.toFloat() / max(1, totalDurationSec).toFloat()).coerceIn(0.14f, 1f)
    val startFraction = if (totalDurationSec > 0) {
        (displayStartFloat / totalDurationSec.toFloat()).coerceIn(0f, (1f - windowFraction).coerceAtLeast(0f))
    } else 0f

    val currentMaxStart by rememberUpdatedState(maxStartSec)
    val currentTotalSec by rememberUpdatedState(totalDurationSec)
    val currentWidthPx by rememberUpdatedState(trackWidthPx)

    val neonTrimmerBrush = remember {
        Brush.linearGradient(
            colors = listOf(Color(0xFFFACC15), Color(0xFFEC4899), Color(0xFF8B5CF6))
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
    ) {
        // 1. Top Bar: Cancel | Style Switcher (Cover / Text / Audio / Vinyl if no media) | Done
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xCC09090D))
                .padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            TextButton(onClick = onCancel) {
                Text("Cancel", color = Color.White, fontWeight = FontWeight.Medium)
            }
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(24.dp))
                    .background(Color.White.copy(alpha = 0.08f))
                    .padding(horizontal = 4.dp, vertical = 3.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                val styleOptions = buildList {
                    add(Triple("cover_card", "Cover", Icons.Default.MusicNote))
                    add(Triple("text_badge", "Text", Icons.Default.Title))
                    add(Triple("hidden", "Audio", Icons.Default.VolumeOff))
                    if (!hasMedia) add(Triple("vinyl_only", "Vinyl", Icons.Default.MusicNote))
                }
                styleOptions.forEach { (key, label, icon) ->
                    val selected = stickerStyle == key
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(if (selected) Color.White else Color.Transparent)
                            .clickable { stickerStyle = key }
                            .padding(horizontal = 9.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (key == "vinyl_only") {
                            Box(
                                modifier = Modifier
                                    .size(14.dp)
                                    .clip(CircleShape)
                                    .background(if (selected) Color(0xFF111116) else Color.White.copy(alpha = 0.2f))
                                    .border(1.dp, if (selected) Color(0xFFEC4899) else Color.White.copy(alpha = 0.7f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(5.dp)
                                        .clip(CircleShape)
                                        .background(if (selected) Color(0xFFFACC15) else Color.White)
                                )
                            }
                        } else {
                            Icon(
                                icon,
                                contentDescription = label,
                                tint = if (selected) Color.Black else Color.White,
                                modifier = Modifier.size(14.dp)
                            )
                        }
                        Text(
                            label,
                            color = if (selected) Color.Black else Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
            TextButton(onClick = { onDone(stickerStyle, safeStartSec, durationSec) }) {
                Text("Done", color = Color(0xFFFACC15), fontWeight = FontWeight.Bold)
            }
        }

        // 2. Center Live Preview
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentAlignment = Alignment.Center
        ) {
            if (mediaUri != null) {
                AsyncImage(
                    model = mediaUri,
                    contentDescription = "Story background",
                    colorFilter = appliedColorFilter,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            } else {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.linearGradient(
                                colors = listOf(Color(0xFF1B1026), Color(0xFF2B1328), Color(0xFF0A0912))
                            )
                        )
                )
            }

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = if (mediaUri != null) 0.25f else 0.1f))
            )

            when (stickerStyle) {
                "vinyl_only" -> Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .size(196.dp)
                            .graphicsLayer { rotationZ = if (isPlaying) vinylAngle else 0f }
                            .clip(CircleShape)
                            .background(Color(0xFF09090D))
                            .border(6.dp, Color.White.copy(alpha = 0.14f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(62.dp)
                                .clip(CircleShape)
                                .background(neonTrimmerBrush),
                            contentAlignment = Alignment.Center
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(14.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF09090D))
                            )
                        }
                    }
                    Spacer(Modifier.height(14.dp))
                    Text(draft.title, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    Text(draft.artist.ifBlank { "Original audio" }, color = Color.White.copy(alpha = 0.72f), fontSize = 12.sp)
                }

                "text_badge" -> Surface(
                    color = Color.Black.copy(alpha = 0.68f),
                    shape = RoundedCornerShape(24.dp),
                    modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(24.dp))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.MusicNote, null, tint = Color(0xFFFACC15), modifier = Modifier.size(16.dp))
                        Text(draft.title, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("· \${draft.artist.ifBlank { "Original audio" }}", color = Color.White.copy(alpha = 0.7f), fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }

                "hidden" -> Surface(
                    color = Color.Black.copy(alpha = 0.62f),
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier.border(1.dp, Color.White.copy(alpha = 0.2f), RoundedCornerShape(20.dp))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.VolumeOff, null, tint = Color(0xFFFACC15), modifier = Modifier.size(16.dp))
                        Text("Audio Only · Hidden Sticker", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }

                else -> Surface(color = Color.White, shape = RoundedCornerShape(16.dp)) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(neonTrimmerBrush),
                            contentAlignment = Alignment.Center
                        ) {
                            if (!draft.artworkUrl.isNullOrBlank()) {
                                AsyncImage(
                                    model = draft.artworkUrl,
                                    contentDescription = draft.title,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            } else {
                                Icon(Icons.Default.MusicNote, null, tint = Color.White, modifier = Modifier.size(20.dp))
                            }
                        }
                        Column {
                            Text(draft.title, color = Color.Black, fontWeight = FontWeight.Bold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(draft.artist.ifBlank { "Original audio" }, color = Color.DarkGray, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }

        // 3. Bottom Interactive Scrubber Bar
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0A0A0F))
                .padding(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "\${draft.title} · \${draft.artist.ifBlank { "Original audio" }}",
                    color = Color.White,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    "\${formatTrimmerTime(safeStartSec)} – \${formatTrimmerTime(safeStartSec + durationSec)}",
                    color = Color(0xFFFACC15),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Left circular 15s / 30s toggle
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(JovixElevated)
                        .border(1.5.dp, neonTrimmerBrush, CircleShape)
                        .clickable {
                            val next = if (durationSec == 15) 30 else 15
                            durationSec = next
                            val clamped = startSec.coerceIn(0, max(0, totalDurationSec - next))
                            startSec = clamped
                            exoPlayer?.seekTo(clamped * 1000L)
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Text("\${durationSec}s", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                }

                // Center horizontally draggable waveform scrubber with neon yellow-pink-purple window
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color(0xFF16161F))
                        .onSizeChanged { trackWidthPx = max(1, it.width) }
                        .pointerInput(Unit) {
                            detectHorizontalDragGestures(
                                onDragStart = {
                                    isDragging = true
                                    dragStartSec = startSec.toFloat().coerceIn(0f, currentMaxStart.toFloat())
                                },
                                onDragEnd = {
                                    val finalSec = dragStartSec.roundToInt().coerceIn(0, currentMaxStart)
                                    startSec = finalSec
                                    isDragging = false
                                    exoPlayer?.seekTo(finalSec * 1000L)
                                },
                                onDragCancel = {
                                    isDragging = false
                                }
                            ) { change, dragAmount ->
                                change.consume()
                                val deltaSec = (dragAmount / currentWidthPx.toFloat()) * currentTotalSec.toFloat()
                                dragStartSec = (dragStartSec + deltaSec).coerceIn(0f, currentMaxStart.toFloat())
                            }
                        },
                    contentAlignment = Alignment.CenterStart
                ) {
                    // Waveform bars
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        waveBars.forEachIndexed { idx, amp ->
                            val pos = idx.toFloat() / waveBars.size.toFloat()
                            val insideWindow = pos >= startFraction && pos <= (startFraction + windowFraction)
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxHeight(amp.coerceIn(0.2f, 0.92f))
                                    .clip(RoundedCornerShape(2.dp))
                                    .background(
                                        if (insideWindow) neonTrimmerBrush
                                        else Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.25f), Color.White.copy(alpha = 0.16f)))
                                    )
                            )
                        }
                    }

                    // Draggable neon yellow-pink-purple selection frame
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(windowFraction)
                            .offset { IntOffset((startFraction * trackWidthPx).roundToInt(), 0) }
                            .border(2.5.dp, neonTrimmerBrush, RoundedCornerShape(12.dp))
                            .background(Color(0x22EC4899), RoundedCornerShape(12.dp))
                    )
                }

                // Right Play / Pause button
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(neonTrimmerBrush)
                        .clickable {
                            if (!isPlaying) {
                                exoPlayer?.seekTo(safeStartSec * 1000L)
                            }
                            isPlaying = !isPlaying
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                        contentDescription = if (isPlaying) "Pause preview" else "Play preview",
                        tint = Color.Black,
                        modifier = Modifier.size(22.dp)
                    )
                }
            }

            if (playbackSource == null) {
                Text(
                    "Preview audio unavailable for this track title — clip window will still be saved.",
                    color = JovixMuted,
                    fontSize = 10.sp
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/SettingsAndActivityScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.myzyra.jovix.ui.JovixUiState
import com.myzyra.jovix.ui.theme.*

private data class SettingRow(
    val id: String,
    val label: String,
    val icon: ImageVector,
    val trailing: String? = null
)

@Composable
fun SettingsAndActivityScreen(
    state: JovixUiState,
    onBack: () -> Unit,
    onTogglePrivacy: (Boolean) -> Unit,
    onAddCloseFriend: (String) -> Unit,
    onRemoveCloseFriend: (String) -> Unit,
    onUnblockUser: (String) -> Unit,
    onAddArchiveToHighlight: (String, List<String>) -> Unit,
    onOpenNotifications: () -> Unit,
    onSignOut: () -> Unit
) {
    val ownProfile = state.profiles.find { it.id == state.currentUserId }
    val closeFriendIds = state.closeFriends.map { it.friendId }.toSet()
    val blockedByMeIds = state.blockedByMeIds
    var subScreen by remember { mutableStateOf<String?>(null) }
    var peopleSearch by remember { mutableStateOf("") }
    var hlTitle by remember { mutableStateOf("") }
    val selectedArchiveIds = remember { mutableStateListOf<String>() }

    val sections = listOf(
        "How you use Jovix" to listOf(
            SettingRow("saved", "Saved", Icons.Default.Bookmark, "\${state.saved.size}"),
            SettingRow("archive", "Archive", Icons.Default.History, "\${state.archivedStories.size}"),
            SettingRow("activity", "Your activity", Icons.Default.Insights),
            SettingRow("notifications", "Notifications", Icons.Default.Notifications),
            SettingRow("time", "Time management", Icons.Default.Schedule)
        ),
        "Who can see your content" to listOf(
            SettingRow("privacy", "Profile privacy", if (ownProfile?.isPrivate == true) Icons.Default.Lock else Icons.Default.Public, if (ownProfile?.isPrivate == true) "Private" else "Public"),
            SettingRow("close_friends", "Close Friends", Icons.Default.Star, "\${closeFriendIds.size}"),
            SettingRow("blocked", "Blocked", Icons.Default.Block, "\${blockedByMeIds.size}")
        ),
        "How others can interact with you" to listOf(
            SettingRow("messages", "Messages and story replies", Icons.Default.ChatBubbleOutline),
            SettingRow("tags", "Tags and mentions", Icons.Default.AlternateEmail),
            SettingRow("comments", "Comments", Icons.Default.Comment),
            SettingRow("sharing", "Sharing", Icons.Default.Share),
            SettingRow("restricted", "Restricted", Icons.Default.Shield),
            SettingRow("hidden", "Hidden Words", Icons.Default.VisibilityOff),
            SettingRow("invite", "Follow and invite friends", Icons.Default.PersonAdd)
        ),
        "What you see" to listOf(
            SettingRow("favorites", "Favorites", Icons.Default.FavoriteBorder),
            SettingRow("muted", "Muted", Icons.Default.VolumeOff),
            SettingRow("likes", "Like and share counts", Icons.Default.BarChart)
        ),
        "Your app and media" to listOf(
            SettingRow("permissions", "Device permissions", Icons.Default.Smartphone),
            SettingRow("archiving", "Archiving and downloading", Icons.Default.Download),
            SettingRow("accessibility", "Accessibility", Icons.Default.AccessibilityNew),
            SettingRow("language", "Language and translations", Icons.Default.Language),
            SettingRow("data", "Data usage and media quality", Icons.Default.Wifi)
        ),
        "More info and support" to listOf(
            SettingRow("help", "Help", Icons.Default.HelpOutline)
        )
    )

    Column(Modifier.fillMaxSize().background(JovixBg)) {
        Row(
            modifier = Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = { if (subScreen != null) subScreen = null else onBack() }) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = JovixText)
            }
            Text(
                text = when (subScreen) {
                    "close_friends" -> "Close Friends"
                    "blocked" -> "Blocked"
                    "archive" -> "Story Archive"
                    else -> "Settings and activity"
                },
                color = JovixText,
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp
            )
        }

        when (subScreen) {
            "blocked" -> Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
                if (blockedByMeIds.isEmpty()) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text("No blocked accounts.", color = JovixMuted)
                    }
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(blockedByMeIds.toList()) { uid ->
                            val target = state.profiles.find { it.id == uid }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(JovixSurface)
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text("@\${target?.username ?: uid.take(8)}", color = JovixText, fontWeight = FontWeight.SemiBold)
                                    target?.fullName?.let { Text(it, color = JovixMuted, fontSize = 12.sp) }
                                }
                                Button(
                                    onClick = { onUnblockUser(uid) },
                                    colors = ButtonDefaults.buttonColors(containerColor = JovixElevated)
                                ) {
                                    Text("Unblock", color = JovixText, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }

            "close_friends" -> Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
                OutlinedTextField(
                    value = peopleSearch,
                    onValueChange = { peopleSearch = it },
                    placeholder = { Text("Search profiles...") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(10.dp))
                val candidates = state.profiles.filter {
                    it.id != state.currentUserId && (peopleSearch.isBlank() || it.username.contains(peopleSearch, true))
                }
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(candidates) { p ->
                        val added = closeFriendIds.contains(p.id)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(JovixSurface)
                                .clickable { if (added) onRemoveCloseFriend(p.id) else onAddCloseFriend(p.id) }
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("@\${p.username}", color = JovixText, fontWeight = FontWeight.SemiBold)
                            Icon(
                                if (added) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
                                contentDescription = null,
                                tint = if (added) Color(0xFF22C55E) else JovixMuted
                            )
                        }
                    }
                }
            }

            "archive" -> Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
                if (state.archivedStories.isEmpty()) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text("Expired stories will appear here to add to Highlights.", color = JovixMuted)
                    }
                } else {
                    LazyVerticalGrid(
                        columns = GridCells.Fixed(3),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        items(state.archivedStories) { s ->
                            val picked = selectedArchiveIds.contains(s.id)
                            Box(
                                modifier = Modifier
                                    .aspectRatio(0.75f)
                                    .clickable { if (picked) selectedArchiveIds.remove(s.id) else selectedArchiveIds.add(s.id) }
                            ) {
                                AsyncImage(model = s.mediaUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                                if (picked) {
                                    Icon(Icons.Default.CheckCircle, null, tint = JovixPink, modifier = Modifier.align(Alignment.TopEnd).padding(6.dp))
                                }
                            }
                        }
                    }
                    if (selectedArchiveIds.isNotEmpty()) {
                        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = hlTitle, onValueChange = { hlTitle = it }, placeholder = { Text("Highlight title") }, modifier = Modifier.weight(1f))
                            Button(onClick = {
                                if (hlTitle.isNotBlank()) {
                                    onAddArchiveToHighlight(hlTitle.trim(), selectedArchiveIds.toList())
                                    hlTitle = ""
                                    selectedArchiveIds.clear()
                                }
                            }) { Text("Save") }
                        }
                    }
                }
            }

            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(18.dp)
            ) {
                items(sections) { (heading, rows) ->
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(heading, color = JovixMuted, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Surface(color = JovixSurface, shape = RoundedCornerShape(16.dp)) {
                            Column {
                                rows.forEach { row ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable {
                                                when (row.id) {
                                                    "privacy" -> onTogglePrivacy(!(ownProfile?.isPrivate ?: false))
                                                    "close_friends" -> subScreen = "close_friends"
                                                    "blocked" -> subScreen = "blocked"
                                                    "archive" -> subScreen = "archive"
                                                    "notifications" -> onOpenNotifications()
                                                    else -> {}
                                                }
                                            }
                                            .padding(horizontal = 14.dp, vertical = 14.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                            Icon(row.icon, null, tint = if (row.id == "close_friends") Color(0xFF22C55E) else JovixText, modifier = Modifier.size(20.dp))
                                            Text(row.label, color = JovixText, fontSize = 14.sp)
                                        }
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            row.trailing?.let { Text(it, color = JovixMuted, fontSize = 12.sp) }
                                            Icon(Icons.Default.ChevronRight, null, tint = JovixMuted, modifier = Modifier.size(18.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                item {
                    Button(
                        onClick = onSignOut,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2B1217)),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Icon(Icons.Default.Logout, null, tint = Color(0xFFFB7185))
                        Spacer(Modifier.width(8.dp))
                        Text("Log out", color = Color(0xFFFB7185), fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/ui/screens/ProfileScreen.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import coil.compose.AsyncImage
import com.myzyra.jovix.ui.JovixUiState
import com.myzyra.jovix.ui.theme.*
import java.time.Instant

@Composable
fun ProfileScreen(
    state: JovixUiState,
    userId: String,
    onEnsureProfile: () -> Unit,
    onOpenCreate: () -> Unit,
    onOpenSettings: () -> Unit,
    onSaveNote: (String) -> Unit,
    onCreateHighlight: (String) -> Unit,
    onBlockUser: (String) -> Unit,
    onUnblockUser: (String) -> Unit,
    onOpenActiveStory: (String) -> Unit = {},
    onUploadAvatar: (ByteArray) -> Unit = {}
) {
    val context = LocalContext.current
    val profile = state.profiles.find { it.id == userId }
    val isOwn = userId == state.currentUserId
    val isBlockedByMe = !isOwn && userId in state.blockedByMeIds
    val isBlockedMe = !isOwn && userId in state.blockedMeIds

    val avatarPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null && isOwn) {
            val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            if (bytes != null) onUploadAvatar(bytes)
        }
    }

    var otherMenuOpen by remember { mutableStateOf(false) }
    var showBlockDialog by remember { mutableStateOf(false) }

    LaunchedEffect(userId, profile == null) {
        if (isOwn && profile == null) onEnsureProfile()
    }

    if (isOwn && profile == null) {
        Box(Modifier.fillMaxSize().background(JovixBg), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = JovixPink)
        }
        return
    }

    if (isBlockedMe) {
        Box(Modifier.fillMaxSize().background(JovixBg), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Default.Block, contentDescription = null, tint = JovixMuted, modifier = Modifier.size(36.dp))
                Spacer(Modifier.height(8.dp))
                Text("User not available", color = JovixText, fontWeight = FontWeight.Bold)
                Text("You can't view this profile.", color = JovixMuted, fontSize = 13.sp)
            }
        }
        return
    }

    val userPosts = if (isBlockedByMe) emptyList() else state.posts.filter { it.userId == userId }
    val userReels = if (isBlockedByMe) emptyList() else state.reels.filter { it.userId == userId }
    val repostPostIds = state.reposts.mapNotNull { it.postId }.toSet()
    val userReposts = if (isBlockedByMe) emptyList() else state.posts.filter { it.id in repostPostIds }
    val taggedPosts = if (isBlockedByMe) emptyList() else state.posts.filter { p ->
        profile?.username?.let { u -> p.mentions?.contains(u) == true } == true
    }
    val activeNote = state.notes.firstOrNull { it.userId == userId }
    val followers = state.follows.count { it.followingId == userId && it.status == "accepted" }
    val following = state.follows.count { it.followerId == userId && it.status == "accepted" }

    var tab by remember { mutableIntStateOf(0) }
    var songPlaying by remember { mutableStateOf(false) }

    val songPlayer = remember(profile?.profileSongUrl) {
        profile?.profileSongUrl?.let { url ->
            ExoPlayer.Builder(context).build().apply {
                setMediaItem(MediaItem.fromUri(url))
                repeatMode = ExoPlayer.REPEAT_MODE_ONE
                prepare()
            }
        }
    }
    DisposableEffect(songPlayer) {
        onDispose { songPlayer?.release() }
    }

    Column(Modifier.fillMaxSize().background(JovixBg)) {
        // Modern Instagram Top Bar: + left, lock + @username center, Settings/More right
        Row(
            modifier = Modifier.fillMaxWidth().height(54.dp).padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            if (isOwn) {
                IconButton(onClick = onOpenCreate) {
                    Icon(Icons.Default.Add, contentDescription = "Create", tint = JovixText)
                }
            } else {
                Spacer(Modifier.size(48.dp))
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (profile?.isPrivate == true) {
                    Icon(Icons.Default.Lock, contentDescription = "Private", tint = JovixText, modifier = Modifier.size(16.dp))
                }
                Text("@\${profile?.username ?: "user"}", color = JovixText, fontWeight = FontWeight.Bold, fontSize = 17.sp)
            }
            if (isOwn) {
                IconButton(onClick = onOpenSettings) {
                    Icon(Icons.Default.Menu, contentDescription = "Settings and activity", tint = JovixText)
                }
            } else {
                Box {
                    IconButton(onClick = { otherMenuOpen = true }) {
                        Icon(Icons.Default.MoreVert, contentDescription = "User options", tint = JovixText)
                    }
                    DropdownMenu(
                        expanded = otherMenuOpen,
                        onDismissRequest = { otherMenuOpen = false }
                    ) {
                        if (isBlockedByMe) {
                            DropdownMenuItem(
                                text = { Text("Unblock") },
                                onClick = {
                                    otherMenuOpen = false
                                    onUnblockUser(userId)
                                }
                            )
                        } else {
                            DropdownMenuItem(
                                text = { Text("Block", color = Color(0xFFEF4444), fontWeight = FontWeight.SemiBold) },
                                onClick = {
                                    otherMenuOpen = false
                                    showBlockDialog = true
                                }
                            )
                        }
                    }
                }
            }
        }

        Column(Modifier.padding(horizontal = 16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Surface(
                        color = JovixElevated,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.clickable { onSaveNote("Try sharing a song...") }
                    ) {
                        Text(
                            text = activeNote?.content ?: "Try sharing a song...",
                            color = JovixText,
                            fontSize = 10.sp,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                    Spacer(Modifier.height(4.dp))
                    val nowMillis = System.currentTimeMillis()
                    val hasActiveStory = !isBlockedByMe && state.stories.any { s ->
                        s.userId == userId && runCatching {
                            Instant.parse(s.expiresAt).toEpochMilli() > nowMillis
                        }.getOrDefault(true)
                    }
                    Box {
                        Box(
                            modifier = Modifier
                                .size(86.dp)
                                .clip(CircleShape)
                                .then(
                                    if (hasActiveStory) {
                                        Modifier.background(JovixGradientBrush, CircleShape).padding(3.dp)
                                    } else {
                                        Modifier
                                            .background(JovixSurface, CircleShape)
                                            .border(2.dp, JovixBorder, CircleShape)
                                            .padding(2.dp)
                                    }
                                )
                                .clickable(enabled = hasActiveStory || isOwn) {
                                    if (hasActiveStory) {
                                        onOpenActiveStory(userId)
                                    } else if (isOwn) {
                                        avatarPicker.launch(
                                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                        )
                                    }
                                }
                        ) {
                            AsyncImage(
                                model = profile?.avatarUrl,
                                contentDescription = if (hasActiveStory) "View active story" else profile?.username,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .clip(CircleShape)
                                    .background(JovixElevated)
                            )
                        }
                        if (isOwn) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(JovixGradientBrush)
                                    .border(2.dp, JovixBg, CircleShape)
                                    .clickable {
                                        avatarPicker.launch(
                                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                        )
                                    },
                                contentAlignment = Alignment.Center
                            ) { Icon(Icons.Default.Add, contentDescription = "Change profile photo", tint = Color.White, modifier = Modifier.size(15.dp)) }
                        }
                    }
                }

                Column(Modifier.weight(1f)) {
                    Text(profile?.fullName ?: profile?.username.orEmpty(), color = JovixText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Spacer(Modifier.height(10.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("\${userPosts.size + userReels.size}", color = JovixText, fontWeight = FontWeight.Bold)
                            Text("Posts", color = JovixMuted, fontSize = 12.sp)
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("$followers", color = JovixText, fontWeight = FontWeight.Bold)
                            Text("Followers", color = JovixMuted, fontSize = 12.sp)
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("$following", color = JovixText, fontWeight = FontWeight.Bold)
                            Text("Following", color = JovixMuted, fontSize = 12.sp)
                        }
                    }
                }
            }

            Spacer(Modifier.height(12.dp))
            profile?.bio?.let { Text(it, color = JovixText, fontSize = 13.sp) }
            profile?.websiteUrl?.let { url ->
                Spacer(Modifier.height(4.dp))
                Text(
                    text = url,
                    color = Color(0xFF38BDF8),
                    fontSize = 12.sp,
                    modifier = Modifier.clickable {
                        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                    }
                )
            }

            if (profile?.profileSongName != null || isOwn) {
                Spacer(Modifier.height(8.dp))
                Surface(
                    color = JovixElevated,
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier.clickable {
                        songPlayer?.let { p ->
                            if (songPlaying) p.pause() else p.play()
                            songPlaying = !songPlaying
                        }
                    }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(if (songPlaying) Icons.Default.Pause else Icons.Default.PlayArrow, null, tint = JovixPink, modifier = Modifier.size(16.dp))
                        Text(profile?.profileSongName ?: "+ Add profile song", color = JovixText, fontSize = 12.sp)
                    }
                }
            }

            Spacer(Modifier.height(12.dp))
            if (isBlockedByMe) {
                Button(
                    onClick = { onUnblockUser(userId) },
                    colors = ButtonDefaults.buttonColors(containerColor = JovixElevated),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth().height(38.dp)
                ) { Text("Unblock", color = JovixText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold) }
            } else {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {},
                        colors = ButtonDefaults.buttonColors(containerColor = JovixElevated),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.weight(1f).height(38.dp)
                    ) { Text(if (isOwn) "Edit profile" else "Follow", color = JovixText, fontSize = 12.sp) }
                    Button(
                        onClick = {
                            val share = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_TEXT, "https://jovix.app/@\${profile?.username.orEmpty()}")
                            }
                            context.startActivity(Intent.createChooser(share, "Share profile"))
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = JovixElevated),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.weight(1f).height(38.dp)
                    ) { Text("Share profile", color = JovixText, fontSize = 12.sp) }
                    IconButton(
                        onClick = {},
                        modifier = Modifier.size(38.dp).background(JovixElevated, RoundedCornerShape(10.dp))
                    ) { Icon(Icons.Default.PersonAdd, contentDescription = "Discover", tint = JovixText, modifier = Modifier.size(18.dp)) }
                }
            }

            Spacer(Modifier.height(14.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                if (isOwn) {
                    item {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.clickable { onCreateHighlight("Highlights") }
                        ) {
                            Box(
                                modifier = Modifier.size(62.dp).clip(CircleShape).border(1.dp, JovixBorder, CircleShape).background(JovixSurface),
                                contentAlignment = Alignment.Center
                            ) { Icon(Icons.Default.Add, null, tint = JovixText) }
                            Spacer(Modifier.height(4.dp))
                            Text("New", color = JovixMuted, fontSize = 11.sp)
                        }
                    }
                }
                items(state.highlights) { hl ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        AsyncImage(
                            model = hl.coverUrl,
                            contentDescription = hl.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(62.dp).clip(CircleShape).border(1.dp, JovixBorder, CircleShape)
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(hl.title, color = JovixText, fontSize = 11.sp)
                    }
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        TabRow(selectedTabIndex = tab, containerColor = JovixBg) {
            Tab(selected = tab == 0, onClick = { tab = 0 }, icon = { Icon(Icons.Default.GridOn, "Posts") })
            Tab(selected = tab == 1, onClick = { tab = 1 }, icon = { Icon(Icons.Default.Movie, "Reels") })
            Tab(selected = tab == 2, onClick = { tab = 2 }, icon = { Icon(Icons.Default.Repeat, "Reposts") })
            Tab(selected = tab == 3, onClick = { tab = 3 }, icon = { Icon(Icons.Default.AssignmentInd, "Tagged") })
        }

        val gridUrls: List<Pair<String, String?>> = when (tab) {
            0 -> userPosts.map { it.mediaUrl to it.filterName }
            1 -> userReels.map { it.videoUrl to it.filterName }
            2 -> userReposts.map { it.mediaUrl to it.filterName }
            else -> taggedPosts.map { it.mediaUrl to it.filterName }
        }
        if (isBlockedByMe) {
            Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Block, null, tint = JovixMuted, modifier = Modifier.size(32.dp))
                    Text("You blocked @\${profile?.username ?: "user"}", color = JovixText, fontWeight = FontWeight.Bold)
                    Text("Unblock to see their posts, reels, and stories.", color = JovixMuted, fontSize = 12.sp)
                }
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(3),
                verticalArrangement = Arrangement.spacedBy(2.dp),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
                modifier = Modifier.weight(1f)
            ) {
                items(gridUrls) { (url, filter) ->
                    AsyncImage(
                        model = url,
                        contentDescription = null,
                        colorFilter = colorFilterForPreset(filter),
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.aspectRatio(1f).background(JovixSurface)
                    )
                }
            }
        }
    }

    if (showBlockDialog && profile != null) {
        AlertDialog(
            onDismissRequest = { showBlockDialog = false },
            title = { Text("Block @\${profile.username}?") },
            text = { Text("They won't be able to find your profile, posts, reels, or stories, and any follow or Close Friends connections will be removed.") },
            confirmButton = {
                TextButton(onClick = {
                    showBlockDialog = false
                    onBlockUser(profile.id)
                }) { Text("Block", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showBlockDialog = false }) { Text("Cancel") }
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/myzyra/jovix/MainActivity.kt',
    language: 'kotlin',
    group: 'Compose Screens',
    content: `package com.myzyra.jovix

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import com.myzyra.jovix.data.models.LikeRow
import com.myzyra.jovix.data.models.SavedItemRow
import com.myzyra.jovix.data.models.StoryGroup
import com.myzyra.jovix.data.models.StoryReshareCard
import com.myzyra.jovix.ui.MainViewModel
import com.myzyra.jovix.ui.screens.*
import com.myzyra.jovix.ui.theme.JovixBg
import com.myzyra.jovix.ui.theme.JovixElevated
import com.myzyra.jovix.ui.theme.JovixPink
import com.myzyra.jovix.ui.theme.JovixSurface
import com.myzyra.jovix.ui.theme.JovixText
import com.myzyra.jovix.ui.theme.JovixTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            JovixTheme {
                JovixApp()
            }
        }
    }
}

@Composable
fun JovixApp(vm: MainViewModel = viewModel()) {
    val state by vm.state.collectAsState()
    val scope = rememberCoroutineScope()
    var route by remember { mutableStateOf("home") }
    var viewedProfileId by remember { mutableStateOf<String?>(null) }
    var selectedReelId by remember { mutableStateOf<String?>(null) }
    var storyGroupIdx by remember { mutableStateOf<Int?>(null) }
    var showStoryEditor by remember { mutableStateOf(false) }
    var storyReshareDraft by remember { mutableStateOf<StoryReshareCard?>(null) }
    var showSettings by remember { mutableStateOf(false) }

    if (!state.isAuthenticated) {
        AuthScreen(
            isLoading = state.isLoading,
            errorMessage = state.errorMessage,
            onSignIn = vm::signIn,
            onSignUp = vm::signUp
        )
        return
    }

    if (showStoryEditor) {
        StoryEditorScreen(
            repo = vm.repository(),
            userId = state.currentUserId.orEmpty(),
            profiles = state.profiles,
            existingPosts = state.posts,
            existingReels = state.reels,
            existingStories = state.stories,
            initialReshare = storyReshareDraft,
            onClose = {
                showStoryEditor = false
                storyReshareDraft = null
            },
            onPublished = {
                showStoryEditor = false
                storyReshareDraft = null
                vm.refreshAll()
                route = "home"
            }
        )
        return
    }

    if (showSettings) {
        SettingsAndActivityScreen(
            state = state,
            onBack = { showSettings = false },
            onTogglePrivacy = { isPriv ->
                val uid = state.currentUserId ?: return@SettingsAndActivityScreen
                val p = vm.profileFor(uid) ?: return@SettingsAndActivityScreen
                scope.launch {
                    vm.repository().updateProfile(uid, p.fullName.orEmpty(), p.username, p.bio.orEmpty(), isPriv, p.avatarUrl)
                    vm.refreshAll()
                }
            },
            onAddCloseFriend = { friendId ->
                val uid = state.currentUserId ?: return@SettingsAndActivityScreen
                scope.launch {
                    runCatching { vm.repository().addCloseFriend(uid, friendId) }
                    vm.refreshAll()
                }
            },
            onRemoveCloseFriend = { friendId ->
                val uid = state.currentUserId ?: return@SettingsAndActivityScreen
                scope.launch {
                    runCatching { vm.repository().removeCloseFriend(uid, friendId) }
                    vm.refreshAll()
                }
            },
            onUnblockUser = { targetId -> vm.unblockUser(targetId) },
            onAddArchiveToHighlight = { title, ids ->
                val uid = state.currentUserId ?: return@SettingsAndActivityScreen
                val cover = state.archivedStories.firstOrNull { it.id == ids.firstOrNull() }?.mediaUrl
                scope.launch {
                    runCatching { vm.repository().createHighlight(uid, title, cover, ids) }
                    vm.refreshAll()
                }
            },
            onOpenNotifications = { showSettings = false; route = "notifications" },
            onSignOut = { showSettings = false; vm.signOut() }
        )
        return
    }

    val storyGroups = state.stories
        .filter { it.userId !in state.hiddenUserIds }
        .groupBy { it.userId }
        .mapNotNull { (uid, list) ->
            state.profiles.find { it.id == uid }?.let { StoryGroup(it, list) }
        }

    storyGroupIdx?.let { idx ->
        StoryViewerScreen(
            groups = storyGroups,
            initialGroupIndex = idx,
            currentUserId = state.currentUserId.orEmpty(),
            onClose = { storyGroupIdx = null },
            onLikeStory = { storyId ->
                val uid = state.currentUserId ?: return@StoryViewerScreen
                scope.launch {
                    vm.repository().addLike(LikeRow(userId = uid, storyId = storyId))
                    vm.refreshAll()
                }
            },
            onReplyStory = { ownerId, text ->
                val uid = state.currentUserId ?: return@StoryViewerScreen
                scope.launch {
                    vm.repository().sendMessage(uid, ownerId, text)
                    vm.refreshAll()
                }
            },
            onOpenReel = { reelId ->
                selectedReelId = reelId
                route = "reels"
            },
            onOpenPost = { postId ->
                state.posts.find { it.id == postId }?.let { post ->
                    viewedProfileId = post.userId
                    route = "profile"
                }
            },
            onDeleteStory = { story, isReshare ->
                vm.deleteStory(story, isReshare)
            }
        )
        return
    }

    val ownProfile = state.currentUserId?.let { vm.profileFor(it) }

    Scaffold(
        containerColor = JovixBg,
        bottomBar = {
            NavigationBar(containerColor = JovixSurface) {
                NavigationBarItem(
                    selected = route == "home",
                    onClick = { route = "home" },
                    icon = { Icon(if (route == "home") Icons.Filled.Home else Icons.Outlined.Home, "Home", tint = JovixText) }
                )
                NavigationBarItem(
                    selected = route == "reels",
                    onClick = { route = "reels" },
                    icon = { Icon(if (route == "reels") Icons.Filled.Movie else Icons.Outlined.Movie, "Reels", tint = JovixText) }
                )
                NavigationBarItem(
                    selected = route == "create",
                    onClick = { route = "create" },
                    icon = {
                        Icon(
                            if (route == "create") Icons.Filled.AddBox else Icons.Outlined.AddBox,
                            "Create",
                            tint = if (route == "create") JovixPink else JovixText
                        )
                    }
                )
                NavigationBarItem(
                    selected = route == "explore",
                    onClick = { route = "explore" },
                    icon = { Icon(Icons.Default.Search, "Search", tint = JovixText) }
                )
                NavigationBarItem(
                    selected = route == "profile",
                    onClick = { viewedProfileId = state.currentUserId; route = "profile" },
                    icon = {
                        AsyncImage(
                            model = ownProfile?.avatarUrl,
                            contentDescription = "Profile",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(26.dp).clip(CircleShape).background(JovixElevated)
                        )
                    }
                )
            }
        }
    ) { padding ->
        Box(Modifier.padding(padding)) {
            when (route) {
                "home" -> HomeScreen(
                    state = state,
                    onOpenNotifications = { route = "notifications" },
                    onOpenMessages = { route = "messages" },
                    onOpenCreateStory = { showStoryEditor = true },
                    onOpenCreatePost = { route = "create" },
                    onOpenStoryGroup = { storyGroupIdx = it },
                    onOpenReel = { reelId -> selectedReelId = reelId; route = "reels" },
                    onLikePost = { post ->
                        val uid = state.currentUserId ?: return@HomeScreen
                        scope.launch {
                            val liked = state.likes.any { it.postId == post.id && it.userId == uid }
                            if (liked) vm.repository().removePostLike(uid, post.id)
                            else vm.repository().addLike(LikeRow(userId = uid, postId = post.id))
                            vm.refreshAll()
                        }
                    },
                    onSavePost = { post ->
                        val uid = state.currentUserId ?: return@HomeScreen
                        scope.launch {
                            val saved = state.saved.any { it.postId == post.id }
                            if (saved) vm.repository().unsavePost(uid, post.id)
                            else vm.repository().saveItem(SavedItemRow(userId = uid, postId = post.id))
                            vm.refreshAll()
                        }
                    },
                    onLikeReel = { reel ->
                        val uid = state.currentUserId ?: return@HomeScreen
                        scope.launch {
                            vm.repository().addLike(LikeRow(userId = uid, reelId = reel.id))
                            vm.refreshAll()
                        }
                    },
                    onSaveReel = { reel ->
                        val uid = state.currentUserId ?: return@HomeScreen
                        scope.launch {
                            vm.repository().saveItem(SavedItemRow(userId = uid, reelId = reel.id))
                            vm.refreshAll()
                        }
                    },
                    onShareToStory = { card ->
                        storyReshareDraft = card
                        showStoryEditor = true
                    },
                    onDeletePost = { post -> vm.deletePost(post) },
                    onDeleteReel = { reel -> vm.deleteReel(reel) },
                    onOpenProfile = { uid -> viewedProfileId = uid; route = "profile" }
                )
                "explore" -> ExploreScreen(
                    state = state,
                    onOpenProfile = { uid -> viewedProfileId = uid; route = "profile" }
                )
                "create" -> CreateStudioScreen(
                    repo = vm.repository(),
                    userId = state.currentUserId.orEmpty(),
                    existingPosts = state.posts,
                    existingReels = state.reels,
                    existingStories = state.stories,
                    onPublished = { vm.refreshAll(); route = "home" }
                )
                "reels" -> ReelsScreen(
                    reels = state.reels.filter { it.userId !in state.hiddenUserIds },
                    initialReelId = selectedReelId,
                    currentUserId = state.currentUserId.orEmpty(),
                    profiles = state.profiles,
                    onShareToStory = { card ->
                        storyReshareDraft = card
                        showStoryEditor = true
                    },
                    onDeleteReel = { reel -> vm.deleteReel(reel) }
                )
                "messages" -> DirectMessagesScreen(
                    state = state,
                    onSaveNote = { content, music ->
                        val uid = state.currentUserId ?: return@DirectMessagesScreen
                        scope.launch { vm.repository().upsertNote(uid, content, music); vm.refreshAll() }
                    },
                    onSendMessage = { peer, text ->
                        val uid = state.currentUserId ?: return@DirectMessagesScreen
                        scope.launch { vm.repository().sendMessage(uid, peer, text); vm.refreshAll() }
                    },
                    onBlockUser = { targetId -> vm.blockUser(targetId) },
                    onUnblockUser = { targetId -> vm.unblockUser(targetId) }
                )
                "notifications" -> NotificationsScreen(
                    state = state,
                    onAcceptFollow = { n ->
                        val uid = state.currentUserId ?: return@NotificationsScreen
                        scope.launch {
                            vm.repository().acceptFollowRequest(n.actorId, uid, n.id.orEmpty())
                            vm.refreshAll()
                        }
                    },
                    onDeclineFollow = { n ->
                        val uid = state.currentUserId ?: return@NotificationsScreen
                        scope.launch {
                            vm.repository().declineFollowRequest(n.actorId, uid, n.id.orEmpty())
                            vm.refreshAll()
                        }
                    }
                )
                "profile" -> ProfileScreen(
                    state = state,
                    userId = viewedProfileId ?: state.currentUserId.orEmpty(),
                    onEnsureProfile = vm::ensureOwnProfile,
                    onOpenCreate = { route = "create" },
                    onOpenSettings = { showSettings = true },
                    onSaveNote = { content ->
                        val uid = state.currentUserId ?: return@ProfileScreen
                        scope.launch { vm.repository().upsertNote(uid, content, null); vm.refreshAll() }
                    },
                    onCreateHighlight = { title ->
                        val uid = state.currentUserId ?: return@ProfileScreen
                        val ownStories = state.stories.filter { it.userId == uid }
                        scope.launch {
                            if (ownStories.isNotEmpty()) {
                                vm.repository().createHighlight(uid, title, ownStories.first().mediaUrl, ownStories.map { it.id })
                                vm.refreshAll()
                            }
                        }
                    },
                    onBlockUser = { targetId -> vm.blockUser(targetId) },
                    onUnblockUser = { targetId -> vm.unblockUser(targetId) },
                    onOpenActiveStory = { targetId ->
                        val idx = storyGroups.indexOfFirst { it.profile.id == targetId }
                        if (idx >= 0) storyGroupIdx = idx
                    },
                    onUploadAvatar = { bytes ->
                        val uid = state.currentUserId ?: return@ProfileScreen
                        val p = vm.profileFor(uid) ?: return@ProfileScreen
                        scope.launch {
                            runCatching {
                                val url = vm.repository().uploadToMedia(bytes, "avatars", "jpg")
                                vm.repository().updateProfile(
                                    uid,
                                    p.fullName.orEmpty(),
                                    p.username,
                                    p.bio.orEmpty(),
                                    p.isPrivate,
                                    url
                                )
                            }.onSuccess { vm.refreshAll() }
                        }
                    }
                )
            }
        }
    }
}
`,
  },
];
