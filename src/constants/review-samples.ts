// SAMPLE DATA for the reviewer's Review Submission screen (plan 4.6), built on
// the reviewer home's sample queue. Not real records; always shown with a
// "Sample data" label. The Cover Cropping rubric and answers are from the
// evidence-review-detail frame; the others are illustrative placeholders.

import { sampleReviewerHome } from '@/constants/role-home-samples';
import type { ReviewAnswer, ReviewEvidenceField, ReviewSubmissionDetail } from '@/hooks/use-review-submission';

type SampleCriterion = { rubric: string; fields: ReviewEvidenceField[]; answers: Omit<ReviewAnswer, 'fieldId'>[] };

function field(id: string, label: string, fieldType: ReviewEvidenceField['fieldType'], position: number, required = true): ReviewEvidenceField {
  return { id, label, fieldType, required, position, helpText: null };
}

function answer(values: Partial<Omit<ReviewAnswer, 'fieldId'>>): Omit<ReviewAnswer, 'fieldId'> {
  return { textValue: null, dateValue: null, description: null, files: [], ...values };
}

const criteria: Record<string, SampleCriterion> = {
  'sample-criterion-cover-cropping': {
    rubric:
      'Evidence is sufficient when: (1) Soil sample photo clearly shows cover crop growth with identifiable species. (2) Planting date falls within the acceptable window for the farm region. (3) Farmer practice statement describes cover crop species used, acreage covered, and intended soil benefit.',
    fields: [field('photo', 'Soil sample photo', 'image', 1), field('date', 'Cover crop planting date', 'date', 2), field('statement', 'Farmer practice statement', 'text', 3)],
    answers: [
      answer({ files: [{ id: 'file-1', name: 'soil-sample-aug2026.jpg' }] }),
      answer({ dateValue: '2026-03-15' }),
      answer({
        textValue:
          'We planted a mix of crimson clover and winter rye across 12 acres of our south fields after harvesting summer squash. The goal is to prevent erosion, fix nitrogen, and improve soil organic matter before spring planting.',
      }),
    ],
  },
  'sample-criterion-no-till': {
    rubric: 'Sample rubric: the field record shows no tillage this season, and the statement names the fields and the equipment used.',
    fields: [field('record', 'Field record (PDF)', 'file', 1), field('statement', 'Practice statement', 'text', 2), field('photo', 'Field photo', 'image', 3, false)],
    answers: [
      answer({ files: [{ id: 'file-1', name: 'field-record-2026.pdf' }], description: 'Season log for the north and east fields.' }),
      answer({ textValue: 'Sample answer: we direct-seeded into last season’s residue on all 40 acres.' }),
      answer({}),
    ],
  },
  'sample-criterion-water-conservation': {
    rubric: 'Sample rubric: photos show the irrigation system, and the statement explains how water use was reduced.',
    fields: [field('photo', 'Irrigation photo', 'image', 1), field('date', 'Installation date', 'date', 2), field('statement', 'Practice statement', 'text', 3)],
    answers: [
      answer({
        files: [
          { id: 'file-1', name: 'drip-lines-east.jpg' },
          { id: 'file-2', name: 'drip-lines-west.jpg' },
        ],
        description: 'Both fields, taken after the clarification request.',
      }),
      answer({ dateValue: '2026-05-02' }),
      answer({ textValue: 'Sample answer: we replaced overhead sprinklers with drip lines on both vegetable fields.' }),
    ],
  },
  'sample-criterion-pollinator-habitat': {
    rubric: 'Sample rubric: a photo shows flowering habitat, and the statement gives its size and the plants used.',
    fields: [field('photo', 'Habitat photo', 'image', 1), field('statement', 'Practice statement', 'text', 2)],
    answers: [
      answer({ files: [{ id: 'file-1', name: 'hedgerow-june.jpg' }] }),
      answer({ textValue: 'Sample answer: a half-acre hedgerow of native wildflowers along the creek.' }),
    ],
  },
};

/** The sample detail for one queue item, or null when there's no such submission. */
export function sampleReviewSubmission(id: string): ReviewSubmissionDetail | null {
  const item = sampleReviewerHome().queue.find((entry) => entry.id === id);
  const criterion = item && criteria[item.criterionId];
  if (!item || !criterion) return null;
  return {
    id: item.id,
    farm: { name: item.farmName, city: item.farmCity, state: item.farmState },
    criterion: { id: item.criterionId, name: item.criterionName, rubric: criterion.rubric, fields: criterion.fields },
    submittedAt: item.submittedAt,
    resubmitted: item.resubmitted,
    heldBy: item.heldBy,
    answers: criterion.fields.map((entry, index) => ({ fieldId: entry.id, ...criterion.answers[index] })),
    decisions: item.resubmitted
      ? [
          {
            id: `${item.id}-decision-1`,
            outcome: 'requires_clarification',
            reason: 'Sample request: please add a photo of the west field as well.',
            decidedAt: '2026-10-04T16:00:00Z',
          },
        ]
      : [],
  };
}
