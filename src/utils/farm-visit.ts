import type { FarmVisitDetails } from '@/services/farm-discovery-service';

// A farm's address and contact details, for a member who needs to find or
// reach it (api.md §6.25): how they read, and the links that open the
// device's maps, phone, and email apps.

/** The address as lines, leaving out what's blank: "1 Gate Road", "Salinas, California 93901". */
export function visitAddressLines(visit: FarmVisitDetails): string[] {
  const { street, city, state, zip } = visit.address;
  const place = [city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return [street, place].filter((line): line is string => !!line);
}

/**
 * Directions in the maps app: Apple Maps on iOS, Google Maps elsewhere, to
 * the farm's pin when there is one and otherwise its address. Null when
 * there's neither.
 */
export function directionsUrl(visit: FarmVisitDetails, platform: string): string | null {
  const destination = visit.point ? `${visit.point.latitude},${visit.point.longitude}` : visitAddressLines(visit).join(', ');
  if (!destination) return null;
  const encoded = encodeURIComponent(destination);
  return platform === 'ios' ? `https://maps.apple.com/?daddr=${encoded}` : `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
}

/** A tel: link with only the digits and a leading +; null when there are no digits. */
export function phoneUrl(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, '');
  return /\d/.test(digits) ? `tel:${digits}` : null;
}

export function emailUrl(email: string): string {
  return `mailto:${email.trim()}`;
}
