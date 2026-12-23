/**
 * Reusable HTML5 Canvas slow-motion clip recorder & Web Share / Download exporter.
 * Shared across the Trick-Shot Pack (and future spin-offs like Blade Boomerang).
 */
export class CanvasClipRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private active = false;
  private shareOnFinish = false;
  private filePrefix = 'trickshot';
  private shareTitle = 'Trick Shot Replay';
  private onStatus?: (message: string) => void;
  private onStateChange?: (recording: boolean) => void;

  public get isRecording(): boolean {
    return this.active;
  }

  public start(
    canvas: HTMLCanvasElement,
    options: {
      filePrefix: string;
      shareTitle: string;
      shareWithFriend: boolean;
      onStatus?: (message: string) => void;
      onStateChange?: (recording: boolean) => void;
    }
  ): boolean {
    if (this.active) return false;
    this.filePrefix = options.filePrefix;
    this.shareTitle = options.shareTitle;
    this.shareOnFinish = options.shareWithFriend;
    this.onStatus = options.onStatus;
    this.onStateChange = options.onStateChange;

    if (
      typeof MediaRecorder === 'undefined' ||
      typeof canvas.captureStream !== 'function'
    ) {
      options.onStatus?.('Video recording unsupported — try Snapshot PNG');
      return false;
    }

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      this.chunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
      };
      recorder.onstop = () => {
        this.active = false;
        this.onStateChange?.(false);
        const blob = new Blob(this.chunks, {
          type: recorder.mimeType || 'video/webm',
        });
        this.chunks = [];
        void this.deliverBlob(blob);
      };

      this.mediaRecorder = recorder;
      this.active = true;
      this.onStateChange?.(true);
      recorder.start(100);
      return true;
    } catch {
      this.active = false;
      this.onStateChange?.(false);
      options.onStatus?.('Could not start video recorder');
      return false;
    }
  }

  public stop(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        this.active = false;
        this.onStateChange?.(false);
      }
    }
    this.mediaRecorder = null;
  }

  private async deliverBlob(blob: Blob): Promise<void> {
    if (blob.size === 0) return;
    const filename = `${this.filePrefix}.webm`;

    if (this.shareOnFinish && typeof navigator !== 'undefined' && navigator.share) {
      try {
        const file = new File([blob], filename, { type: blob.type || 'video/webm' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: this.shareTitle,
            text: `Watch my ${this.shareTitle}!`,
            files: [file],
          });
          this.onStatus?.('Shared trick-shot clip!');
          return;
        }
      } catch {
        // Fallback to download below
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    if (this.shareOnFinish && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(
          `Just cleared ${this.shareTitle}! Saved replay clip (${filename}).`
        );
        this.onStatus?.('Clip saved & share caption copied!');
        return;
      } catch {
        // ignore clipboard error
      }
    }
    this.onStatus?.('Slow-mo video clip saved!');
  }
}
