// Tells the VinSpin backend that a video was created, for the owner's daily summary email
// (terraform/notifications.tf). Only the video's shape, length and format are sent:
// nothing about the visitor or their artwork.

// The `video_created_endpoint` Terraform output. Empty means notifications are off.
export const VIDEO_CREATED_URL = 'https://v0f6vb8x10.execute-api.eu-west-1.amazonaws.com/videos';

export function notifyVideoCreated(details, url = VIDEO_CREATED_URL) {
  if (!url || !import.meta.env.PROD || typeof navigator.sendBeacon !== 'function') return;
  try {
    // A plain-text beacon is a "simple" request: no CORS preflight, and it isn't
    // cancelled if the visitor leaves the page straight after downloading.
    navigator.sendBeacon(
      url,
      JSON.stringify({ shape: details.shape, length: details.length, format: details.format })
    );
  } catch {
    // Never let a failed notification affect the visitor.
  }
}
