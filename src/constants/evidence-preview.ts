/** Design examples only. Replace with service data when evidence integration lands. */
export type EvidenceStatus = 'draft' | 'submitted' | 'needs_clarification' | 'approved' | 'rejected';
export interface EvidenceFieldPreview {
  id: string;
  label: string;
  type: 'image' | 'file' | 'date' | 'text';
  required: boolean;
  helpText: string;
}
export interface EvidenceCriterionPreview { id: string; name: string; description: string; fields: EvidenceFieldPreview[] }
export const evidenceCriterionPreview: EvidenceCriterionPreview = {
  id: 'cover-cropping',
  name: 'Cover Cropping',
  description: 'Show how cover crops protect and enrich your soil.',
  fields: [
    { id: 'photo', label: 'Soil sample photo', type: 'image', required: true, helpText: 'Add photos documenting your practice.' },
    { id: 'date', label: 'Cover crop planting date', type: 'date', required: true, helpText: 'Use YYYY-MM-DD.' },
    { id: 'statement', label: 'Farmer practice statement', type: 'text', required: true, helpText: 'Describe what you planted, where, and how it supports soil health.' },
    { id: 'document', label: 'Supporting document', type: 'file', required: false, helpText: 'Optional PDF evidence.' },
  ],
};
/** Additional examples follow the placeholder criteria in supabase/seed.sql. */
export const evidenceCriteriaPreviews: EvidenceCriterionPreview[] = [
  evidenceCriterionPreview,
  {
    id: 'soil-testing', name: 'Soil Testing',
    description: 'Share a recent soil test and what it showed.',
    fields: [
      { id: 'report', label: 'Lab report', type: 'file', required: false, helpText: 'A PDF from the lab.' },
      { id: 'date', label: 'Test date', type: 'date', required: true, helpText: 'Use YYYY-MM-DD.' },
      { id: 'statement', label: 'What the results showed', type: 'text', required: true, helpText: 'Summarize the soil test results.' },
    ],
  },
  {
    id: 'water-care', name: 'Water Care',
    description: 'Describe how you conserve water.',
    fields: [
      { id: 'statement', label: 'How you conserve water', type: 'text', required: true, helpText: 'Describe your practice and estimate the water it saves.' },
      { id: 'photo', label: 'Photo of the system', type: 'image', required: false, helpText: 'Add photos of your water conservation system.' },
      { id: 'date', label: 'Date started', type: 'date', required: false, helpText: 'Use YYYY-MM-DD.' },
    ],
  },
  {
    id: 'wildlife-habitat', name: 'Habitat for Wildlife',
    description: 'Describe habitat you have added for pollinators or wildlife.',
    fields: [
      { id: 'statement', label: 'Habitat you have added', type: 'text', required: true, helpText: 'Describe the habitat and where it is located.' },
      { id: 'photo', label: 'Photo of the habitat', type: 'image', required: false, helpText: 'Add photos of the habitat.' },
    ],
  },
];
/** Frontend badge examples only; these are not program criterion assignments. */
export const badgeEvidencePreviews: EvidenceCriterionPreview[] = [
  { ...evidenceCriteriaPreviews[1], id: 'soil-health', name: 'Soil Health' },
  evidenceCriterionPreview,
  {
    id: 'no-till', name: 'No-Till', description: 'Document how you reduce soil disturbance.',
    fields: [
      { id: 'statement', label: 'Reduced tillage practice', type: 'text', required: true, helpText: 'Describe how you manage the soil with reduced disturbance.' },
      { id: 'photo', label: 'Photo of the field', type: 'image', required: false, helpText: 'Add a sample field photo.' },
    ],
  },
  evidenceCriteriaPreviews[2],
  { ...evidenceCriteriaPreviews[3], id: 'biodiversity', name: 'Biodiversity' },
  {
    id: 'community', name: 'Community', description: 'Document community participation on your farm.',
    fields: [
      { id: 'statement', label: 'Community activity', type: 'text', required: true, helpText: 'Describe the activity and how people participated.' },
      { id: 'date', label: 'Activity date', type: 'date', required: true, helpText: 'Use YYYY-MM-DD.' },
      { id: 'photo', label: 'Activity photo', type: 'image', required: false, helpText: 'Add a sample activity photo.' },
    ],
  },
];
export const evidenceStatusLabels: Record<EvidenceStatus, string> = {
  draft: 'Draft', submitted: 'Awaiting review', needs_clarification: 'Needs more info', approved: 'Approved', rejected: 'Rejected',
};
export const evidencePreviewStatuses = Object.keys(evidenceStatusLabels) as EvidenceStatus[];
export function validEvidenceDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

/** Extra frontend examples; these do not define official program requirements. */
function practiceCriterion(id: string, name: string, description: string, statementLabel: string): EvidenceCriterionPreview {
  return {
    id, name, description,
    fields: [
      { id: 'statement', label: statementLabel, type: 'text', required: true, helpText: description },
      { id: 'photo', label: 'Practice photo', type: 'image', required: false, helpText: 'Add photos showing this practice on your farm.' },
      { id: 'date', label: 'Date started', type: 'date', required: false, helpText: 'Use YYYY-MM-DD.' },
      { id: 'document', label: 'Supporting PDF', type: 'file', required: false, helpText: 'Add a record or plan as a PDF, up to 10 MB.' },
    ],
  };
}

const additionalBadgeCriteria: Record<string, EvidenceCriterionPreview[]> = {
  'cover-cropping': [
    practiceCriterion('cover-crop-diversity', 'Cover Crop Diversity', 'Describe the cover crop species you grow and why you chose the mix.', 'Species and benefits'),
    practiceCriterion('seasonal-soil-cover', 'Seasonal Soil Cover', 'Explain how you keep soil covered between harvest and the next planting.', 'Seasonal cover plan'),
  ],
  'no-till': [
    practiceCriterion('residue-management', 'Residue Management', 'Describe how you leave crop residues on the surface to protect your soil.', 'Residue management practice'),
    practiceCriterion('soil-disturbance-monitoring', 'Soil Disturbance Monitoring', 'Explain how you track and reduce soil disturbance during field operations.', 'Field operations summary'),
  ],
  'water-care': [
    practiceCriterion('irrigation-efficiency', 'Efficient Irrigation', 'Describe how your irrigation system delivers water where crops need it.', 'Irrigation method'),
    practiceCriterion('water-use-monitoring', 'Water Use Monitoring', 'Explain how you track water use and adjust irrigation to soil and weather conditions.', 'Water monitoring practice'),
  ],
  biodiversity: [
    practiceCriterion('pollinator-planting', 'Pollinator Planting', 'Describe the flowering plants you grow to support pollinators across the season.', 'Pollinator planting plan'),
    practiceCriterion('wildlife-corridors', 'Wildlife Corridors', 'Show how hedgerows, field margins, or connected habitats support wildlife.', 'Habitat connections'),
  ],
  community: [
    practiceCriterion('community-education', 'Community Education', 'Describe a farm visit, workshop, or activity that shares sustainable farming practices.', 'Education activity'),
  ],
};

/** Illustrative badge assignments only; official program mappings are undefined. */
export const badgeCriteriaPreviews = badgeEvidencePreviews.map(practice => ({
  id: practice.id,
  name: practice.name,
  description: practice.id === 'soil-health' ? 'Build healthier soil through practices that protect soil structure, support soil life, and improve fertility.' : practice.description,
  criteria: practice.id === 'soil-health'
    ? evidenceCriteriaPreviews
    : [
        { ...practice, name: practice.id === 'no-till' ? 'Reduced Tillage' : practice.id === 'community' ? 'Volunteer Participation' : practice.id === 'biodiversity' ? 'Habitat for Wildlife' : practice.name },
        ...(additionalBadgeCriteria[practice.id] ?? []),
      ],
}));

/** Submitted sample evidence behind the Keep growing progress examples. */
export const badgeSubmissionPreviews: Record<string, { criterionId: string; status: EvidenceStatus }[]> = {
  'water-care': badgeCriteriaPreviews.find(badge => badge.id === 'water-care')!.criteria.slice(0, 2).map(criterion => ({ criterionId: criterion.id, status: 'submitted' })),
  biodiversity: badgeCriteriaPreviews.find(badge => badge.id === 'biodiversity')!.criteria.slice(0, 1).map(criterion => ({ criterionId: criterion.id, status: 'submitted' })),
};
