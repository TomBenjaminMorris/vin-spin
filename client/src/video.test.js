import { afterEach, expect, test, vi } from 'vitest';
import { pickVideoFormat } from './video';

afterEach(() => {
  vi.unstubAllGlobals();
  delete HTMLCanvasElement.prototype.captureStream;
});

function stubRecorder(supported) {
  HTMLCanvasElement.prototype.captureStream = () => ({});
  vi.stubGlobal('MediaRecorder', { isTypeSupported: (type) => supported.includes(type) });
}

test('returns null when the browser cannot record', () => {
  expect(pickVideoFormat()).toBeNull();
});

test('prefers MP4 when it is available', () => {
  stubRecorder(['video/webm', 'video/mp4']);
  expect(pickVideoFormat()).toEqual({ mimeType: 'video/mp4', extension: 'mp4' });
});

test('falls back to WebM', () => {
  stubRecorder(['video/webm;codecs=vp9', 'video/webm']);
  expect(pickVideoFormat()).toEqual({ mimeType: 'video/webm;codecs=vp9', extension: 'webm' });
});
