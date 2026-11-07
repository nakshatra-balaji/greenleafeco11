/** Design examples only. Replace with service data when evidence integration lands. */
export type EvidenceStatus = 'draft' | 'submitted' | 'needs_clarification' | 'approved' | 'rejected';
export interface EvidenceFieldPreview {
  id: string;
  label: string;
  type: 'image' | 'file' | 'date' | 'text';
  required: boolean;
  helpText: string;
}
export const evidenceCriterionPreview: { name: string; description: string; fields: EvidenceFieldPreview[] } = {
  name: 'Cover Cropping',
  description: 'Planting non-cash crops to protect and enrich soil between growing seasons. Cover crops reduce erosion, improve water retention, and add organic matter back into the soil.',
  fields: [
    { id: 'photo', label: 'Soil sample photo', type: 'image', required: true, helpText: 'Add photos documenting your practice.' },
    { id: 'date', label: 'Cover crop planting date', type: 'date', required: true, helpText: 'Use YYYY-MM-DD.' },
    { id: 'statement', label: 'Farmer practice statement', type: 'text', required: true, helpText: 'Describe what you planted, where, and how it supports soil health.' },
    { id: 'document', label: 'Supporting document', type: 'file', required: false, helpText: 'Optional PDF evidence.' },
  ],
};
export const evidenceStatusLabels: Record<EvidenceStatus, string> = {
  draft: 'Draft', submitted: 'Awaiting review', needs_clarification: 'Needs more info', approved: 'Approved', rejected: 'Rejected',
};
export const evidencePreviewStatuses = Object.keys(evidenceStatusLabels) as EvidenceStatus[];
export function validEvidenceDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
