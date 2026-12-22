import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Profile } from '../types/database';

export type CallType = 'audio' | 'video';
export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'active';

export interface ActiveCallSession {
  callId: string;
  peer: Profile;
  callType: CallType;
  direction: 'outgoing' | 'incoming';
  phase: Exclude<CallPhase, 'idle'>;
}

export type CallSignalEvent =
  | {
      type: 'invite';
      callId: string;
      callType: CallType;
      fromUserId: string;
      fromProfile: Profile;
      toUserId: string;
      sentAt: number;
    }
  | {
      type: 'accept';
      callId: string;
      fromUserId: string;
    }
  | {
      type: 'reject';
      callId: string;
      fromUserId: string;
      reason?: string;
    }
  | {
      type: 'cancel';
      callId: string;
      fromUserId: string;
    }
  | {
      type: 'hangup';
      callId: string;
      fromUserId: string;
    }
  | {
      type: 'offer';
      callId: string;
      fromUserId: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'answer';
      callId: string;
      fromUserId: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'ice-candidate';
      callId: string;
      fromUserId: string;
      candidate: RTCIceCandidateInit;
    }
  | {
      type: 'media-state';
      callId: string;
      fromUserId: string;
      muted: boolean;
      cameraOff: boolean;
    };

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export function createCallId(callerId: string, calleeId: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${callerId.slice(0, 8)}-${calleeId.slice(0, 8)}-${rand.slice(0, 12)}`;
}

/**
 * Sends a one-shot broadcast signal to a specific user's global call inbox channel (`calls:<userId>`).
 * Used for invite, cancel, reject so users receive incoming call overlays anywhere in the app.
 */
export async function sendUserCallSignal(targetUserId: string, payload: CallSignalEvent): Promise<void> {
  const channel: RealtimeChannel = supabase.channel(`calls:${targetUserId}`, {
    config: { broadcast: { self: false, ack: false } },
  });

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timeout = window.setTimeout(done, 2500);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        window.clearTimeout(timeout);
        done();
      }
    });
  });

  try {
    await channel.send({
      type: 'broadcast',
      event: 'call-signal',
      payload,
    });
  } finally {
    window.setTimeout(() => {
      supabase.removeChannel(channel).catch(() => {});
    }, 600);
  }
}

/**
 * Web Audio API ringtone synthesizer (no external mp3 required).
 * - 'incoming': rhythmic dual-tone pleasant Instagram-like ring.
 * - 'outgoing': soft periodic ringback tone.
 */
class RingtonePlayer {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private activeKind: 'incoming' | 'outgoing' | null = null;

  start(kind: 'incoming' | 'outgoing') {
    if (typeof window === 'undefined') return;
    if (this.activeKind === kind && this.intervalId !== null) return;
    this.stop();
    this.activeKind = kind;

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
    } catch {
      return;
    }

    const playBurst = () => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;

      if (kind === 'incoming') {
        const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = now + idx * 0.14;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.11, start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.38);
        });
      } else {
        // Outgoing soft ringback dual tone (440 + 480 Hz)
        [440, 480].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.045, now + 0.05);
          gain.gain.setValueAtTime(0.045, now + 0.72);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.9);
        });
      }
    };

    playBurst();
    this.intervalId = window.setInterval(playBurst, kind === 'incoming' ? 2200 : 3000);
  }

  stop() {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.activeKind = null;
  }
}

export const ringtonePlayer = new RingtonePlayer();

export function formatCallDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}
