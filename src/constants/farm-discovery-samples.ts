// SAMPLE DATA for farm discovery, from the Figma community-farms frames. Not
// real farms; always shown with a "Sample data" label. Their points are
// near the towns named (farm map plan step 4): one exact, the rest
// approximate, and one with no point, so the map shows each case.

import type { DiscoveryFarm, FarmPractice } from '@/hooks/use-farm-discovery';
import type { ProductCategory, PublicFarmPoint } from '@/services/farm-discovery-service';

function farm(
  id: string,
  name: string,
  city: string,
  state: string,
  practices: FarmPractice[],
  productCategories: ProductCategory[],
  volunteersNeeded: boolean,
  point: PublicFarmPoint | null,
): DiscoveryFarm {
  return {
    id: `sample-farm-${id}`,
    name,
    city,
    state,
    badges: practices.map((practice) => ({ practice })),
    badgeCount: practices.length,
    productCategories,
    volunteersNeeded,
    point,
  };
}

export function sampleDiscoveryFarms(): DiscoveryFarm[] {
  return [
    farm('clover-creek', 'Clover Creek Farm', 'Asheville', 'NC', ['soil-health', 'cover-cropping', 'no-till'], ['vegetables', 'herbs'], true,
      { latitude: 35.578612, longitude: -82.618254, exact: true }),
    farm('sunbeam-acres', 'Sunbeam Acres', 'Athens', 'GA', ['soil-health'], ['flowers', 'honey'], false,
      { latitude: 33.96, longitude: -83.42, exact: false }),
    farm(
      'willow-bend',
      'Willow Bend Farm',
      'Durham',
      'NC',
      ['soil-health', 'cover-cropping', 'no-till', 'water-care', 'biodiversity', 'community'],
      ['fruits', 'eggs', 'honey'],
      false,
      { latitude: 36.04, longitude: -78.95, exact: false },
    ),
    farm('meadow-roots', 'Meadow Roots', 'Greenville', 'SC', ['soil-health', 'cover-cropping', 'no-till'], ['vegetables', 'grains'], true,
      { latitude: 34.9, longitude: -82.45, exact: false }),
    farm('fern-hollow', 'Fern Hollow Farm', 'Knoxville', 'TN', ['soil-health'], ['herbs', 'flowers'], false, null),
  ];
}
