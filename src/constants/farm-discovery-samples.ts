// SAMPLE DATA for farm discovery, from the Figma community-farms frames. Not
// real farms; always shown with a "Sample data" label.

import type { DiscoveryFarm, FarmPractice } from '@/hooks/use-farm-discovery';

function farm(id: string, name: string, city: string, state: string, practices: FarmPractice[], volunteersNeeded: boolean): DiscoveryFarm {
  return {
    id: `sample-farm-${id}`,
    name,
    city,
    state,
    badges: practices.map((practice) => ({ practice })),
    badgeCount: practices.length,
    volunteersNeeded,
  };
}

export function sampleDiscoveryFarms(): DiscoveryFarm[] {
  return [
    farm('clover-creek', 'Clover Creek Farm', 'Asheville', 'NC', ['soil-health', 'cover-cropping', 'no-till'], true),
    farm('sunbeam-acres', 'Sunbeam Acres', 'Athens', 'GA', ['soil-health'], false),
    farm(
      'willow-bend',
      'Willow Bend Farm',
      'Durham',
      'NC',
      ['soil-health', 'cover-cropping', 'no-till', 'water-care', 'biodiversity', 'community'],
      false,
    ),
    farm('meadow-roots', 'Meadow Roots', 'Greenville', 'SC', ['soil-health', 'cover-cropping', 'no-till'], true),
    farm('fern-hollow', 'Fern Hollow Farm', 'Knoxville', 'TN', ['soil-health'], false),
  ];
}
