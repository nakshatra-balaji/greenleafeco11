// SAMPLE DATA for the farm detail page, one per sample farm on the discovery
// screen. Clover Creek Farm is from the Figma community-farm-detail frame; the
// others are placeholders. Not real farms or badges; always labeled as sample.
// Products are the sample wallet's items, so the two pages agree.

import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { sampleFarmWallets } from '@/constants/wallet-samples';
import type { FarmPractice } from '@/hooks/use-farm-discovery';
import type { FarmDetail, FarmDetailBadge, FarmDetailProduct, FarmVolunteerOpportunity } from '@/hooks/use-farm-detail';

// TODO(design): badge IDs are UUIDs (badges plan, Decisions); the frame's short
// codes like GL-SOIL-024 are a later option, used here as sample IDs.
const practiceCodes: Record<FarmPractice, { code: string; name: string }> = {
  'soil-health': { code: 'SOIL', name: 'Soil health' },
  'cover-cropping': { code: 'COVR', name: 'Cover cropping' },
  'no-till': { code: 'NOTL', name: 'No-till' },
  'water-care': { code: 'WATR', name: 'Water care' },
  biodiversity: { code: 'BIOD', name: 'Biodiversity' },
  community: { code: 'COMM', name: 'Community' },
};

const issueDates = ['2026-10-12', '2026-09-24', '2026-08-18', '2026-07-30', '2026-06-14', '2026-05-02'];
const badgeNumbers = [24, 18, 31, 12, 9, 40];

function opportunity(id: string, title: string, date: string, spotsFilled: number, spotsTotal: number): FarmVolunteerOpportunity {
  return { id: `sample-opportunity-${id}`, title, date, spotsFilled, spotsTotal };
}

// Farms whose discovery card says "Volunteers needed" have opportunities.
const opportunities: Record<string, FarmVolunteerOpportunity[]> = {
  'sample-farm-clover-creek': [
    opportunity('winter-greens', 'Help plant winter greens', '2026-11-21', 3, 5),
    opportunity('mulch-orchard', 'Mulch the orchard', '2026-11-28', 3, 5),
    opportunity('seed-saving', 'Seed saving workshop', '2026-12-05', 1, 8),
  ],
  'sample-farm-meadow-roots': [opportunity('hedgerow', 'Plant a pollinator hedgerow', '2026-11-22', 2, 6)],
};

/** The sample detail for a discovery farm, or null for an unknown id. */
export function sampleFarmDetail(id: string): FarmDetail | null {
  const farm = sampleDiscoveryFarms().find((entry) => entry.id === id);
  if (!farm) return null;
  const badges: FarmDetailBadge[] = farm.badges.map((badge, index) => ({
    id: `GL-${practiceCodes[badge.practice].code}-${String(badgeNumbers[index]).padStart(3, '0')}`,
    practice: badge.practice,
    name: practiceCodes[badge.practice].name,
    issuedAt: `${issueDates[index]}T16:00:00Z`,
  }));
  const items = sampleFarmWallets().find((entry) => entry.wallet.farmId === farm.id)?.items ?? [];
  const products: FarmDetailProduct[] = items
    .map((item) => ({ id: item.id, name: item.name, description: item.description, tokenValue: item.cost, soldOut: item.status === 'sold_out' }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { id: farm.id, name: farm.name, city: farm.city, state: farm.state, badges, opportunities: opportunities[farm.id] ?? [], products };
}
