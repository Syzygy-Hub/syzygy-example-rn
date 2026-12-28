import type { DateFormatting, SyzygyDateStyle, SyzygyTimestamp } from 'syzygy-foundation-rn';

const OPTIONS: Record<Exclude<SyzygyDateStyle, 'relative'>, Intl.DateTimeFormatOptions> = {
  short: { day: 'numeric', month: 'numeric', year: '2-digit' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  time: { hour: 'numeric', minute: '2-digit' },
};

const UNITS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

/** Written by hand because Hermes has no `Intl.RelativeTimeFormat`. English only. */
function relative(milliseconds: number): string {
  const unit = UNITS.find(([, size]) => Math.abs(milliseconds) >= size);
  if (!unit) return 'just now';
  const count = Math.floor(Math.abs(milliseconds) / unit[1]);
  const text = `${count} ${unit[0]}${count === 1 ? '' : 's'}`;
  return milliseconds < 0 ? `${text} ago` : `in ${text}`;
}

/** A small `DateFormatting` built on the platform formatter. */
export const showcaseDateFormatting: DateFormatting = {
  format(timestamp: SyzygyTimestamp, style: SyzygyDateStyle, now: SyzygyTimestamp): string {
    if (style === 'relative') {
      return relative(timestamp.millisecondsSinceEpoch - now.millisecondsSinceEpoch);
    }
    return new Intl.DateTimeFormat(undefined, OPTIONS[style]).format(timestamp.toDate());
  },
};
