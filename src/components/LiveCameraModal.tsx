import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  RefreshCw,
  Zap,
  ZapOff,
  Camera,
  Video,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface LiveCameraModalProps {
  /** Allow switching between photo & video, or lock to video for Reels */
  mode?: 'photo_and_video' | 'video_only';
  onClose: () => void;
  onCaptured: (file: File, isVideo: boolean) => void;
}

export function LiveCameraModal({
  mode = 'photo_and_video',
  onClose,
  onCaptured,
}: LiveCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef(false);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [flashOn, setFlashOn] = useState(false);
  const [flashPulse, setFlashPulse] = useState(false);
  const [captureKind, setCaptureKind] = useState<'photo' | 'video'>(
    mode === 'video_only' ? 'video' : 'photo'
  );
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors during teardown
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (facing: 'environment' | 'user') => {
      stopStream();
      setLoading(true);
      setErrorMsg(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg('Live camera is not supported in this browser. Use gallery upload instead.');
        setLoading(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1080 },
            height: { ideal: 1920 },
          },
          audio: true,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (flashOn && facing === 'environment') {
          const track = stream.getVideoTracks()[0];
          const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
          if (caps?.torch) {
            await track.applyConstraints({
              advanced: [{ torch: true } as MediaTrackConstraintSet],
            }).catch(() => {});
          }
        }
      } catch {
        // Retry without audio in case mic permission was denied
        try {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing } },
            audio: false,
          });
          streamRef.current = videoOnly;
          if (videoRef.current) {
            videoRef.current.srcObject = videoOnly;
            await videoRef.current.play().catch(() => {});
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error && err.name === 'NotAllowedError'
              ? 'Camera permission denied. Allow camera access in your browser settings.'
              : 'Could not start camera. Make sure a camera is connected and available.'
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [flashOn, stopStream]
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => stopStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode]);

  const toggleFlash = async () => {
    const next = !flashOn;
    setFlashOn(next);
    const track = streamRef.current?.getVideoTracks()[0];
    if (track) {
      const caps = track.getCapabilities?.() as { torch?: boolean } | undefined;
      if (caps?.torch) {
        try {
          await track.applyConstraints({
            advanced: [{ torch: next } as MediaTrackConstraintSet],
          });
        } catch {
          // Fallback to screen flash on photo capture
        }
      }
    }
  };

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const executeSnap = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (facingMode === 'user') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const file = new File([blob], `jovix-cam-${Date.now()}.jpg`, { type: 'image/jpeg' });
          stopStream();
          onCaptured(file, false);
        },
        'image/jpeg',
        0.92
      );
    };

    if (flashOn) {
      setFlashPulse(true);
      window.setTimeout(() => {
        executeSnap();
        setFlashPulse(false);
      }, 120);
    } else {
      executeSnap();
    }
  }, [facingMode, flashOn, onCaptured, stopStream]);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || recording) return;
    const preferredTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const mimeType = preferredTypes.find((t) =>
      typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)
    );
    try {
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalType = recorder.mimeType || 'video/webm';
        const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        if (blob.size > 0) {
          const file = new File([blob], `jovix-cam-${Date.now()}.${ext}`, { type: finalType });
          stopStream();
          onCaptured(file, true);
        }
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setRecordSec(0);
      timerRef.current = window.setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('Video recording is not supported in this browser.');
    }
  }, [onCaptured, recording, stopStream]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }, []);

  const handleShutterDown = () => {
    if (loading || errorMsg) return;
    if (recording) return;
    isHoldingRef.current = false;
    if (mode === 'photo_and_video' && captureKind === 'photo') {
      holdTimerRef.current = window.setTimeout(() => {
        isHoldingRef.current = true;
        startRecording();
      }, 320);
    }
  };

  const handleShutterUp = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingRef.current && recording) {
      isHoldingRef.current = false;
      stopRecording();
      return;
    }
    if (captureKind === 'video' || mode === 'video_only') {
      if (recording) stopRecording();
      else startRecording();
    } else if (!recording) {
      capturePhoto();
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black flex flex-col items-center justify-center">
      <div className="relative w-full h-full lg:w-[440px] lg:h-[min(92vh,840px)] lg:rounded-3xl overflow-hidden bg-[#050507] lg:border lg:border-[#24242E] flex flex-col">
        {/* Live Video Feed */}
        <div className="relative flex-1 bg-black overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
          />

          {/* Screen flash pulse */}
          {flashPulse && <div className="absolute inset-0 bg-white z-30 pointer-events-none" />}

          {/* Loading state */}
          {loading && !errorMsg && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 z-20 gap-3 text-white">
              <Loader2 className="w-7 h-7 animate-spin text-[#EC4899]" />
              <span className="text-xs font-medium text-white/80">Opening camera...</span>
            </div>
          )}

          {/* Error state */}
          {errorMsg && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09090D] z-20 px-8 text-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-white">Camera unavailable</p>
              <p className="text-xs text-[#9494A3] leading-relaxed">{errorMsg}</p>
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                className="mt-2 px-4 h-9 rounded-xl bg-[#1F1F29] border border-[#343442] text-xs font-semibold text-white cursor-pointer"
              >
                Try again
              </button>
            </div>
          )}

          {/* Top Bar */}
          <div className="absolute top-0 inset-x-0 px-4 pt-4 pt-safe flex items-center justify-between z-20 bg-gradient-to-b from-black/65 to-transparent pb-6">
            <button
              type="button"
              onClick={() => {
                stopStream();
                onClose();
              }}
              className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
              aria-label="Close camera"
            >
              <X className="w-5 h-5" />
            </button>

            {recording && (
              <div className="px-3 py-1 rounded-full bg-rose-600/90 text-white text-xs font-bold flex items-center gap-1.5 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>{formatTimer(recordSec)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={toggleFlash}
              className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors ${
                flashOn ? 'bg-[#FACC15] text-black' : 'bg-black/45 text-white'
              }`}
              aria-label={flashOn ? 'Turn flash off' : 'Turn flash on'}
            >
              {flashOn ? <Zap className="w-5 h-5 fill-current" /> : <ZapOff className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="bg-[#050507] px-6 pt-4 pb-6 pb-safe flex flex-col items-center gap-4 border-t border-white/5">
          {mode === 'photo_and_video' && !recording && (
            <div className="flex items-center gap-1 p-1 rounded-full bg-[#14141B] border border-[#262632]">
              <button
                type="button"
                onClick={() => setCaptureKind('photo')}
                className={`px-4 h-8 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                  captureKind === 'photo' ? 'jovix-gradient text-white' : 'text-[#9494A3]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setCaptureKind('video')}
                className={`px-4 h-8 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                  captureKind === 'video' ? 'jovix-gradient text-white' : 'text-[#9494A3]'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video</span>
              </button>
            </div>
          )}

          <div className="w-full flex items-center justify-between max-w-[280px]">
            <div className="w-12" />

            {/* Shutter button: tap for photo, hold or video mode for video */}
            <button
              type="button"
              onPointerDown={handleShutterDown}
              onPointerUp={handleShutterUp}
              onPointerCancel={() => {
                if (holdTimerRef.current) {
                  window.clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = null;
                }
              }}
              disabled={loading || Boolean(errorMsg)}
              className="w-[74px] h-[74px] rounded-full border-[4px] border-white/90 p-1 flex items-center justify-center cursor-pointer active:scale-95 transition-transform disabled:opacity-40"
              aria-label={recording ? 'Stop recording' : captureKind === 'video' ? 'Start recording' : 'Take photo'}
            >
              <span
                className={`transition-all duration-150 ${
                  recording
                    ? 'w-7 h-7 rounded-md bg-rose-500'
                    : captureKind === 'video'
                      ? 'w-full h-full rounded-full bg-rose-500'
                      : 'w-full h-full rounded-full bg-white'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setFacingMode((f) => (f === 'environment' ? 'user' : 'environment'))}
              disabled={recording}
              className="w-12 h-12 rounded-full bg-[#18181F] border border-[#2C2C38] flex items-center justify-center text-white cursor-pointer disabled:opacity-40"
              aria-label="Flip camera"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>

          <p className="text-[11px] text-[#9494A3]">
            {mode === 'video_only'
              ? recording
                ? 'Tap to stop recording'
                : 'Tap to record reel video'
              : recording
                ? 'Release or tap to stop'
                : captureKind === 'photo'
                  ? 'Tap for photo · Hold for video'
                  : 'Tap to start recording video'}
          </p>
        </div>
      </div>
    </div>
  );
}
