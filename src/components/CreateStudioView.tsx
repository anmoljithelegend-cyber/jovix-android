import React, { useEffect, useState } from 'react';
import {
  Upload,
  MapPin,
  Type,
  Smile,
  X,
  Loader2,
  AtSign,
  Film,
  Image as ImageIcon,
  Clock,
  Camera,
} from 'lucide-react';
import { supabase, uploadMediaFile } from '../lib/supabase';
import { FILTER_PRESETS, extractMentions, getFilterClass, formatError } from '../lib/helpers';
import type { FilterPreset, Profile } from '../types/database';
import { Avatar } from './JovixPrimitives';
import { LiveCameraModal } from './LiveCameraModal';
import {
  MusicClipPicker,
  trimAudioFileToWav,
  type MusicClipSelection,
} from './MusicClipPicker';

interface CreateStudioViewProps {
  currentUserId: string;
  initialMode?: 'post' | 'reel' | 'story';
  initialMusic?: MusicClipSelection | null;
  onClearInitialMusic?: () => void;
  onPublished: (mode: 'post' | 'reel' | 'story') => void;
  onOpenStoryEditor?: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

const STICKER_PRESETS = ['Mood', 'On repeat', 'New drop', 'Golden hour', 'Weekend', 'Late night'];

export function CreateStudioView({
  currentUserId,
  initialMode = 'post',
  initialMusic,
  onClearInitialMusic,
  onPublished,
  onOpenStoryEditor,
  onToast,
}: CreateStudioViewProps) {
  const [mode, setMode] = useState<'post' | 'reel' | 'story'>(initialMode);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);

  const [filterName, setFilterName] = useState<FilterPreset>('Normal');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [textOverlay, setTextOverlay] = useState('');
  const [stickerText, setStickerText] = useState('');

  const [musicClip, setMusicClip] = useState<MusicClipSelection | null>(null);

  // Live @username mention search
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionResults, setMentionResults] = useState<Profile[]>([]);
  const [selectedMentions, setSelectedMentions] = useState<string[]>([]);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    if (initialMode === 'story' && onOpenStoryEditor) {
      onOpenStoryEditor();
      return;
    }
    setMode(initialMode);
  }, [initialMode, onOpenStoryEditor]);

  useEffect(() => {
    if (!initialMusic) return;
    setMode('reel');
    setMusicClip(initialMusic);
    onClearInitialMusic?.();
  }, [initialMusic, onClearInitialMusic]);

  useEffect(() => {
    return () => {
      if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

  // Detect @token in caption (or textOverlay for stories)
  useEffect(() => {
    const activeText = mode === 'story' ? textOverlay : caption;
    const match = activeText.match(/@([a-zA-Z0-9._]*)$/);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
      setMentionResults([]);
    }
  }, [caption, textOverlay, mode]);

  useEffect(() => {
    if (mentionQuery === null) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      let req = supabase.from('profiles').select('*').limit(6);
      if (mentionQuery.trim()) {
        req = req.ilike('username', `%${mentionQuery.trim()}%`);
      }
      const { data } = await req;
      if (active) setMentionResults((data || []) as Profile[]);
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mentionQuery]);

  const handleMediaPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (mode === 'reel' && !file.type.startsWith('video/')) {
      setError('Reels require a video file.');
      return;
    }
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setIsVideo(file.type.startsWith('video/'));
    setError(null);
  };

  const insertMention = (username: string) => {
    if (mode === 'story') {
      setTextOverlay((prev) => prev.replace(/@([a-zA-Z0-9._]*)$/, `@${username} `));
    } else {
      setCaption((prev) => prev.replace(/@([a-zA-Z0-9._]*)$/, `@${username} `));
    }
    setSelectedMentions((prev) => (prev.includes(username) ? prev : [...prev, username]));
    setMentionQuery(null);
    setMentionResults([]);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile) {
      setError(mode === 'reel' ? 'Choose a video for your reel.' : 'Choose a photo or video first.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const folder = mode === 'post' ? 'posts' : mode === 'reel' ? 'reels' : 'stories';
      const uploadedMediaUrl = await uploadMediaFile(mediaFile, folder, currentUserId);

      let uploadedMusicUrl: string | null = musicClip?.musicUrl && !musicClip.audioFile
        ? musicClip.musicUrl
        : null;
      if (musicClip?.audioFile) {
        const trimmedFile = await trimAudioFileToWav(
          musicClip.audioFile,
          musicClip.startSec,
          musicClip.clipDuration
        );
        uploadedMusicUrl = await uploadMediaFile(trimmedFile, 'audio', currentUserId);
      }

      const fullMusicName = musicClip?.musicName?.trim()
        ? musicClip.musicArtist && musicClip.musicArtist !== 'Original audio' && !musicClip.musicName.includes(' - ')
          ? `${musicClip.musicName.trim()} - ${musicClip.musicArtist.trim()}`
          : musicClip.musicName.trim()
        : null;

      const mentions = Array.from(
        new Set([...selectedMentions, ...extractMentions(mode === 'story' ? textOverlay : caption)])
      );

      if (mode === 'post') {
        const { error: insErr } = await supabase.from('posts').insert({
          user_id: currentUserId,
          media_url: uploadedMediaUrl,
          media_type: isVideo ? 'video' : 'image',
          caption: caption.trim() || null,
          filter_name: filterName,
          music_name: fullMusicName,
          music_url: uploadedMusicUrl,
          mentions: mentions.length > 0 ? mentions : null,
          location: location.trim() || null,
        });
        if (insErr) throw insErr;
      } else if (mode === 'reel') {
        const { error: insErr } = await supabase.from('reels').insert({
          user_id: currentUserId,
          video_url: uploadedMediaUrl,
          caption: caption.trim() || null,
          audio_name: fullMusicName || 'Original audio',
          filter_name: filterName,
          music_url: uploadedMusicUrl,
          mentions: mentions.length > 0 ? mentions : null,
        });
        if (insErr) throw insErr;
      } else {
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        const { error: insErr } = await supabase.from('stories').insert({
          user_id: currentUserId,
          media_url: uploadedMediaUrl,
          media_type: isVideo ? 'video' : 'image',
          filter_name: filterName,
          music_name: fullMusicName,
          music_url: uploadedMusicUrl,
          mentions: mentions.length > 0 ? mentions : null,
          text_overlay: textOverlay.trim() || null,
          sticker_text: stickerText.trim() || null,
          location: location.trim() || null,
          expires_at: expiresAt,
        });
        if (insErr) throw insErr;
      }

      onToast(`${mode === 'post' ? 'Post' : mode === 'reel' ? 'Reel' : 'Story'} published`);
      onPublished(mode);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setUploading(false);
    }
  };

  const filterClass = getFilterClass(filterName);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-28 lg:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#F5F5F7]">Creative Studio</h1>
          <p className="text-sm text-[#9494A3] mt-0.5">
            Upload directly to your Jovix media bucket with live filters, audio, and mentions.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#14141B] border border-[#24242E] rounded-xl w-full sm:w-auto">
          {([
            { key: 'post', label: 'Post', icon: ImageIcon },
            { key: 'reel', label: 'Reel', icon: Film },
            { key: 'story', label: 'Story', icon: Clock },
          ] as const).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (key === 'story' && onOpenStoryEditor) {
                  onOpenStoryEditor();
                  return;
                }
                setMode(key);
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                mode === key
                  ? 'jovix-gradient text-white'
                  : 'text-[#9494A3] hover:text-[#F5F5F7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handlePublish} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Live Preview Column */}
        <div className="space-y-4">
          <div
            className={`relative w-full overflow-hidden rounded-2xl border border-[#24242E] bg-[#0F0F13] flex items-center justify-center ${
              mode === 'post' ? 'aspect-[4/5]' : 'aspect-[9/14] max-h-[540px]'
            }`}
          >
            {mediaPreview ? (
              <>
                {isVideo ? (
                  <video
                    src={mediaPreview}
                    playsInline
                    loop
                    autoPlay
                    muted
                    className={`w-full h-full object-cover ${filterClass}`}
                  />
                ) : (
                  <img
                    src={mediaPreview}
                    alt="Preview"
                    className={`w-full h-full object-cover ${filterClass}`}
                  />
                )}

                {mode === 'story' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 pointer-events-none">
                    {textOverlay.trim() && (
                      <p className="text-lg font-bold text-white text-center bg-black/50 backdrop-blur-sm px-4 py-2 rounded-2xl">
                        {textOverlay}
                      </p>
                    )}
                    {stickerText.trim() && (
                      <span className="text-sm font-bold text-white jovix-gradient px-3.5 py-1.5 rounded-xl -rotate-2">
                        {stickerText}
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
                    setMediaFile(null);
                    setMediaPreview(null);
                    setIsVideo(false);
                  }}
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Clear media"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-4">
                <div className="w-full max-w-xs grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="flex flex-col items-center justify-center gap-2 py-6 px-3 rounded-2xl jovix-gradient text-white shadow-lg hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Camera className="w-7 h-7" />
                    <span className="text-sm font-bold">Camera</span>
                    <span className="text-[10px] text-white/85">
                      {mode === 'reel' ? 'Record video' : 'Photo or video'}
                    </span>
                  </button>

                  <label className="flex flex-col items-center justify-center gap-2 py-6 px-3 rounded-2xl bg-[#18181F] border border-[#2C2C38] hover:border-[#EC4899]/60 text-[#F5F5F7] cursor-pointer transition-colors">
                    <Upload className="w-7 h-7 text-[#EC4899]" />
                    <span className="text-sm font-bold">Gallery</span>
                    <span className="text-[10px] text-[#9494A3]">
                      {mode === 'reel' ? 'MP4, MOV, WebM' : 'Photo or video'}
                    </span>
                    <input
                      type="file"
                      accept={mode === 'reel' ? 'video/*' : 'image/*,video/*'}
                      onChange={handleMediaPick}
                      className="sr-only"
                    />
                  </label>
                </div>
                <p className="text-xs text-[#9494A3]">
                  {mode === 'reel'
                    ? 'Capture live or upload a vertical video reel.'
                    : 'Capture live with the in-app camera or pick from your device.'}
                </p>
              </div>
            )}
          </div>

          {/* Horizontal Live Filters Carousel */}
          <div>
            <p className="text-xs font-medium text-[#9494A3] mb-2">Filters</p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {FILTER_PRESETS.map((preset) => {
                const active = filterName === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setFilterName(preset.name)}
                    className={`flex flex-col items-center gap-1.5 shrink-0 p-1.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'border-[#EC4899] bg-[#1A1320]'
                        : 'border-[#24242E] bg-[#0F0F13] hover:border-[#343442]'
                    }`}
                  >
                    <div
                      className={`w-14 h-14 rounded-lg overflow-hidden bg-gradient-to-br ${preset.previewBg}`}
                    >
                      {mediaPreview && !isVideo && (
                        <img
                          src={mediaPreview}
                          alt={preset.name}
                          className={`w-full h-full object-cover ${preset.className}`}
                        />
                      )}
                    </div>
                    <span className={`text-[11px] font-medium ${active ? 'text-[#F5F5F7]' : 'text-[#9494A3]'}`}>
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Details Column */}
        <div className="bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 space-y-4">
          {mode !== 'story' ? (
            <div className="relative">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#9494A3] mb-1.5">
                <AtSign className="w-3.5 h-3.5" />
                Caption (type @ to mention people)
              </label>
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a caption..."
                className="w-full p-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] resize-none"
              />
              {mentionQuery !== null && mentionResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 rounded-xl bg-[#18181F] border border-[#2E2E3A] shadow-2xl overflow-hidden z-20">
                  {mentionResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => insertMention(p.username)}
                      className="w-full px-3 py-2.5 flex items-center gap-2.5 hover:bg-[#242430] text-left cursor-pointer"
                    >
                      <Avatar src={p.avatar_url} username={p.username} size={28} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F5F7] truncate">@{p.username}</p>
                        {p.full_name && <p className="text-[11px] text-[#9494A3] truncate">{p.full_name}</p>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="relative">
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#9494A3] mb-1.5">
                  <Type className="w-3.5 h-3.5" />
                  Text overlay (type @ to mention)
                </label>
                <input
                  type="text"
                  value={textOverlay}
                  onChange={(e) => setTextOverlay(e.target.value)}
                  placeholder="Add text onto your story..."
                  className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
                />
                {mentionQuery !== null && mentionResults.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1 rounded-xl bg-[#18181F] border border-[#2E2E3A] shadow-2xl overflow-hidden z-20">
                    {mentionResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => insertMention(p.username)}
                        className="w-full px-3 py-2.5 flex items-center gap-2.5 hover:bg-[#242430] text-left cursor-pointer"
                      >
                        <Avatar src={p.avatar_url} username={p.username} size={28} />
                        <p className="text-xs font-semibold text-[#F5F5F7] truncate">@{p.username}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#9494A3] mb-1.5">
                  <Smile className="w-3.5 h-3.5" />
                  Mood sticker
                </label>
                <input
                  type="text"
                  value={stickerText}
                  onChange={(e) => setStickerText(e.target.value)}
                  placeholder="Custom sticker text..."
                  className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] mb-2"
                />
                <div className="flex flex-wrap gap-1.5">
                  {STICKER_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStickerText(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        stickerText === preset
                          ? 'jovix-gradient text-white'
                          : 'bg-[#18181F] text-[#C2C2CE] hover:text-white border border-[#262632]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Music Picker + 15s / 30s Clip Trimmer */}
          <MusicClipPicker value={musicClip} onChange={setMusicClip} onToast={onToast} />

          {/* Location (Post & Story) */}
          {mode !== 'reel' && (
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#9494A3] mb-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Add a location..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899]"
              />
            </div>
          )}

          {/* Selected mentions preview */}
          {selectedMentions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedMentions.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setSelectedMentions((prev) => prev.filter((x) => x !== u))}
                  className="inline-flex items-center gap-1 text-xs text-[#EC4899] bg-[#1C1422] border border-[#EC4899]/30 px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  @{u}
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading || !mediaFile}
            className="w-full h-12 rounded-xl jovix-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading to Supabase...</span>
              </>
            ) : (
              <span>Share {mode === 'post' ? 'post' : mode === 'reel' ? 'reel' : 'story'}</span>
            )}
          </button>
        </div>
      </form>

      {cameraOpen && (
        <LiveCameraModal
          mode={mode === 'reel' ? 'video_only' : 'photo_and_video'}
          onClose={() => setCameraOpen(false)}
          onCaptured={(file, capturedIsVideo) => {
            if (mediaPreview) URL.revokeObjectURL(mediaPreview);
            setMediaFile(file);
            setMediaPreview(URL.createObjectURL(file));
            setIsVideo(capturedIsVideo);
            setError(null);
            setCameraOpen(false);
          }}
        />
      )}
    </div>
  );
}
