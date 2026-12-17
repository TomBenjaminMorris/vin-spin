import { useEffect, useRef, useState } from 'react';
import { ASPECTS, POSITION, ZOOM, createBlurredBackground, drawFrame, rotationPeriod } from './render';
import { pickVideoFormat, recordCanvas } from './video';
import { notifyVideoCreated } from './notify';
import { DownloadIcon } from './icons';
import { LengthPicker, RangeSlider, ShapePicker, StylePicker, formatOffset, formatZoom } from './Choices';

export const LENGTHS = [5, 10, 15, 30, 60]; // seconds
const DEFAULT_LENGTH = 10;
const DEFAULT_ASPECT = '9x16'; // Reels, TikTok and Stories
export const STYLES = [
  { id: 'sleeve', label: 'Sleeve + Record' },
  { id: 'record', label: 'Record Only' },
];

// Hands the finished video to the browser's download manager without a second click.
function saveFile({ url, filename }) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export default function Player({ src, onReplace, onRemove }) {
  const canvasRef = useRef(null);
  const [image, setImage] = useState(null);
  const [format] = useState(pickVideoFormat);
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [aspectId, setAspectId] = useState(DEFAULT_ASPECT);
  const aspect = ASPECTS.find((a) => a.id === aspectId);
  const [styleId, setStyleId] = useState('sleeve');
  const [zoom, setZoom] = useState(ZOOM.default);
  const [offsetX, setOffsetX] = useState(POSITION.default);
  const [offsetY, setOffsetY] = useState(POSITION.default);
  const [recording, setRecording] = useState(false);
  const [video, setVideo] = useState(null); // { url, filename, length }
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  // The preview spins at the same speed the video will, so read the period on every frame.
  const periodRef = useRef(rotationPeriod(DEFAULT_LENGTH * 1000));
  periodRef.current = rotationPeriod(length * 1000);
  // Likewise the style, zoom and position, so changing them doesn't restart the animation.
  const drawOptionsRef = useRef(null);
  drawOptionsRef.current = { sleeve: styleId === 'sleeve', zoom, x: offsetX, y: offsetY };

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setError('That image could not be read. Try a PNG or JPEG.');
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !image) return undefined;

    const background = createBlurredBackground(image);
    // Angle is accumulated rather than computed from start time, so changing speed doesn't jump.
    let angle = 0;
    let last = performance.now();
    let frame;
    const tick = (now) => {
      angle += ((now - last) / periodRef.current) * Math.PI * 2;
      last = now;
      drawFrame(ctx, image, background, angle, drawOptionsRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [image]);

  useEffect(() => () => video && URL.revokeObjectURL(video.url), [video]);
  useEffect(() => () => abortRef.current?.abort(), []);

  // A download made with the old settings would be misleading, so drop it.
  function chooseLength(seconds) {
    setLength(seconds);
    setVideo(null);
  }

  function chooseAspect(id) {
    setAspectId(id);
    setVideo(null);
  }

  function chooseStyle(id) {
    setStyleId(id);
    setVideo(null);
  }

  // Each slider setting also drops a download made with the old setting.
  const adjust = (set) => (value) => {
    set(value);
    setVideo(null);
  };

  async function exportVideo() {
    setError('');
    setVideo(null);
    setRecording(true);
    const controller = new AbortController();
    abortRef.current = controller;

    // Browsers stop drawing in hidden tabs, which would leave a short or frozen video.
    let hidden = false;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hidden = true;
        controller.abort();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    try {
      const blob = await recordCanvas(canvasRef.current, format, length * 1000, controller.signal);
      const saved = {
        url: URL.createObjectURL(blob),
        filename: `vinspin-${length}s-${aspect.id}.${format.extension}`,
      };
      setVideo(saved);
      saveFile(saved);
      notifyVideoCreated({ shape: aspect.id, length, format: format.extension });
    } catch (err) {
      if (hidden) setError('Recording stopped because the tab was hidden. Keep VinSpin on screen while it records.');
      else if (err?.name !== 'AbortError') setError('Recording failed. Please try again, or try another browser.');
    } finally {
      document.removeEventListener('visibilitychange', onVisibility);
      abortRef.current = null;
      setRecording(false);
    }
  }

  const extension = format?.extension.toUpperCase();

  return (
    <div className="player" style={{ '--ratio': aspect.width / aspect.height }}>
      <div className="preview-box">
        <div className="preview-frame">
          <canvas
            ref={canvasRef}
            width={aspect.width}
            height={aspect.height}
            className="preview"
            role="img"
            aria-label="Animated preview of your cover art on a spinning record"
          />
        </div>
      </div>

      <aside className="panel" aria-label="Video settings">
        <ShapePicker aspects={ASPECTS} value={aspectId} onChange={chooseAspect} disabled={recording} />
        <StylePicker styles={STYLES} value={styleId} onChange={chooseStyle} disabled={recording} />
        <RangeSlider
          label="Zoom"
          range={ZOOM}
          value={zoom}
          onChange={adjust(setZoom)}
          format={formatZoom}
          disabled={recording}
        />
        <RangeSlider
          label="Horizontal"
          range={POSITION}
          value={offsetX}
          onChange={adjust(setOffsetX)}
          format={formatOffset('Left', 'Right')}
          disabled={recording}
        />
        {/* Right is up, as on a graph, so the slider shows the drawing offset (down is positive) negated */}
        <RangeSlider
          label="Vertical"
          range={POSITION}
          value={-offsetY}
          onChange={adjust((value) => setOffsetY(-value))}
          format={formatOffset('Down', 'Up')}
          disabled={recording}
        />
        {format && <LengthPicker lengths={LENGTHS} value={length} onChange={chooseLength} disabled={recording} />}

        <div className="panel-actions">
          {recording && (
            <>
              <div className="recording" role="status">
                <span className="recording-label">Recording {length}s video…</span>
                <span className="progress" style={{ animationDuration: `${length}s` }} />
              </div>
              <button className="button ghost" onClick={() => abortRef.current?.abort()}>
                Cancel
              </button>
            </>
          )}
          {!recording && format && (
            <button className="button primary" onClick={exportVideo} disabled={!image}>
              {DownloadIcon}
              Download {extension}
            </button>
          )}
          {!recording && video && (
            <p className="message" role="status">
              Saved {video.filename}. Not in your downloads?{' '}
              <a href={video.url} download={video.filename}>
                Download again
              </a>
            </p>
          )}
          {!format && <p className="message">This browser can’t record video. Try Chrome or Safari.</p>}
          {format?.extension === 'webm' && (
            <p className="message">This browser saves WebM, which Instagram doesn’t accept. Use Chrome or Safari for MP4.</p>
          )}
          {error && (
            <p className="message error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="panel-image">
          <button className="button ghost" onClick={onReplace} disabled={recording}>
            Change Image
          </button>
          <button className="button ghost" onClick={onRemove} disabled={recording}>
            Remove
          </button>
        </div>
      </aside>
    </div>
  );
}
