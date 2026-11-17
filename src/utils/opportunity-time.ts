/** Convert wall-clock input without depending on the device's time zone. */
export function opportunityParts(instant: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instant));
  const part = (type: string) => parts.find(item => item.type === type)!.value;
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}

export function opportunityInstant(date: string, time: string, timeZone: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Use YYYY-MM-DD and 24-hour HH:MM.');
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 10) !== date) throw new Error('Enter a valid calendar date.');
  const offsets = new Set<number>();
  for (const hours of [-36, -12, 0, 12, 36]) {
    const sample = wall + hours * 3600000;
    const local = opportunityParts(new Date(sample).toISOString(), timeZone);
    offsets.add(Date.parse(`${local.date}T${local.time}:00Z`) - sample);
  }
  const candidates = [...offsets].map(offset => new Date(wall - offset).toISOString()).filter(instant => {
    const local = opportunityParts(instant, timeZone);
    return local.date === date && local.time === time;
  });
  if (candidates.length !== 1) throw new Error(candidates.length ? 'This time occurs twice when daylight saving ends. Choose a time outside that repeated hour.' : 'This time does not exist when daylight saving starts. Choose another time.');
  return candidates[0];
}

export function opportunitySchedule(startAt: string, endAt: string, timeZone: string) {
  const format = (instant: string) => new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(instant));
  return `${format(startAt)} – ${format(endAt)}`;
}
