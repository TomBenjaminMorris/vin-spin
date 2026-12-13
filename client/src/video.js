// MP4 first: Instagram and most other platforms reject WebM uploads.
// Chrome 126+ and Safari record MP4; Firefox only records WebM.
const FORMATS = [
  { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
  { mimeType: 'video/mp4', extension: 'mp4' },
  { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
  { mimeType: 'video/webm', extension: 'webm' },
];

// Returns the best format this browser can record a canvas in, or null if it cannot record at all.
export function pickVideoFormat() {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof HTMLCanvasElement === 'undefined' ||
    typeof HTMLCanvasElement.prototype.captureStream !== 'function'
  ) {
    return null;
  }
  return FORMATS.find((format) => MediaRecorder.isTypeSupported(format.mimeType)) ?? null;
}

// Records the canvas for `durationMs` and resolves with the video as a Blob.
// Aborting `signal` stops early and rejects with an AbortError.
export function recordCanvas(canvas, format, durationMs, signal) {
  return new Promise((resolve, reject) => {
    let cancelled = false;
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, {
      mimeType: format.mimeType,
      videoBitsPerSecond: 8_000_000,
    });
    const chunks = [];

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = (event) => {
      stream.getTracks().forEach((track) => track.stop());
      reject(event.error ?? new Error('Recording failed'));
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (cancelled) reject(new DOMException('Recording cancelled', 'AbortError'));
      else resolve(new Blob(chunks, { type: format.mimeType }));
    };

    recorder.start();
    const timer = setTimeout(() => recorder.stop(), durationMs);
    signal?.addEventListener(
      'abort',
      () => {
        cancelled = true;
        clearTimeout(timer);
        if (recorder.state !== 'inactive') recorder.stop();
      },
      { once: true }
    );
  });
}
