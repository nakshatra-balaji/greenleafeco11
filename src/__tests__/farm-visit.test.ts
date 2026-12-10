import type { FarmVisitDetails } from '@/services/farm-discovery-service';
import { directionsUrl, emailUrl, phoneUrl, visitAddressLines } from '@/utils/farm-visit';

const visit: FarmVisitDetails = {
  name: 'Apple Acres',
  contactPerson: 'Ada Apple',
  contactPhone: '(607) 555-0100',
  contactEmail: 'ada@apple.test',
  address: { street: '12 Orchard Road', city: 'Ithaca', state: 'New York', zip: '14850' },
  point: null,
};

describe('farm visit details', () => {
  it('reads the address as lines, leaving out what is blank', () => {
    expect(visitAddressLines(visit)).toEqual(['12 Orchard Road', 'Ithaca, New York 14850']);
    expect(visitAddressLines({ ...visit, address: { street: null, city: 'Ithaca', state: null, zip: '14850' } })).toEqual(['Ithaca, 14850']);
    expect(visitAddressLines({ ...visit, address: { street: null, city: null, state: null, zip: null } })).toEqual([]);
  });

  it('gives directions to the address, or to the pin when there is one, in each platform\'s maps', () => {
    expect(directionsUrl(visit, 'android')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=12%20Orchard%20Road%2C%20Ithaca%2C%20New%20York%2014850',
    );
    const pinned = { ...visit, point: { latitude: 42.443961, longitude: -76.501881 } };
    expect(directionsUrl(pinned, 'ios')).toBe('https://maps.apple.com/?daddr=42.443961%2C-76.501881');
    expect(directionsUrl(pinned, 'web')).toBe('https://www.google.com/maps/dir/?api=1&destination=42.443961%2C-76.501881');
    expect(directionsUrl({ ...visit, address: { street: null, city: null, state: null, zip: null } }, 'ios')).toBeNull();
  });

  it('builds call and email links', () => {
    expect(phoneUrl('(607) 555-0100')).toBe('tel:6075550100');
    expect(phoneUrl('+1 607 555 0100')).toBe('tel:+16075550100');
    expect(phoneUrl('call the office')).toBeNull();
    expect(emailUrl(' ada@apple.test ')).toBe('mailto:ada@apple.test');
  });
});
