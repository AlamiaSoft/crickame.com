import { useCallback, useEffect, useRef, useState } from 'react';

export type ReplayShareFeedback = 'IDLE' | 'COPIED' | 'RECORDING' | 'SAVED';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
  /** Optional combined clipboard text; defaults to `${text}\n${url}` */
  clipboardText?: string;
}

function pickSupportedMimeType(hasAudio: boolean): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = hasAudio
    ? [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9',
        'video/webm',
      ]
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore unsupported check
    }
  }
  return '';
}

export function useReplayShare() {
  const [feedback, setFeedback] = useState<ReplayShareFeedback>('IDLE');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const isRecordingRef = useRef<boolean>(false);
  const chunksRef = useRef<BlobPart[]>([]);
  const resetTimerRef = useRef<number | null>(null);

  const scheduleIdleReset = useCallback((ms = 2200) => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setFeedback('IDLE');
      resetTimerRef.current = null;
    }, ms);
  }, []);

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
  }, []);

  const startRecording = useCallback(
    (
      canvas: HTMLCanvasElement | null,
      filename: string,
      audioStream?: MediaStream | null,
      fps = 60
    ): boolean => {
      stopRecording();
      if (!canvas || typeof MediaRecorder === 'undefined') return false;

      try {
        const videoStream = canvas.captureStream(fps);
        const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
        let hasAudio = false;

        if (audioStream) {
          const audioTracks = audioStream.getAudioTracks();
          if (audioTracks.length > 0) {
            tracks.push(...audioTracks);
            hasAudio = true;
          }
        }

        const combinedStream = new MediaStream(tracks);
        const mimeType = pickSupportedMimeType(hasAudio);
        const rec = mimeType
          ? new MediaRecorder(combinedStream, { mimeType })
          : new MediaRecorder(combinedStream);

        chunksRef.current = [];
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        rec.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
          if (blob.size > 0) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename.endsWith('.webm') ? filename : `${filename}.webm`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(url), 4000);
            setFeedback('SAVED');
            scheduleIdleReset(2400);
          } else {
            setFeedback('IDLE');
          }
          recorderRef.current = null;
          isRecordingRef.current = false;
        };

        recorderRef.current = rec;
        isRecordingRef.current = true;
        rec.start();
        setFeedback('RECORDING');
        return true;
      } catch {
        isRecordingRef.current = false;
        setFeedback('IDLE');
        return false;
      }
    },
    [scheduleIdleReset, stopRecording]
  );

  const share = useCallback(
    async (payload: SharePayload): Promise<void> => {
      const clipboardBody = payload.clipboardText ?? `${payload.text}\n${payload.url}`;

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: payload.title,
            text: payload.text,
            url: payload.url,
          });
          setFeedback('COPIED');
          scheduleIdleReset(2000);
          return;
        } catch {
          // User cancelled native share or unavailable — fall through to clipboard copy
        }
      }

      try {
        await navigator.clipboard.writeText(clipboardBody);
        setFeedback('COPIED');
        scheduleIdleReset(2200);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = clipboardBody;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          setFeedback('COPIED');
          scheduleIdleReset(2200);
        } catch {
          // ignore
        }
        document.body.removeChild(ta);
      }
    },
    [scheduleIdleReset]
  );

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      const rec = recorderRef.current;
      if (rec && rec.state === 'recording') {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    feedback,
    isRecording: feedback === 'RECORDING',
    isRecordingRef,
    startRecording,
    stopRecording,
    share,
  };
}
