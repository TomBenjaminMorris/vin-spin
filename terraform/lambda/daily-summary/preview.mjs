// Prints the summary email for made-up data, to check the design in a browser:
//   node terraform/lambda/daily-summary/preview.mjs > preview.html && open preview.html
import { renderSummary, shiftDay } from './email.mjs';

const day = '2026-12-15';
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const records = Array.from({ length: 23 }, () => ({
  shape: pick(['9x16', '9x16', '9x16', '4x5', '1x1', '16x9']),
  length: pick([5, 10, 10, 15, 30, 60]),
  format: pick(['mp4', 'mp4', 'mp4', 'mp4', 'webm']),
  hour: pick([9, 11, 13, 14, 17, 18, 19, 19, 20, 20, 21, 22, 23, 0]),
}));
const history = [12, 8, 17, 14, 9, 15, records.length].map((count, i) => ({ day: shiftDay(day, i - 6), count }));

process.stdout.write(renderSummary({ day, records, history }).html);
