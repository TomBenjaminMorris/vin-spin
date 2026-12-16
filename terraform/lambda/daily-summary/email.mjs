// Builds the daily summary email. Pure functions only, so it can be previewed locally:
//   node terraform/lambda/daily-summary/preview.mjs > preview.html
// Email clients ignore <style> blocks and modern CSS, so the layout is tables with inline styles.

const SHAPES = [
  ['9x16', '9:16 vertical'],
  ['4x5', '4:5 portrait'],
  ['1x1', '1:1 square'],
  ['16x9', '16:9 landscape'],
];
const LENGTHS = [5, 10, 15, 30, 60].map((s) => [String(s), `${s} seconds`]);
const FORMATS = [
  ['mp4', 'MP4'],
  ['webm', 'WebM'],
];

const C = {
  page: '#eef0f2',
  card: '#ffffff',
  ink: '#18181b',
  muted: '#71717a',
  line: '#e4e4e7',
  dark: '#0e0f11',
  accent: '#14b8a6',
  accentStrong: '#0f766e',
  accentSoft: '#ccfbf1',
  track: '#f1f5f9',
  bar: '#cbd5e1',
  warnBg: '#fff7ed',
  warnInk: '#9a3412',
};
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const SITE = 'https://www.vinsp.in/';

// "2026-12-15" -> Date at UTC midnight, so formatting with timeZone UTC gives that calendar day.
const asDate = (day) => new Date(`${day}T00:00:00Z`);
const fmt = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...opts });
const longDay = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const weekday = fmt({ weekday: 'long' });
const shortWeekday = fmt({ weekday: 'short' });

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function duration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return s ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

function tally(records, key, options) {
  const counts = new Map(options.map(([value]) => [value, 0]));
  for (const r of records) {
    const v = String(r[key]);
    if (counts.has(v)) counts.set(v, counts.get(v) + 1);
  }
  return options.map(([value, label]) => ({ label, count: counts.get(value) }));
}

// Sections

function pill(text, { bg = C.track, ink = C.ink } = {}) {
  return `<span style="display:inline-block;margin:0 6px 6px 0;padding:6px 12px;border-radius:999px;background:${bg};color:${ink};font-size:13px;font-weight:600;white-space:nowrap;">${text}</span>`;
}

function heading(text) {
  return `<p style="margin:0 0 14px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${C.muted};">${text}</p>`;
}

function section(inner, { last = false } = {}) {
  return `<tr><td style="padding:24px 32px;${last ? '' : `border-bottom:1px solid ${C.line};`}">${inner}</td></tr>`;
}

function hero({ day, total, previous, average, seconds }) {
  const diff = total - previous;
  const prevName = weekday.format(asDate(shiftDay(day, -1)));
  const change =
    diff === 0
      ? pill(`Same as ${prevName}`)
      : diff > 0
        ? pill(`&#9650; ${diff} on ${prevName}`, { bg: C.accentSoft, ink: C.accentStrong })
        : pill(`&#9660; ${-diff} on ${prevName}`, { bg: C.warnBg, ink: C.warnInk });

  return section(`
    <p style="margin:0;font-size:56px;line-height:1;font-weight:800;color:${C.ink};letter-spacing:-0.02em;">${total}</p>
    <p style="margin:8px 0 18px;font-size:16px;color:${C.muted};">${total === 1 ? 'video' : 'videos'} created</p>
    ${change}${pill(`7-day average ${average.toFixed(1)}`)}${pill(`${duration(seconds)} of video`)}`);
}

function weekChart(history) {
  const max = Math.max(1, ...history.map((h) => h.count));
  const MAX_PX = 96;
  const cols = history
    .map((h, i) => {
      const latest = i === history.length - 1;
      const px = h.count ? Math.max(4, Math.round((h.count / max) * MAX_PX)) : 2;
      return `
      <td valign="bottom" align="center" width="${Math.floor(100 / history.length)}%" style="padding:0 4px;">
        <p style="margin:0 0 6px;font-size:13px;font-weight:${latest ? 700 : 500};color:${latest ? C.accentStrong : C.muted};">${h.count}</p>
        <div style="height:${px}px;line-height:${px}px;font-size:0;background:${latest ? C.accent : C.bar};border-radius:6px 6px 0 0;">&nbsp;</div>
      </td>`;
    })
    .join('');
  const labels = history
    .map(
      (h, i) =>
        `<td align="center" style="padding:8px 4px 0;font-size:12px;color:${i === history.length - 1 ? C.ink : C.muted};font-weight:${i === history.length - 1 ? 700 : 400};border-top:1px solid ${C.line};">${shortWeekday.format(asDate(h.day))}</td>`
    )
    .join('');
  return section(`
    ${heading('Last 7 days')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr style="height:${MAX_PX + 26}px;">${cols}</tr>
      <tr>${labels}</tr>
    </table>`);
}

function breakdown(title, rows, total) {
  const body = rows
    .map(({ label, count }) => {
      const pct = total ? Math.round((count / total) * 100) : 0;
      const fill = count ? Math.max(pct, 2) : 0;
      const bar = fill
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-radius:999px;background:${C.track};"><tr>
             <td width="${fill}%" style="height:10px;line-height:10px;font-size:0;background:${C.accent};border-radius:999px;">&nbsp;</td>
             <td style="font-size:0;line-height:0;">&nbsp;</td>
           </tr></table>`
        : `<div style="height:10px;line-height:10px;font-size:0;background:${C.track};border-radius:999px;">&nbsp;</div>`;
      return `
      <tr>
        <td width="34%" style="padding:6px 12px 6px 0;font-size:14px;color:${count ? C.ink : C.muted};white-space:nowrap;">${label}</td>
        <td style="padding:6px 0;">${bar}</td>
        <td width="22%" align="right" style="padding:6px 0 6px 12px;font-size:14px;white-space:nowrap;color:${count ? C.ink : C.muted};"><strong>${count}</strong> <span style="color:${C.muted};">${pct}%</span></td>
      </tr>`;
    })
    .join('');
  return `${heading(title)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>`;
}

function hoursChart(hours) {
  const max = Math.max(1, ...hours);
  const MAX_PX = 48;
  const cols = hours
    .map((n) => {
      const px = n ? Math.max(3, Math.round((n / max) * MAX_PX)) : 1;
      return `<td valign="bottom" width="4%" style="padding:0 1px;"><div title="${n}" style="height:${px}px;line-height:${px}px;font-size:0;background:${n ? C.accent : C.line};border-radius:3px 3px 0 0;">&nbsp;</div></td>`;
    })
    .join('');
  const labels = [0, 6, 12, 18]
    .map((h) => `<td colspan="6" style="padding-top:6px;font-size:11px;color:${C.muted};">${String(h).padStart(2, '0')}:00</td>`)
    .join('');
  const busiest = hours.indexOf(max);
  return section(`
    ${heading('Time of day')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr style="height:${MAX_PX}px;">${cols}</tr>
      <tr>${labels}</tr>
    </table>
    <p style="margin:12px 0 0;font-size:13px;color:${C.muted};">Busiest hour: <strong style="color:${C.ink};">${String(busiest).padStart(2, '0')}:00&ndash;${String((busiest + 1) % 24).padStart(2, '0')}:00</strong> (UK time)</p>`);
}

function webmNote(count) {
  if (!count) return '';
  return section(`
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="padding:14px 16px;border-radius:10px;background:${C.warnBg};color:${C.warnInk};font-size:14px;line-height:1.5;">
        <strong>${plural(count, 'WebM video')}</strong> ${count === 1 ? 'was' : 'were'} made, probably in Firefox. Instagram doesn&rsquo;t accept WebM.
      </td>
    </tr></table>`);
}

// Public

export function shiftDay(day, delta) {
  const d = asDate(day);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/**
 * @param {object} input
 * @param {string} input.day        The UK day being summarised, YYYY-MM-DD.
 * @param {Array<{shape:string,length:number,format:string,hour:number}>} input.records  That day's videos.
 * @param {Array<{day:string,count:number}>} input.history  Seven days ending with `day`, oldest first.
 */
export function renderSummary({ day, records, history }) {
  const total = records.length;
  const previous = history.length > 1 ? history[history.length - 2].count : 0;
  const average = history.reduce((sum, h) => sum + h.count, 0) / Math.max(1, history.length);
  const seconds = records.reduce((sum, r) => sum + Number(r.length), 0);
  const hours = Array.from({ length: 24 }, () => 0);
  for (const r of records) hours[r.hour] += 1;

  const shapes = tally(records, 'shape', SHAPES);
  const lengths = tally(records, 'length', LENGTHS);
  const formats = tally(records, 'format', FORMATS);
  const webm = formats.find((f) => f.label === 'WebM').count;

  const dayName = longDay.format(asDate(day)).replace(',', '');
  const subject = `VinSpin: ${plural(total, 'video')} on ${dayName}`;
  const preheader = `${plural(total, 'video')}, ${duration(seconds)} of video. Top shape: ${[...shapes].sort((a, b) => b.count - a.count)[0].label}.`;

  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};font-family:${FONT};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${C.card};border-radius:16px;overflow:hidden;">
      <tr><td style="padding:28px 32px;background:${C.dark};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.01em;">
            <span style="display:inline-block;width:14px;height:14px;margin-right:8px;border-radius:50%;background:${C.accent};border:4px solid #27272a;vertical-align:-3px;"></span>VinSpin
          </td>
          <td align="right" style="font-size:13px;color:#a1a1aa;">Daily summary</td>
        </tr></table>
        <p style="margin:18px 0 0;font-size:15px;color:#e4e4e7;">${dayName}</p>
      </td></tr>
      ${hero({ day, total, previous, average, seconds })}
      ${weekChart(history)}
      ${section(breakdown('Shape', shapes, total))}
      ${section(breakdown('Length', lengths, total))}
      ${section(breakdown('Format', formats, total))}
      ${webmNote(webm)}
      ${hoursChart(hours)}
      ${section(
        `<p style="margin:0;font-size:12px;line-height:1.6;color:${C.muted};">Counts videos downloaded from <a href="${SITE}" style="color:${C.accentStrong};text-decoration:none;font-weight:600;">vinsp.in</a> between midnight and midnight UK time. VinSpin records only each video&rsquo;s shape, length and format.</p>`,
        { last: true }
      )}
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const lines = (title, rows) => [title, ...rows.map((r) => `  ${r.label}: ${r.count}`), ''];
  const text = [
    `VinSpin daily summary: ${dayName}`,
    '',
    `${plural(total, 'video')} created (${previous} the day before, 7-day average ${average.toFixed(1)})`,
    `${duration(seconds)} of video`,
    '',
    ...lines('Shape', shapes),
    ...lines('Length', lengths),
    ...lines('Format', formats),
    SITE,
  ].join('\n');

  return { subject, html, text };
}
