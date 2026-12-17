import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Player from './Player';
import { rotationPeriod } from './render';

beforeEach(() => {
  // Pretend the browser can record MP4, so the video controls appear.
  HTMLCanvasElement.prototype.captureStream = () => ({});
  vi.stubGlobal('MediaRecorder', { isTypeSupported: (type) => type === 'video/mp4' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete HTMLCanvasElement.prototype.captureStream;
});

const renderPlayer = () => render(<Player src="blob:mock" onReplace={() => {}} onRemove={() => {}} />);

test('every clip length holds a whole number of turns, close to 7s each', () => {
  for (const seconds of [5, 10, 15, 30, 60]) {
    const ms = seconds * 1000;
    const period = rotationPeriod(ms);
    expect(Number.isInteger(Math.round((ms / period) * 1e6) / 1e6)).toBe(true);
    expect(period).toBeGreaterThanOrEqual(5000);
    expect(period).toBeLessThanOrEqual(10000);
  }
});

test('the sleeve is on by default and can be switched off', async () => {
  const user = userEvent.setup();
  renderPlayer();
  expect(screen.getByRole('radio', { name: /sleeve \+ record/i })).toBeChecked();

  await user.click(screen.getByRole('radio', { name: /record only/i }));
  expect(screen.getByRole('radio', { name: /record only/i })).toBeChecked();
  expect(screen.getByRole('radio', { name: /sleeve \+ record/i })).not.toBeChecked();
});

test('zoom starts at 100% and can be changed', () => {
  renderPlayer();
  const slider = screen.getByRole('slider', { name: 'Zoom' });
  expect(slider).toHaveValue('1');
  expect(screen.getByText('100%')).toBeInTheDocument();

  fireEvent.change(slider, { target: { value: '1.25' } });
  expect(screen.getByText('125%')).toBeInTheDocument();
  expect(slider).toHaveAttribute('aria-valuetext', '125%');
});

test('the sleeve and record start centred and can be moved across and down', () => {
  renderPlayer();
  const across = screen.getByRole('slider', { name: 'Horizontal' });
  const down = screen.getByRole('slider', { name: 'Vertical' });
  expect(across).toHaveAttribute('aria-valuetext', 'Centre');
  expect(down).toHaveAttribute('aria-valuetext', 'Centre');

  fireEvent.change(across, { target: { value: '-0.12' } });
  fireEvent.change(down, { target: { value: '-0.08' } }); // left is down
  expect(across).toHaveAttribute('aria-valuetext', 'Left 12%');
  expect(down).toHaveAttribute('aria-valuetext', 'Down 8%');
  expect(screen.getByText('Left 12%')).toBeInTheDocument();
});

test('each slider gets a reset button once moved, which puts it back to its default', async () => {
  const user = userEvent.setup();
  renderPlayer();
  expect(screen.queryByRole('button', { name: /^reset/i })).not.toBeInTheDocument();

  fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } });
  fireEvent.change(screen.getByRole('slider', { name: 'Vertical' }), { target: { value: '0.3' } }); // up 30%
  expect(screen.getAllByRole('button', { name: /^reset/i })).toHaveLength(2);

  await user.click(screen.getByRole('button', { name: 'Reset zoom' }));
  expect(screen.getByRole('slider', { name: 'Zoom' })).toHaveValue('1');
  expect(screen.getByRole('slider', { name: 'Vertical' })).toHaveValue('0.3');
  expect(screen.queryByRole('button', { name: 'Reset zoom' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Reset vertical' }));
  expect(screen.getByRole('slider', { name: 'Vertical' })).toHaveValue('0');
});

test('choosing a shape resizes the canvas to that video size', async () => {
  const user = userEvent.setup();
  renderPlayer();
  const canvas = screen.getByRole('img', { name: /spinning record/i });
  // 9:16 is the default
  expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
  expect(screen.getByRole('radio', { name: /9:16/ })).toBeChecked();
  expect(screen.getByText(/reels, tiktok, stories/i)).toBeInTheDocument();

  await user.click(screen.getByRole('radio', { name: /1:1/ }));
  expect([canvas.width, canvas.height]).toEqual([1080, 1080]);

  await user.click(screen.getByRole('radio', { name: /16:9/ }));
  expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
});

test('hiding the tab stops the recording and explains why', async () => {
  const user = userEvent.setup();
  const stop = vi.fn(function () {
    this.state = 'inactive';
    this.onstop();
  });
  function FakeRecorder() {
    this.state = 'recording';
    this.start = () => {};
    this.stop = stop;
  }
  FakeRecorder.isTypeSupported = (type) => type === 'video/mp4';
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  HTMLCanvasElement.prototype.captureStream = () => ({ getTracks: () => [] });
  // jsdom never loads images; the button stays disabled until the artwork has loaded.
  vi.stubGlobal(
    'Image',
    class {
      set src(_) {
        setTimeout(() => this.onload?.());
      }
    }
  );

  renderPlayer();
  const create = screen.getByRole('button', { name: /download mp4/i });
  await waitFor(() => expect(create).toBeEnabled());
  await user.click(create);
  expect(screen.getByRole('status')).toHaveTextContent(/recording 10s video/i);

  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  delete document.visibilityState;

  expect(stop).toHaveBeenCalled();
  expect(await screen.findByRole('alert')).toHaveTextContent(/tab was hidden/i);
  expect(screen.getByRole('button', { name: /download mp4/i })).toBeInTheDocument();
});

test('one click records the video and downloads it', async () => {
  const user = userEvent.setup();
  let recorder;
  function FakeRecorder() {
    recorder = this;
    this.state = 'recording';
    this.start = () => {};
    this.stop = () => {
      this.state = 'inactive';
      this.ondataavailable({ data: new Blob(['video']) });
      this.onstop();
    };
  }
  FakeRecorder.isTypeSupported = (type) => type === 'video/mp4';
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  HTMLCanvasElement.prototype.captureStream = () => ({ getTracks: () => [] });
  vi.stubGlobal(
    'Image',
    class {
      set src(_) {
        setTimeout(() => this.onload?.());
      }
    }
  );
  const clicked = [];
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    clicked.push(this.download);
  });

  renderPlayer();
  const download = screen.getByRole('button', { name: /download mp4/i });
  await waitFor(() => expect(download).toBeEnabled());
  await user.click(download);
  recorder.stop();

  await waitFor(() => expect(clicked).toEqual(['vinspin-10s-9x16.mp4']));
  expect(screen.getByRole('status')).toHaveTextContent(/saved vinspin-10s-9x16\.mp4/i);
  expect(screen.getByRole('link', { name: /download again/i })).toHaveAttribute('download', 'vinspin-10s-9x16.mp4');
  click.mockRestore();
});
