import { afterEach, expect, test, vi } from 'vitest';
import { notifyVideoCreated } from './notify';

afterEach(() => {
  vi.unstubAllEnvs();
  delete navigator.sendBeacon;
});

const details = { shape: '9x16', length: 10, format: 'mp4', extra: 'ignored' };

test('sends only shape, length and format in production', () => {
  vi.stubEnv('PROD', true);
  navigator.sendBeacon = vi.fn(() => true);

  notifyVideoCreated(details, 'https://example.test/videos');

  expect(navigator.sendBeacon).toHaveBeenCalledWith(
    'https://example.test/videos',
    JSON.stringify({ shape: '9x16', length: 10, format: 'mp4' })
  );
});

test('does nothing outside production or without an endpoint', () => {
  navigator.sendBeacon = vi.fn(() => true);

  // Tests run as a non-production build (import.meta.env.PROD is false).
  // (vi.stubEnv('PROD', false) would store the truthy string "false" in this Vitest version.)
  notifyVideoCreated(details, 'https://example.test/videos');
  vi.stubEnv('PROD', true);
  notifyVideoCreated(details, '');

  expect(navigator.sendBeacon).not.toHaveBeenCalled();
});

test('a failing beacon never throws', () => {
  vi.stubEnv('PROD', true);
  navigator.sendBeacon = () => {
    throw new Error('blocked');
  };
  expect(() => notifyVideoCreated(details, 'https://example.test/videos')).not.toThrow();
});
