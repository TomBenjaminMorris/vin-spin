// Draws one frame of the spinning-vinyl animation onto a canvas of any shape.
// The same function drives the on-screen preview and the exported video,
// so what people see is exactly what they download.

export const ROTATION_MS = 7000; // target time for one full turn

// Shapes offered for the video, sized to what each platform expects.
export const ASPECTS = [
  { id: '1x1', label: '1:1', use: 'Most feeds', width: 1080, height: 1080 },
  { id: '4x5', label: '4:5', use: 'Instagram feed', width: 1080, height: 1350 },
  { id: '9x16', label: '9:16', use: 'Reels, TikTok, Stories', width: 1080, height: 1920 },
  { id: '16x9', label: '16:9', use: 'YouTube', width: 1920, height: 1080 },
];

// Time per turn for a clip of `durationMs`. A clip must hold a whole number of turns to loop
// without a jump, so the speed is nudged to fit: 10s is one 10s turn, 15s is two 7.5s turns.
export function rotationPeriod(durationMs) {
  const turns = Math.max(1, Math.round(durationMs / ROTATION_MS));
  return durationMs / turns;
}

const VINYL = '#080808';

// Proportions carried over from the original CSS layout (in its pixels):
// cover 320, record 300, label 100, hole 10, cover overlapping the record by 70.
const GROUP_WIDTH = 320 + 300 - 70;
const GROUP_HEIGHT = 320;

export const ZOOM = { min: 0.5, max: 3.5, step: 0.05, default: 1 };
// Shifts the group across or down the frame, as a share of its width or height:
// -0.5 puts the group's centre on the left (or top) edge, 0.5 on the right (or bottom).
export const POSITION = { min: -0.5, max: 0.5, step: 0.01, default: 0 };

// How far right to shift the sleeve-and-record group, in the layout's own units (the group is 550 wide).
const OPTICAL_NUDGE = 10;

// Scales the sleeve-and-record group to fill most of the frame's width,
// without growing too tall in a landscape frame. Whole pixels keep the sleeve's edges crisp.
// Without the sleeve, the record sits alone in the centre at a similar overall size.
// `zoom` scales the group from there, about the frame's centre, and `x`/`y` move it (see POSITION).
function layout(width, height, sleeve, zoom = 1, x = 0, y = 0) {
  const groupWidth = sleeve ? GROUP_WIDTH : 300;
  const groupHeight = sleeve ? GROUP_HEIGHT : 300;
  const fill = sleeve ? 0.87 : 0.8;
  const scale = Math.min((width * fill) / groupWidth, (height * 0.62) / groupHeight) * zoom;
  const cover = Math.round(320 * scale);
  const record = Math.round(300 * scale);
  const overlap = Math.round(70 * scale);
  // The square sleeve looks heavier than the round record, so a group that is centred by measure
  // reads as sitting left. Nudge it right to centre it by eye.
  const nudge = sleeve ? OPTICAL_NUDGE * scale : 0;
  const shiftX = x * width;
  const left = Math.round((width - (cover + record - overlap)) / 2 + nudge + shiftX);
  const centreY = Math.round(height / 2 + y * height);
  return {
    scale,
    cover,
    record,
    label: Math.round(100 * scale),
    hole: Math.round(10 * scale),
    left,
    top: centreY - cover / 2,
    recordX: sleeve ? left + cover - overlap + record / 2 : Math.round(width / 2 + shiftX),
    centreY,
  };
}

// Centre-crops the image to a square, so non-square artwork is not squashed or letterboxed.
function drawSquare(ctx, img, x, y, size) {
  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, x, y, size, size);
}

function withShadow(ctx, scale, draw) {
  ctx.save();
  ctx.shadowColor = 'rgba(29, 29, 29, 0.5)';
  ctx.shadowBlur = 25 * scale;
  ctx.shadowOffsetX = 5 * scale;
  ctx.shadowOffsetY = 10 * scale;
  draw();
  ctx.restore();
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

// Fine concentric rings between the label and the rim.
function drawGrooves(ctx, l) {
  const step = 2.35 * l.scale;
  ctx.save();
  ctx.lineWidth = 1;
  let i = 0;
  for (let r = l.label / 2 + 7 * l.scale; r < l.record / 2 - 3.5 * l.scale; r += step, i += 1) {
    circle(ctx, l.recordX, l.centreY, r);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.025)';
    ctx.stroke();
  }
  // A slightly brighter ring marks the run-out before the label
  circle(ctx, l.recordX, l.centreY, l.label / 2 + 4.7 * l.scale);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.stroke();
  ctx.restore();
}

// Light catching the vinyl. It stays still while the label turns, as on a real turntable.
function drawSheen(ctx, l) {
  if (typeof ctx.createConicGradient !== 'function') return;
  const sheen = ctx.createConicGradient(-Math.PI / 4, l.recordX, l.centreY);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.08, 'rgba(255, 255, 255, 0.10)');
  sheen.addColorStop(0.16, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.58, 'rgba(255, 255, 255, 0.07)');
  sheen.addColorStop(0.66, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  circle(ctx, l.recordX, l.centreY, l.record / 2);
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();
}

// A small, heavily blurred copy of the artwork, made once and stretched to fill the frame.
const BG = 120;

export function createBlurredBackground(img) {
  const bg = document.createElement('canvas');
  bg.width = BG;
  bg.height = BG;
  const ctx = bg.getContext('2d');
  if (!ctx) return null;

  if ('filter' in ctx) {
    // Drawn oversize so the blur doesn't fade to transparent at the edges.
    ctx.filter = 'blur(10px)';
    drawSquare(ctx, img, -BG * 0.25, -BG * 0.25, BG * 1.5);
    return bg;
  }

  // Older Safari has no ctx.filter: shrink to a few pixels and let smoothing blur it back up.
  const tiny = document.createElement('canvas');
  tiny.width = 6;
  tiny.height = 6;
  drawSquare(tiny.getContext('2d'), img, 0, 0, 6);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tiny, 0, 0, BG, BG);
  return bg;
}

// `sleeve` false draws the spinning record on its own, without the cover beside it.
// `zoom` makes the sleeve and record larger or smaller (1 is the default size).
// `x` and `y` move them across and down the frame (0 is centred; see POSITION).
export function drawFrame(ctx, img, background, angle, { sleeve = true, zoom = 1, x = 0, y = 0 } = {}) {
  const { width, height } = ctx.canvas;
  const l = layout(width, height, sleeve, zoom, x, y);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  if (background) {
    // Cover the whole frame, whatever its shape
    const size = Math.max(width, height) * 1.1;
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(background, (width - size) / 2, (height - size) / 2, size, size);
    ctx.restore();
  }

  // Slight darkening so the sleeve and record stand out from the background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 0, width, height);

  // Record
  withShadow(ctx, l.scale, () => {
    circle(ctx, l.recordX, l.centreY, l.record / 2);
    ctx.fillStyle = VINYL;
    ctx.fill();
  });
  drawGrooves(ctx, l);
  drawSheen(ctx, l);

  // Spinning label
  ctx.save();
  ctx.translate(l.recordX, l.centreY);
  ctx.rotate(angle);
  circle(ctx, 0, 0, l.label / 2);
  ctx.clip();
  drawSquare(ctx, img, -l.label / 2, -l.label / 2, l.label);
  ctx.restore();

  circle(ctx, l.recordX, l.centreY, l.label / 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  circle(ctx, l.recordX, l.centreY, l.hole / 2);
  ctx.fillStyle = VINYL;
  ctx.fill();

  // Sleeve, drawn last so it sits over the record. The artwork casts the shadow itself:
  // a dark backing square would show as a thin line around the edges.
  if (sleeve) withShadow(ctx, l.scale, () => drawSquare(ctx, img, l.left, l.top, l.cover));
}
