import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const coverArt = () => new File(['png'], 'cover.png', { type: 'image/png' });

test('shows the upload button to start with', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: /upload your cover art/i })).toBeInTheDocument();
});

test('shows the preview and controls after choosing an image', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.upload(screen.getByLabelText('Cover art file'), coverArt());

  expect(screen.getByRole('img', { name: /spinning record/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /change image/i })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /upload your cover art/i })).not.toBeInTheDocument();
});

test('remove returns to the upload screen and frees the image', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.upload(screen.getByLabelText('Cover art file'), coverArt());
  await user.click(screen.getByRole('button', { name: /remove/i }));

  expect(screen.getByRole('button', { name: /upload your cover art/i })).toBeInTheDocument();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
});

test('accepts an image dropped onto the page', () => {
  const { container } = render(<App />);

  fireEvent.drop(container.firstChild, { dataTransfer: { files: [coverArt()] } });

  expect(screen.getByRole('img', { name: /spinning record/i })).toBeInTheDocument();
});

test('rejects files that are not images', () => {
  render(<App />);

  fireEvent.change(screen.getByLabelText('Cover art file'), {
    target: { files: [new File(['%PDF'], 'notes.pdf', { type: 'application/pdf' })] },
  });

  expect(screen.getByRole('alert')).toHaveTextContent(/choose an image/i);
  expect(screen.getByRole('button', { name: /upload your cover art/i })).toBeInTheDocument();
});

test('every footer link has an accessible name', () => {
  render(<App />);
  const names = within(screen.getByRole('contentinfo'))
    .getAllByRole('link').map((link) => link.getAttribute('aria-label'));
  expect(names).toEqual([
    'YouTube',
    'Instagram',
    'Twitter',
    'Buy me a coffee',
    'Support on Ko-fi',
    'Donate Bitcoin',
    'Donate Ethereum',
    'Donate with PayPal',
  ]);
});

test('the landing page explains the tool and answers common questions', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/spinning vinyl video/i);
  expect(screen.getByRole('heading', { name: 'How it works' })).toBeInTheDocument();
  expect(screen.getByText('Is my artwork uploaded anywhere?')).toBeInTheDocument();
});
