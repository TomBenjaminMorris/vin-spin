// Records a "video created" event from the VinSpin site for the daily summary email
// (lambda/daily-summary). The request carries only the video's shape, length and format:
// nothing about the visitor or their artwork.
import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { randomUUID } from 'node:crypto';

const db = new DynamoDBClient({});

const SHAPES = new Set(['1x1', '4x5', '9x16', '16x9']);
const LENGTHS = new Set([5, 10, 15, 30, 60]);
const FORMATS = new Set(['mp4', 'webm']);

// Records are only needed for the summary and its 7-day chart.
const KEEP_DAYS = 30;

// Days are UK days, so "yesterday" in the summary means what the owner expects.
const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' });

function parse(event) {
  const raw = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body;
  try {
    return JSON.parse(raw ?? '');
  } catch {
    return null;
  }
}

export const handler = async (event) => {
  const { shape, length, format } = parse(event) ?? {};
  if (!SHAPES.has(shape) || !LENGTHS.has(length) || !FORMATS.has(format)) {
    return { statusCode: 400 };
  }

  const now = new Date();
  await db.send(
    new PutItemCommand({
      TableName: process.env.TABLE_NAME,
      Item: {
        day: { S: ukDay.format(now) },
        id: { S: `${now.toISOString()}#${randomUUID().slice(0, 8)}` },
        shape: { S: shape },
        length: { N: String(length) },
        format: { S: format },
        expires: { N: String(Math.floor(now.getTime() / 1000) + KEEP_DAYS * 86400) },
      },
    })
  );

  return { statusCode: 204 };
};
