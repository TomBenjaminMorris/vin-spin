// Receives a "video created" event from the VinSpin site and emails the owner via SNS.
// The request carries only the video's shape, length and format: nothing about the visitor
// or their artwork.
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const sns = new SNSClient({});

const SHAPES = { '1x1': '1:1 square', '4x5': '4:5 portrait', '9x16': '9:16 vertical', '16x9': '16:9 landscape' };
const LENGTHS = new Set([5, 10, 15, 30, 60]);
const FORMATS = new Set(['mp4', 'webm']);

// Flood guard on top of API Gateway throttling (1 request/s, burst 5). The counter lives
// in each running instance; at that rate one instance usually serves everything, and a
// burst can start at most a few, so the worst case stays at a few times this cap.
const MAX_EMAILS_PER_HOUR = 30;
let windowStart = Date.now();
let sentThisWindow = 0;

function parse(event) {
  const raw = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body;
  try {
    return JSON.parse(raw ?? '');
  } catch {
    return null;
  }
}

export const handler = async (event) => {
  const body = parse(event);
  const { shape, length, format } = body ?? {};
  if (!(shape in SHAPES) || !LENGTHS.has(length) || !FORMATS.has(format)) {
    return { statusCode: 400 };
  }

  const now = Date.now();
  if (now - windowStart > 60 * 60 * 1000) {
    windowStart = now;
    sentThisWindow = 0;
  }
  if (sentThisWindow >= MAX_EMAILS_PER_HOUR) {
    console.warn('Hourly email cap reached; dropping notification');
    return { statusCode: 429 };
  }
  sentThisWindow += 1;

  await sns.send(
    new PublishCommand({
      TopicArn: process.env.TOPIC_ARN,
      Subject: 'VinSpin: someone created a video',
      Message: [
        'Someone just created a video on VinSpin (https://www.vinsp.in/).',
        '',
        `Shape:  ${SHAPES[shape]}`,
        `Length: ${length} seconds`,
        `Format: ${format.toUpperCase()}`,
        `Time:   ${new Date(now).toUTCString()}`,
      ].join('\n'),
    })
  );

  return { statusCode: 204 };
};
