// Builds one calendar file per season, for the "Add a reminder" links in the
// closing band. vite.config.js emits them into dist/calendar/ at build time from
// the schedule rows in index.html, so the dates are never written down twice.
//
// Files rather than a data: or blob: URL made in the browser, because iOS opens
// a served text/calendar response straight into its add-event sheet.

const TIME_ZONE = 'America/Chicago';
const OPENS_AT_HOUR = 8;
const MINUTES_LONG = 30;

// The UTC instant of a Central wall-clock hour on a given day. Registration
// opens on either side of daylight saving, so the offset is looked up per date.
function centralInstant(isoDate, hour) {
  const guess = new Date(isoDate + 'T' + String(hour).padStart(2, '0') + ':00:00Z');
  const shown = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(guess);
  return new Date(guess.getTime() + (hour - Number(shown)) * 3600000);
}

function utcStamp(date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function escapeText(value) {
  return value.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
}

// RFC 5545 caps a line at 75 octets. The text here is ASCII, so characters do.
function fold(line) {
  return line.match(/^.{1,75}|.{1,74}/g).join('\r\n ');
}

function calendarFile(season, registerUrl) {
  const start = centralInstant(season.registration, OPENS_AT_HOUR);
  const end = new Date(start.getTime() + MINUTES_LONG * 60000);
  const title = 'Gateway Smash ' + season.name + ' registration opens';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gateway Smash Pickleball//Registration//EN',
    'BEGIN:VEVENT',
    'UID:registration-' + season.registration + '@gatewaysmash.com',
    // Required, and fixed to the event so that a rebuild changes no bytes.
    'DTSTAMP:' + utcStamp(start),
    'DTSTART:' + utcStamp(start),
    'DTEND:' + utcStamp(end),
    'SUMMARY:' + escapeText(title),
    'DESCRIPTION:' + escapeText('Register here: ' + registerUrl +
      '\nHave your free Global Pickleball Network and DUPR accounts linked before the day.'),
    'URL:' + registerUrl,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + escapeText(title),
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

// Named by date, not season, because js/app.js has the date in hand and would
// otherwise need its own copy of a slug rule.
export function registrationCalendars(html) {
  const registerUrl = html.match(/<a href="([^"]+)"\s+class="btn btn--primary"\s+id="next-join"/)?.[1];
  const rows = [...html.matchAll(
    /<tr\b[^>]*\bdata-registration="(\d{4}-\d{2}-\d{2})"[^>]*>\s*<td data-label="Season">([^<]+)<\/td>/g
  )];
  if (!registerUrl || rows.length === 0) {
    throw new Error('registration calendars: no register link or no schedule rows in index.html');
  }
  return rows.map(([, registration, name]) => ({
    fileName: 'calendar/registration-' + registration + '.ics',
    source: calendarFile({ registration, name: name.trim() }, registerUrl),
  }));
}
