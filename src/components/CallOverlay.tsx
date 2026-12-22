import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  SwitchCamera,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  type ActiveCallSession,
  type CallSignalEvent,
  RTC_CONFIG,
  formatCallDuration,
  ringtonePlayer,
  sendUserCallSignal,
} from '../lib/webrtcCall';
import type { Profile } from '../types/database';
import { Avatar } from './JovixPrimitives';

interface CallOverlayProps {
  session: ActiveCallSession;
  currentUserId: string;
  currentProfile: Profile | null;
  onAcceptIncoming: () => void;
  onEnd: (reason?: string) => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function CallOverlay({
  session,
  currentUserId,
  currentProfile,
  onAcceptIncoming,
  onEnd,
  onToast,
}: CallOverlayProps) {
  const { callId, peer, callType, direction, phase } = session;

  const [connState, setConnState] = useState<'calling' | 'connecting' | 'connected' | 'reconnecting'>(
    phase === 'active' ? 'connecting' : 'calling'
  );
  const [durationSec, setDurationSec] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(callType === 'audio');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [peerMuted, setPeerMuted] = useState(false);
  const [peerCameraOff, setPeerCameraOff] = useState(callType === 'audio');
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [hasLocalVideo, setHasLocalVideo] = useState(callType === 'video');
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Draggable PiP self-view position (offset from top-right default)
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);
  const pipDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const pipRef = useRef<HTMLDivElement | null>(null);

  // WebRTC & media refs
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const inviteSentRef = useRef(false);
  const acceptedSentRef = useRef(false);
  const offerSentRef = useRef(false);
  const cleanedUpRef = useRef(false);

  const attachLocalStream = useCallback((stream: MediaStream | null) => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      if (stream) localVideoRef.current.play().catch(() => {});
    }
  }, []);

  const attachRemoteStream = useCallback((stream: MediaStream | null) => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
      if (stream) remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = stream;
      if (stream) remoteAudioRef.current.play().catch(() => {});
    }
  }, []);

  const cleanupMediaAndRtc = useCallback(() => {
    if (cleanedUpRef.current) return;
    cleanedUpRef.current = true;
    ringtonePlayer.stop();
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // Ignore close errors
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((t) => t.stop());
      remoteStreamRef.current = null;
    }
    if (roomChannelRef.current) {
      supabase.removeChannel(roomChannelRef.current).catch(() => {});
      roomChannelRef.current = null;
    }
    pendingIceRef.current = [];
  }, []);

  const sendRoomSignal = useCallback(async (payload: CallSignalEvent) => {
    const ch = roomChannelRef.current;
    if (!ch) return;
    try {
      await ch.send({
        type: 'broadcast',
        event: 'call-signal',
        payload,
      });
    } catch {
      // Ignore transient broadcast failures
    }
  }, []);

  const finishCall = useCallback(
    async (notifyPeer: boolean, reason?: string) => {
      if (notifyPeer) {
        if (phase === 'outgoing') {
          sendUserCallSignal(peer.id, {
            type: 'cancel',
            callId,
            fromUserId: currentUserId,
          }).catch(() => {});
          await sendRoomSignal({
            type: 'cancel',
            callId,
            fromUserId: currentUserId,
          });
        } else if (phase === 'incoming') {
          sendUserCallSignal(peer.id, {
            type: 'reject',
            callId,
            fromUserId: currentUserId,
            reason: 'declined',
          }).catch(() => {});
          await sendRoomSignal({
            type: 'reject',
            callId,
            fromUserId: currentUserId,
            reason: 'declined',
          });
        } else {
          await sendRoomSignal({
            type: 'hangup',
            callId,
            fromUserId: currentUserId,
          });
        }
      }
      cleanupMediaAndRtc();
      onEnd(reason);
    },
    [callId, cleanupMediaAndRtc, currentUserId, onEnd, peer.id, phase, sendRoomSignal]
  );

  // Acquire local audio/video stream
  const ensureLocalMedia = useCallback(
    async (wantVideo: boolean): Promise<MediaStream | null> => {
      if (localStreamRef.current) {
        attachLocalStream(localStreamRef.current);
        return localStreamRef.current;
      }
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMediaError('Camera/microphone is unavailable on this browser.');
        return null;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: wantVideo
            ? { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 } }
            : false,
        });
        localStreamRef.current = stream;
        setHasLocalVideo(stream.getVideoTracks().length > 0);
        attachLocalStream(stream);
        return stream;
      } catch {
        // If video permission failed, gracefully fallback to audio-only
        if (wantVideo) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            localStreamRef.current = audioOnly;
            setHasLocalVideo(false);
            setIsCameraOff(true);
            setMediaError('Camera unavailable — continuing with audio.');
            onToast('Camera unavailable — switched to audio only', 'info');
            return audioOnly;
          } catch {
            setMediaError('Microphone permission denied.');
            onToast('Allow microphone access to join the call', 'error');
            return null;
          }
        }
        setMediaError('Microphone permission denied.');
        onToast('Allow microphone access to join the call', 'error');
        return null;
      }
    },
    [attachLocalStream, onToast]
  );

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current as MediaStream);
      });
    }

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        remoteStreamRef.current = stream;
        attachRemoteStream(stream);
        if (stream.getVideoTracks().length > 0) setHasRemoteVideo(true);
      } else {
        remoteStream.addTrack(event.track);
        attachRemoteStream(remoteStream);
        if (event.track.kind === 'video') setHasRemoteVideo(true);
      }
      setConnState('connected');
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendRoomSignal({
          type: 'ice-candidate',
          callId,
          fromUserId: currentUserId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setConnState('connected');
        ringtonePlayer.stop();
      } else if (pc.connectionState === 'disconnected') {
        setConnState('reconnecting');
      } else if (pc.connectionState === 'failed') {
        finishCall(true, 'Connection lost');
      }
    };

    return pc;
  }, [attachRemoteStream, callId, currentUserId, finishCall, sendRoomSignal]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription) return;
    while (pendingIceRef.current.length > 0) {
      const candidate = pendingIceRef.current.shift();
      if (candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore stale candidates
        }
      }
    }
  }, []);

  // Ringtone lifecycle based on call phase
  useEffect(() => {
    if (phase === 'incoming') {
      ringtonePlayer.start('incoming');
    } else if (phase === 'outgoing') {
      ringtonePlayer.start('outgoing');
    } else {
      ringtonePlayer.stop();
    }
  }, [phase]);

  // Auto-timeout unanswered outgoing calls after 45 seconds
  useEffect(() => {
    if (phase !== 'outgoing') return;
    const timer = window.setTimeout(() => {
      finishCall(true, 'No answer');
    }, 45000);
    return () => window.clearTimeout(timer);
  }, [phase, finishCall]);

  // Active call duration timer
  useEffect(() => {
    if (phase !== 'active') return;
    const interval = window.setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Subscribe to per-call room signaling channel & run WebRTC handshake
  useEffect(() => {
    cleanedUpRef.current = false;
    let active = true;

    const channel = supabase.channel(`call-room:${callId}`, {
      config: { broadcast: { self: false, ack: false } },
    });
    roomChannelRef.current = channel;

    channel
      .on('broadcast', { event: 'call-signal' }, async ({ payload }) => {
        if (!active || !payload) return;
        const msg = payload as CallSignalEvent;
        if (msg.fromUserId === currentUserId || msg.callId !== callId) return;

        if (msg.type === 'reject') {
          cleanupMediaAndRtc();
          onEnd(msg.reason === 'busy' ? 'User is on another call' : 'Call declined');
          return;
        }
        if (msg.type === 'cancel') {
          cleanupMediaAndRtc();
          onEnd('Call canceled');
          return;
        }
        if (msg.type === 'hangup') {
          cleanupMediaAndRtc();
          onEnd('Call ended');
          return;
        }
        if (msg.type === 'media-state') {
          setPeerMuted(msg.muted);
          setPeerCameraOff(msg.cameraOff);
          return;
        }

        if (msg.type === 'accept' && direction === 'outgoing' && !offerSentRef.current) {
          offerSentRef.current = true;
          ringtonePlayer.stop();
          setConnState('connecting');
          onAcceptIncoming(); // Transitions phase to 'active'
          await ensureLocalMedia(callType === 'video');
          const pc = ensurePeerConnection();
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
          });
          await pc.setLocalDescription(offer);
          await sendRoomSignal({
            type: 'offer',
            callId,
            fromUserId: currentUserId,
            sdp: offer,
          });
          return;
        }

        if (msg.type === 'offer' && direction === 'incoming') {
          setConnState('connecting');
          await ensureLocalMedia(callType === 'video');
          const pc = ensurePeerConnection();
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushPendingIce(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendRoomSignal({
            type: 'answer',
            callId,
            fromUserId: currentUserId,
            sdp: answer,
          });
          return;
        }

        if (msg.type === 'answer' && direction === 'outgoing') {
          const pc = pcRef.current;
          if (!pc) return;
          if (pc.signalingState !== 'stable') {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushPendingIce(pc);
          }
          setConnState('connected');
          return;
        }

        if (msg.type === 'ice-candidate') {
          const pc = pcRef.current;
          if (pc && pc.remoteDescription) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } catch {
              // Ignore invalid candidate
            }
          } else {
            pendingIceRef.current.push(msg.candidate);
          }
        }
      })
      .subscribe(async (status) => {
        if (!active || status !== 'SUBSCRIBED') return;

        if (direction === 'outgoing' && !inviteSentRef.current) {
          inviteSentRef.current = true;
          await ensureLocalMedia(callType === 'video');
          const myProfile: Profile = currentProfile || {
            id: currentUserId,
            username: 'user',
            full_name: null,
            bio: null,
            avatar_url: null,
            is_private: false,
            created_at: new Date().toISOString(),
          };
          await sendUserCallSignal(peer.id, {
            type: 'invite',
            callId,
            callType,
            fromUserId: currentUserId,
            fromProfile: myProfile,
            toUserId: peer.id,
            sentAt: Date.now(),
          });
        }
      });

    return () => {
      active = false;
      cleanupMediaAndRtc();
    };
    // Run once per callId session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callId]);

  // When callee accepts (phase switches to active on incoming call), acquire media & send 'accept'
  useEffect(() => {
    if (phase !== 'active' || direction !== 'incoming' || acceptedSentRef.current) return;
    acceptedSentRef.current = true;
    (async () => {
      setConnState('connecting');
      await ensureLocalMedia(callType === 'video');
      await sendRoomSignal({
        type: 'accept',
        callId,
        fromUserId: currentUserId,
      });
    })();
  }, [phase, direction, callType, callId, currentUserId, ensureLocalMedia, sendRoomSignal]);

  // Keep video elements bound across phase transitions
  useEffect(() => {
    if (localStreamRef.current) attachLocalStream(localStreamRef.current);
    if (remoteStreamRef.current) attachRemoteStream(remoteStreamRef.current);
  }, [phase, isCameraOff, attachLocalStream, attachRemoteStream]);

  // Controls
  const toggleMic = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    sendRoomSignal({
      type: 'media-state',
      callId,
      fromUserId: currentUserId,
      muted: nextMuted,
      cameraOff: isCameraOff,
    });
  };

  const toggleCamera = async () => {
    const stream = localStreamRef.current;
    const videoTracks = stream?.getVideoTracks() || [];

    if (videoTracks.length === 0) {
      // Upgrading an audio call to video dynamically
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 720 }, height: { ideal: 1280 } },
        });
        const newTrack = camStream.getVideoTracks()[0];
        if (!newTrack) return;
        if (localStreamRef.current) {
          localStreamRef.current.addTrack(newTrack);
          attachLocalStream(localStreamRef.current);
        }
        const pc = pcRef.current;
        if (pc) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newTrack);
          } else {
            pc.addTrack(newTrack, localStreamRef.current as MediaStream);
          }
        }
        setHasLocalVideo(true);
        setIsCameraOff(false);
        sendRoomSignal({
          type: 'media-state',
          callId,
          fromUserId: currentUserId,
          muted: isMuted,
          cameraOff: false,
        });
      } catch {
        onToast('Camera permission denied', 'error');
      }
      return;
    }

    const nextOff = !isCameraOff;
    setIsCameraOff(nextOff);
    videoTracks.forEach((t) => {
      t.enabled = !nextOff;
    });
    sendRoomSignal({
      type: 'media-state',
      callId,
      fromUserId: currentUserId,
      muted: isMuted,
      cameraOff: nextOff,
    });
  };

  const switchCamera = async () => {
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 720 }, height: { ideal: 1280 } },
      });
      const newTrack = camStream.getVideoTracks()[0];
      if (!newTrack) return;

      const pc = pcRef.current;
      if (pc) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(newTrack);
        }
      }

      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((old) => {
          old.stop();
          localStreamRef.current?.removeTrack(old);
        });
        localStreamRef.current.addTrack(newTrack);
        newTrack.enabled = !isCameraOff;
        attachLocalStream(localStreamRef.current);
      }
      setFacingMode(nextFacing);
      setHasLocalVideo(true);
    } catch {
      onToast('Could not switch camera on this device', 'info');
    }
  };

  const toggleSpeaker = async () => {
    const next = !isSpeakerOn;
    setIsSpeakerOn(next);
    const audioEl = remoteAudioRef.current as (HTMLAudioElement & {
      setSinkId?: (id: string) => Promise<void>;
    }) | null;
    if (audioEl) {
      audioEl.volume = next ? 1 : 0.35;
      if (typeof audioEl.setSinkId === 'function' && navigator.mediaDevices?.enumerateDevices) {
        try {
          const devs = await navigator.mediaDevices.enumerateDevices();
          const outputs = devs.filter((d) => d.kind === 'audiooutput');
          if (outputs.length > 1) {
            const preferred = next ? outputs[0] : outputs[1];
            await audioEl.setSinkId(preferred.deviceId);
          }
        } catch {
          // Device routing not supported in this browser
        }
      }
    }
  };

  // Draggable PiP handlers
  const handlePipPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = pipRef.current?.getBoundingClientRect();
    if (!rect) return;
    pipDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePipPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = pipDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const width = pipRef.current?.offsetWidth || 112;
    const height = pipRef.current?.offsetHeight || 160;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextX = Math.max(12, Math.min(window.innerWidth - width - 12, drag.originX + dx));
    const nextY = Math.max(68, Math.min(window.innerHeight - height - 120, drag.originY + dy));
    setPipPos({ x: nextX, y: nextY });
  };

  const handlePipPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pipDragRef.current?.pointerId === e.pointerId) {
      pipDragRef.current = null;
    }
  };

  const showRemoteVideoFeed = phase === 'active' && hasRemoteVideo && !peerCameraOff;
  const statusLabel =
    phase === 'incoming'
      ? `Incoming ${callType === 'video' ? 'video' : 'audio'} call`
      : phase === 'outgoing'
      ? 'Calling...'
      : connState === 'connected'
      ? formatCallDuration(durationSec)
      : connState === 'reconnecting'
      ? 'Reconnecting...'
      : 'Connecting...';

  return (
    <div className="fixed inset-0 z-[160] bg-[#06060A] text-white flex flex-col justify-between overflow-hidden select-none">
      {/* Hidden dedicated audio playback element */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Full-screen background: Remote video feed OR ambient blurred avatar backdrop */}
      {showRemoteVideoFeed ? (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="absolute inset-0 w-full h-full object-cover bg-black"
        />
      ) : (
        <>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="hidden"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#171225] via-[#0B0B11] to-[#050507]" />
          <div
            className="absolute inset-0 opacity-25 blur-3xl scale-125 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 30% 25%, #FF6B2B 0%, transparent 45%), radial-gradient(circle at 75% 40%, #EC4899 0%, transparent 48%), radial-gradient(circle at 50% 80%, #8B5CF6 0%, transparent 50%)',
            }}
          />
        </>
      )}

      {/* Subtle gradient scrims for crisp legibility */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/75 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 via-black/45 to-transparent pointer-events-none" />

      {/* Top Bar */}
      <header className="relative z-20 px-5 pt-6 pt-safe flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white truncate">
              {peer.full_name || peer.username}
            </h2>
            {peerMuted && phase === 'active' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 border border-white/15 text-[11px] text-rose-300">
                <MicOff className="w-3 h-3" />
                Muted
              </span>
            )}
          </div>
          <p className="text-xs font-medium text-white/80 tabular-nums flex items-center gap-1.5 mt-0.5">
            {callType === 'video' ? (
              <Video className="w-3.5 h-3.5 text-[#EC4899]" />
            ) : (
              <Phone className="w-3.5 h-3.5 text-[#FF6B2B]" />
            )}
            <span>{statusLabel}</span>
          </p>
        </div>

        {phase === 'active' && hasLocalVideo && !isCameraOff && (
          <button
            type="button"
            onClick={switchCamera}
            className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
            aria-label="Switch camera"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>
        )}
      </header>

      {/* Center Caller Avatar (shown on Incoming, Outgoing, Audio Call, or when Remote Video is off) */}
      {!showRemoteVideoFeed && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
          <div className="relative flex items-center justify-center mb-6">
            {(phase === 'incoming' || phase === 'outgoing' || connState === 'connecting') && (
              <>
                <span className="absolute w-36 h-36 rounded-full border-2 border-[#EC4899]/50 animate-ping" />
                <span
                  className="absolute w-44 h-44 rounded-full border border-[#8B5CF6]/35 animate-pulse"
                />
              </>
            )}
            {phase === 'active' && (
              <span className="absolute w-36 h-36 rounded-full bg-[#EC4899]/15 animate-pulse" />
            )}
            <div className="relative z-10">
              <Avatar
                src={peer.avatar_url}
                username={peer.username}
                size={112}
                ring
              />
            </div>
          </div>

          <h3 className="text-2xl font-bold text-white tracking-tight">
            {peer.full_name || peer.username}
          </h3>
          <p className="text-sm text-white/65 mt-1">@{peer.username}</p>
          <p className="text-sm font-medium text-[#F5F5F7] mt-4 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10 tabular-nums">
            {statusLabel}
          </p>
          {mediaError && (
            <p className="text-xs text-amber-300 mt-3 max-w-xs">{mediaError}</p>
          )}
        </div>
      )}

      {/* Draggable Picture-in-Picture Local Self-View (Video active or outgoing preview) */}
      {(phase === 'active' || phase === 'outgoing') && hasLocalVideo && !isCameraOff && (
        <div
          ref={pipRef}
          onPointerDown={handlePipPointerDown}
          onPointerMove={handlePipPointerMove}
          onPointerUp={handlePipPointerUp}
          onPointerCancel={handlePipPointerUp}
          style={
            pipPos
              ? { left: `${pipPos.x}px`, top: `${pipPos.y}px` }
              : { right: '16px', top: '84px' }
          }
          className="fixed z-30 w-[108px] h-[156px] sm:w-[126px] sm:h-[180px] rounded-2xl overflow-hidden bg-black border-2 border-white/25 shadow-2xl cursor-grab active:cursor-grabbing touch-none"
          aria-label="Your camera preview — drag to move"
        >
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
          />
          {isMuted && (
            <span className="absolute bottom-2 left-2 w-6 h-6 rounded-full bg-black/65 flex items-center justify-center text-rose-400">
              <MicOff className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      )}

      {/* Keep hidden local video mounted when audio-only/camera-off so srcObject stays valid */}
      {!(phase === 'active' || phase === 'outgoing') || !hasLocalVideo || isCameraOff ? (
        <video ref={localVideoRef} autoPlay playsInline muted className="hidden" />
      ) : null}

      {/* Bottom Controls */}
      <footer className="relative z-20 px-6 pb-10 pb-safe">
        {phase === 'incoming' ? (
          <div className="flex items-center justify-center gap-12">
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => finishCall(true, 'Call declined')}
                className="w-16 h-16 rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 transition-all flex items-center justify-center shadow-lg shadow-red-500/35 cursor-pointer"
                aria-label="Decline call"
              >
                <PhoneOff className="w-7 h-7 text-white" />
              </button>
              <span className="text-xs font-semibold text-white/85">Decline</span>
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  ringtonePlayer.stop();
                  onAcceptIncoming();
                }}
                className="w-16 h-16 rounded-full bg-[#22C55E] hover:bg-[#16A34A] active:scale-95 transition-all flex items-center justify-center shadow-lg shadow-emerald-500/35 cursor-pointer"
                aria-label="Accept call"
              >
                {callType === 'video' ? (
                  <Video className="w-7 h-7 text-white" />
                ) : (
                  <Phone className="w-7 h-7 text-white" />
                )}
              </button>
              <span className="text-xs font-semibold text-white/85">Accept</span>
            </div>
          </div>
        ) : phase === 'outgoing' ? (
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => finishCall(true, 'Call canceled')}
              className="w-16 h-16 rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 transition-all flex items-center justify-center shadow-lg shadow-red-500/35 cursor-pointer"
              aria-label="Cancel call"
            >
              <PhoneOff className="w-7 h-7 text-white" />
            </button>
            <span className="text-xs font-semibold text-white/85">Cancel</span>
          </div>
        ) : (
          <div className="max-w-md mx-auto bg-black/50 backdrop-blur-xl border border-white/15 rounded-full px-3 py-2.5 flex items-center justify-around gap-2 shadow-2xl">
            <button
              type="button"
              onClick={toggleMic}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isMuted ? 'bg-white text-black' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={toggleCamera}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isCameraOff ? 'bg-white text-black' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
              title={isCameraOff ? 'Camera on' : 'Camera off'}
            >
              {isCameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={switchCamera}
              disabled={isCameraOff || !hasLocalVideo}
              className="w-12 h-12 rounded-full bg-white/15 text-white hover:bg-white/25 disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Flip camera"
              title="Flip camera"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={toggleSpeaker}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                !isSpeakerOn ? 'bg-white text-black' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={isSpeakerOn ? 'Switch speaker off' : 'Switch speaker on'}
              title={isSpeakerOn ? 'Speaker on' : 'Speaker off'}
            >
              {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => finishCall(true, 'Call ended')}
              className="w-12 h-12 rounded-full bg-[#EF4444] hover:bg-[#DC2626] active:scale-95 text-white flex items-center justify-center transition-all shadow-lg shadow-red-500/35 cursor-pointer"
              aria-label="End call"
              title="End call"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
