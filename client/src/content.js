// Landing-page copy. The FAQ is also emitted as JSON-LD by scripts/prerender.js,
// so the structured data always matches what visitors see.

export const SITE_URL = 'https://www.vinsp.in/';

export const STEPS = [
  {
    title: 'Upload your cover art',
    body: 'Choose or drag in your album, EP or single artwork. Square images work best; others are centre-cropped.',
  },
  {
    title: 'Pick a shape and length',
    body: 'Vertical 9:16 for Reels, TikTok and Stories, 4:5 or 1:1 for feeds, or 16:9 for YouTube. Clips run from 5 to 60 seconds.',
  },
  {
    title: 'Download your video',
    body: 'VinSpin records your artwork on a spinning vinyl record, with or without the sleeve beside it, and gives you a video file, ready to post.',
  },
];

export const FAQ = [
  {
    question: 'Is VinSpin free?',
    answer: 'Yes. VinSpin is free to use, needs no account and adds no watermark.',
  },
  {
    question: 'Is my artwork uploaded anywhere?',
    answer:
      'No. Your image is read and animated entirely in your browser. It is never sent to a server, and the video is made on your device. When you create a video, VinSpin notes only its shape, length and format, with nothing about you or your artwork.',
  },
  {
    question: 'What sizes and formats are the videos?',
    answer:
      'You can choose 1:1 (1080×1080), 4:5 (1080×1350), 9:16 (1080×1920) or 16:9 (1920×1080), and a length of 5, 10, 15, 30 or 60 seconds. Chrome and Safari save MP4. Firefox can only save WebM, which some platforms, including Instagram, do not accept.',
  },
  {
    question: 'Can I use it for Spotify Canvas?',
    answer:
      'Spotify Canvas uses short vertical loops of 3 to 8 seconds. Choose the 9:16 shape and the 5 second length to make one.',
  },
  {
    question: 'Which platforms can I post the video on?',
    answer:
      'Any that accept video: Instagram Reels, Stories and feed posts, TikTok, YouTube and YouTube Shorts, Facebook, X and more. Pick the shape that matches where you are posting.',
  },
  {
    question: 'What image should I use?',
    answer:
      'Your square cover art, ideally at least 1000 pixels wide. PNG, JPEG and WebP all work. Non-square images are cropped to the centre.',
  },
];
