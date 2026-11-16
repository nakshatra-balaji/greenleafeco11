// The US time zones a farm can use (data-model.md, farms.time_zone; admin and
// volunteering plan entry 4.1). The database sets a farm's zone from its
// state and refuses any zone not listed here.
export const US_TIME_ZONES = [
  { value: 'America/New_York', label: 'Eastern' },
  { value: 'America/Chicago', label: 'Central' },
  { value: 'America/Denver', label: 'Mountain' },
  { value: 'America/Phoenix', label: 'Arizona (no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Pacific' },
  { value: 'America/Anchorage', label: 'Alaska' },
  { value: 'Pacific/Honolulu', label: 'Hawaii' },
] as const;

export type UsTimeZone = (typeof US_TIME_ZONES)[number]['value'];

export function isUsTimeZone(value: string): value is UsTimeZone {
  return US_TIME_ZONES.some((zone) => zone.value === value);
}
