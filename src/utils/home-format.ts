// Display formatting for the role homes.

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const count = new Intl.NumberFormat('en-US');

/** "Oct 5" */
export function formatShortDate(iso: string): string {
  return shortDate.format(new Date(iso));
}

/** "Oct 8, 2026" */
export function formatLongDate(iso: string): string {
  return longDate.format(new Date(iso));
}

/** "1,240" */
export function formatCount(value: number): string {
  return count.format(value);
}

/** "+25", or "-10" for a spend or downward correction. */
export function formatTokenAmount(amount: number): string {
  return amount > 0 ? `+${amount}` : String(amount);
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "10:42 am" today, "Yesterday", or "Oct 5". */
export function formatActivityTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (sameDay(date, now)) {
    const hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const hour = String(hours % 12 === 0 ? 12 : hours % 12).padStart(2, '0');
    return `${hour}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Yesterday';
  return formatShortDate(iso);
}
