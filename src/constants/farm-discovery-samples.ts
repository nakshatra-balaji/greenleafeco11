// SAMPLE DATA for farm discovery, from the Figma community-farms frames. Not
// real farms; always shown with a "Sample data" label.

import type { DiscoveryFarm, FarmPractice } from '@/hooks/use-farm-discovery';
import type { ProductCategory } from '@/services/farm-discovery-service';

function farm(
  id: string,
  name: string,
  city: string,
  state: string,
  practices: FarmPractice[],
  productCategories: ProductCategory[],
  volunteersNeeded: boolean,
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
  };
}

export function sampleDiscoveryFarms(): DiscoveryFarm[] {
  return [
    farm('clover-creek', 'Clover Creek Farm', 'Asheville', 'NC', ['soil-health', 'cover-cropping', 'no-till'], ['vegetables', 'herbs'], true),
    farm('sunbeam-acres', 'Sunbeam Acres', 'Athens', 'GA', ['soil-health'], ['flowers', 'honey'], false),
    farm(
      'willow-bend',
      'Willow Bend Farm',
      'Durham',
      'NC',
      ['soil-health', 'cover-cropping', 'no-till', 'water-care', 'biodiversity', 'community'],
      ['fruits', 'eggs', 'honey'],
      false,
    ),
    farm('meadow-roots', 'Meadow Roots', 'Greenville', 'SC', ['soil-health', 'cover-cropping', 'no-till'], ['vegetables', 'grains'], true),
    farm('fern-hollow', 'Fern Hollow Farm', 'Knoxville', 'TN', ['soil-health'], ['herbs', 'flowers'], false),
  ];
}
