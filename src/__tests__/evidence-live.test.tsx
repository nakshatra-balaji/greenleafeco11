import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import HomeScreen from '@/app/(app)/home';
import SubmitEvidenceScreen from '@/app/(app)/(farm)/submit-evidence';
import type { BadgeCriterionProgress, BadgeProgress, FarmBadge } from '@/services/badge-service';
import { getMyBadgeProgress } from '@/services/badge-service';
import type { Criterion } from '@/services/criteria-service';
import { listActiveCriteria } from '@/services/criteria-service';
import type { EvidenceFile } from '@/services/evidence-file-service';
import {
  discardPickedFile,
  listEvidenceFiles,
  pickEvidenceDocument,
  pickEvidencePhoto,
  removeEvidenceFile,
  uploadEvidenceFile,
} from '@/services/evidence-file-service';
import type { EvidenceSubmissionDetail, EvidenceSubmissionSummary } from '@/services/evidence-service';
import { getSubmission, listMySubmissions, saveAnswer, startSubmission, submit } from '@/services/evidence-service';

let mockApproved = true;

jest.mock('@/services/volunteer-service', () => ({ listMyOpportunities: jest.fn(() => Promise.resolve({ opportunities: [], nextBefore: null })) }));
jest.mock('@/services/token-service', () => ({
  listFarmRedemptions: jest.fn(() => Promise.resolve({ redemptions: [], nextBefore: null })),
  markRedemptionHandedOver: jest.fn(),
}));

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({
  farm: { farm_name: 'Maple Farm', approval_status: mockApproved },
  profile: { name: 'Ana', role: 'farm' },
  signOut: jest.fn(),
}) }));
jest.mock('@/services/product-service', () => ({
  ...jest.requireActual('@/services/product-service'),
  listMyProducts: jest.fn(() => Promise.resolve([])),
}));
jest.mock('@/services/badge-service', () => ({ getMyBadgeProgress: jest.fn() }));
jest.mock('@/services/criteria-service', () => ({ listActiveCriteria: jest.fn() }));
jest.mock('@/services/evidence-service', () => ({
  getSubmission: jest.fn(),
  listMySubmissions: jest.fn(),
  saveAnswer: jest.fn(),
  saveSummary: jest.fn(),
  startSubmission: jest.fn(),
  submit: jest.fn(),
}));
jest.mock('@/services/evidence-file-service', () => ({
  needsFreshLink: jest.requireActual('@/services/evidence-file-service').needsFreshLink,
  discardPickedFile: jest.fn(() => Promise.resolve()),
  listEvidenceFiles: jest.fn(),
  pickEvidenceDocument: jest.fn(),
  pickEvidencePhoto: jest.fn(),
  removeEvidenceFile: jest.fn(() => Promise.resolve()),
  uploadEvidenceFile: jest.fn(),
}));

const criterion: Criterion = {
  id: 'crit-1',
  name: 'Cover Cropping',
  description: 'Show how cover crops protect your soil.',
  rubric: 'A photo and a planting date.',
  version: 1,
  badgeTypeId: 'type-1',
  fields: [
    { id: 'f-photo', label: 'Field photo', fieldType: 'image', required: true, position: 0, helpText: 'A photo of the field.' },
    { id: 'f-date', label: 'Planting date', fieldType: 'date', required: true, position: 1, helpText: null },
    { id: 'f-text', label: 'Practice statement', fieldType: 'text', required: true, position: 2, helpText: 'What you planted.' },
    { id: 'f-pdf', label: 'Soil report', fieldType: 'file', required: false, position: 3, helpText: null },
  ],
};
const testing: Criterion = { ...criterion, id: 'crit-2', name: 'Soil Testing', fields: [criterion.fields[2]] };
const water: Criterion = { ...criterion, id: 'crit-3', name: 'Water Care', fields: [criterion.fields[2]] };

// The Soil Health badge has all three criteria.
const badgeType = { id: 'type-1', name: 'Soil Health', description: 'Build healthier soil.', icon: 'soil' as const, position: 1, durationMonths: 12 };
const BADGE_ID = '0b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
function badgeProgress(standing: Record<string, Partial<BadgeCriterionProgress>> = {}, badge: FarmBadge | null = null): BadgeProgress[] {
  const criteria = [criterion, testing, water].map((item): BadgeCriterionProgress => ({
    id: item.id, name: item.name, status: 'not_started', approved: false, submissionId: null, ...standing[item.id],
  }));
  return [{
    badgeType, criteria, badge, earned: badge?.status === 'valid',
    approvedCount: criteria.filter((item) => item.approved).length, totalCount: criteria.length,
  }];
}

function detail(overrides: Partial<EvidenceSubmissionDetail> = {}): EvidenceSubmissionDetail {
  return {
    id: 'sub-1', farmId: 'farm-1', criterionId: 'crit-1', status: 'draft', criteriaVersion: null, summary: null,
    submittedAt: null, createdAt: '2026-11-09T10:00:00Z', updatedAt: '2026-11-09T10:00:00Z',
    criterion, answers: [], latestDecision: null, ...overrides,
  };
}

function summary(overrides: Partial<EvidenceSubmissionSummary>): EvidenceSubmissionSummary {
  return {
    id: 'sub-1', farmId: 'farm-1', criterionId: 'crit-1', status: 'draft', criteriaVersion: null, summary: null,
    submittedAt: null, createdAt: '2026-11-09T10:00:00Z', updatedAt: '2026-11-09T10:00:00Z',
    criterionName: 'Cover Cropping', latestDecision: null, ...overrides,
  };
}

const LINK = 'http://127.0.0.1:54321/storage/v1/object/sign/evidence/photo.jpg?token=secret';
function photo(overrides: Partial<EvidenceFile> = {}): EvidenceFile {
  return {
    fieldId: 'f-photo', uploadId: 'up-1', kind: 'jpeg', sizeBytes: 250 * 1024, createdAt: '2026-11-09T10:05:00Z',
    url: LINK, urlExpiresAt: new Date(Date.now() + 300_000).toISOString(), ...overrides,
  };
}
const picked = { uri: 'file:///cache/photo.jpg', kind: 'jpeg' as const, name: null, sizeBytes: 1000, width: 800, height: 600 };

const answers = [
  { fieldId: 'f-date', textValue: null, dateValue: '2026-10-15', description: null, path: null },
  { fieldId: 'f-text', textValue: 'Rye and clover.', dateValue: null, description: null, path: null },
];

const press = async (name: string) => { await fireEvent.press(await screen.findByRole('button', { name })); };
const routes = { home: HomeScreen, 'submit-evidence': SubmitEvidenceScreen };
const openSubmission = (id = 'sub-1') => renderRouter(routes, { initialUrl: `/submit-evidence?submission=${id}` });
const BADGE_PAGE = '/submit-evidence?badge=type-1';

beforeEach(() => {
  mockApproved = true;
  jest.clearAllMocks();
  jest.mocked(listMySubmissions).mockResolvedValue([]);
  jest.mocked(listActiveCriteria).mockResolvedValue([criterion, testing, water]);
  jest.mocked(getMyBadgeProgress).mockResolvedValue(badgeProgress());
  jest.mocked(listEvidenceFiles).mockResolvedValue([]);
  jest.mocked(getSubmission).mockResolvedValue(detail());
  jest.mocked(saveAnswer).mockImplementation(async (_id, fieldId, input) => ({
    fieldId, textValue: input.textValue ?? null, dateValue: input.dateValue ?? null, description: input.description ?? null, path: null,
  }));
});

describe('dashboard evidence rows', () => {
  it("lists the farm's submissions and opens one", async () => {
    jest.mocked(listMySubmissions).mockResolvedValue([
      summary({ id: 'sub-1', status: 'needs_clarification' }),
      summary({ id: 'sub-2', criterionName: 'Soil Testing', status: 'submitted' }),
    ]);
    jest.mocked(getSubmission).mockResolvedValue(detail({
      status: 'needs_clarification',
      latestDecision: { id: 'd-1', outcome: 'requires_clarification', reason: 'Add a clearer photo.', submittedAt: '2026-11-09T11:00:00Z' },
    }));
    const router = renderRouter(routes, { initialUrl: '/home' });
    await router;

    expect(await screen.findByRole('button', { name: 'Soil Testing — Awaiting review' })).toBeOnTheScreen();
    await press('Cover Cropping — Needs more info');

    expect(router.getPathname()).toBe('/submit-evidence');
    expect(router.getSearchParams()).toEqual({ submission: 'sub-1' });
    expect(await screen.findByText('Add a clearer photo.')).toBeOnTheScreen();
  });

  it('shows a load failure with retry', async () => {
    jest.mocked(listMySubmissions)
      .mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect. Check your connection and try again.', retryable: true })
      .mockResolvedValue([summary({ status: 'draft' })]);
    await renderRouter(routes, { initialUrl: '/home' });

    expect(await screen.findByText('Unable to connect. Check your connection and try again.')).toBeOnTheScreen();
    await press('Try again');
    expect(await screen.findByRole('button', { name: 'Cover Cropping — Draft' })).toBeOnTheScreen();
  });

  it('shows Explore badges without a separate Submit evidence button', async () => {
    await renderRouter(routes, { initialUrl: '/home' });

    expect(screen.getByRole('button', { name: 'Explore badges' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '＋ Submit evidence' })).toBeNull();
  });
});

describe('badge page', () => {
  it('opens from its Badges tab card and goes back there', async () => {
    const router = renderRouter(routes, { initialUrl: '/home' });
    await router;
    await fireEvent.press(await screen.findByRole('tab', { name: 'Badges' }));
    await press('View criteria for Soil Health');

    expect(await screen.findByRole('header', { name: 'Soil Health' })).toBeOnTheScreen();
    expect(router.getSearchParams()).toEqual({ badge: 'type-1' });
    expect(listActiveCriteria).toHaveBeenCalledWith({ badgeTypeId: 'type-1' });
    expect(screen.getByText('Build healthier soil.')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Submit evidence for Water Care' })).toBeOnTheScreen();
    expect(screen.getByText('All criteria are required. 0 of 3 criteria approved.')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample criteria/)).toBeNull();
    expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();

    await press('Back');
    expect(await screen.findByRole('header', { name: 'Keep growing' })).toBeOnTheScreen();
  });

  it('shows where the farm stands on each criterion and opens its submission', async () => {
    jest.mocked(getMyBadgeProgress).mockResolvedValue(badgeProgress({
      'crit-1': { status: 'draft', submissionId: 'sub-9' },
      'crit-2': { status: 'submitted', submissionId: 'sub-2' },
      'crit-3': { status: 'approved', approved: true, submissionId: 'sub-3' },
    }));
    jest.mocked(getSubmission).mockResolvedValue(detail({ id: 'sub-2', criterion: testing, criterionId: 'crit-2', status: 'submitted' }));
    const router = renderRouter(routes, { initialUrl: BADGE_PAGE });
    await router;

    expect(await screen.findByLabelText('Draft started for Cover Cropping')).toHaveTextContent('Draft • Not submitted yet');
    expect(screen.getByRole('button', { name: 'Continue draft for Cover Cropping' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Submit evidence for Cover Cropping' })).toBeNull();
    expect(screen.getByLabelText('Evidence submitted for Soil Testing')).toHaveTextContent('Complete • Submitted for review');
    expect(screen.getByLabelText('Evidence submitted for Water Care')).toHaveTextContent('Complete • Approved');
    expect(screen.getByRole('button', { name: 'View submission for Water Care' })).toBeOnTheScreen();
    expect(screen.getByText('All criteria are required. 1 of 3 criteria approved.')).toBeOnTheScreen();

    await press('View submission for Soil Testing');
    expect(router.getSearchParams()).toEqual({ submission: 'sub-2', from: 'badge' });
    expect(await screen.findByText('Your evidence is in the review queue. No action is needed right now.')).toBeOnTheScreen();
  });

  it('opens a draft and a clarification request to continue them', async () => {
    jest.mocked(getMyBadgeProgress).mockResolvedValue(badgeProgress({
      'crit-1': { status: 'draft', submissionId: 'sub-9' },
      // A reviewer has a question about new evidence for a criterion approved before.
      'crit-3': { status: 'needs_clarification', approved: true, submissionId: 'sub-4' },
    }));
    const router = renderRouter(routes, { initialUrl: BADGE_PAGE });
    await router;

    expect(await screen.findByLabelText('More information needed for Water Care')).toHaveTextContent('Needs more info • A reviewer has a question');
    expect(screen.getByRole('button', { name: 'Respond to reviewer for Water Care' })).toBeOnTheScreen();
    await press('Continue draft for Cover Cropping');

    expect(router.getSearchParams()).toEqual({ submission: 'sub-9', from: 'badge' });
    expect(await screen.findByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
  });

  it('starts a draft and opens its form', async () => {
    jest.mocked(startSubmission).mockResolvedValue(detail({ id: 'sub-7', criterion: water, criterionId: 'crit-3' }));
    jest.mocked(getSubmission).mockResolvedValue(detail({ id: 'sub-7', criterion: water, criterionId: 'crit-3' }));
    const router = renderRouter(routes, { initialUrl: BADGE_PAGE });
    await router;
    await press('Submit evidence for Water Care');

    expect(startSubmission).toHaveBeenCalledWith('crit-3');
    expect(await screen.findByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
    expect(router.getSearchParams()).toEqual({ submission: 'sub-7', from: 'badge' });
  });

  it('shows why a draft could not be started and refreshes the list', async () => {
    jest.mocked(startSubmission).mockRejectedValue({
      code: 'CONFLICT', message: 'An account or record with these details already exists.', retryable: false,
    });
    await renderRouter(routes, { initialUrl: BADGE_PAGE });
    await press('Submit evidence for Water Care');

    expect(await screen.findByText('An account or record with these details already exists.')).toBeOnTheScreen();
    expect(listActiveCriteria).toHaveBeenCalledTimes(2);
    expect(getMyBadgeProgress).toHaveBeenCalledTimes(2);
  });

  it('shows the badge the farm holds, with its ID', async () => {
    jest.mocked(getMyBadgeProgress).mockResolvedValue(badgeProgress(
      { 'crit-1': { status: 'approved', approved: true, submissionId: 'sub-1' } },
      { publicId: BADGE_ID, status: 'valid', grantedAt: '2026-11-12T12:00:00Z', expiresAt: '2027-11-12T12:00:00Z' },
    ));
    await renderRouter(routes, { initialUrl: BADGE_PAGE });

    expect(await screen.findByRole('header', { name: 'Badge earned' })).toBeOnTheScreen();
    expect(screen.getByText(/^Valid until .*2027\.$/)).toBeOnTheScreen();
    expect(screen.getByText(BADGE_ID)).toBeOnTheScreen();
  });

  it('says when the badge expired, with every criterion open again', async () => {
    jest.mocked(getMyBadgeProgress).mockResolvedValue(badgeProgress(
      {},
      { publicId: BADGE_ID, status: 'expired', grantedAt: '2025-10-12T12:00:00Z', expiresAt: '2026-10-12T12:00:00Z' },
    ));
    await renderRouter(routes, { initialUrl: BADGE_PAGE });

    expect(await screen.findByText(/^This badge expired on .*2026\. Submit new evidence for each criterion to earn it again\.$/)).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Badge earned' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit evidence for Cover Cropping' })).toBeEnabled();
  });

  it('keeps an unapproved farm from starting a submission, but not from continuing a draft', async () => {
    mockApproved = false;
    jest.mocked(getMyBadgeProgress).mockResolvedValue(badgeProgress({ 'crit-1': { status: 'draft', submissionId: 'sub-9' } }));
    await renderRouter(routes, { initialUrl: BADGE_PAGE });

    expect(await screen.findByRole('button', { name: 'Submit evidence for Water Care' })).toBeDisabled();
    expect(screen.getByText(/once an administrator approves your farm/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continue draft for Cover Cropping' })).toBeEnabled();
    await press('Submit evidence for Water Care');
    expect(startSubmission).not.toHaveBeenCalled();
  });

  it('says so when the badge is not one of the active badge types', async () => {
    jest.mocked(listActiveCriteria).mockResolvedValue([]);
    await renderRouter(routes, { initialUrl: '/submit-evidence?badge=retired' });

    expect(await screen.findByText("That badge couldn't be found.")).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Submit evidence/ })).toBeNull();
  });

  it('retries a failed load', async () => {
    jest.mocked(listActiveCriteria).mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
    await renderRouter(routes, { initialUrl: BADGE_PAGE });

    expect(await screen.findByText('Unable to connect.')).toBeOnTheScreen();
    await press('Try again');
    expect(await screen.findByRole('button', { name: 'Submit evidence for Water Care' })).toBeOnTheScreen();
  });

  it('returns to the Badges tab when opened without history', async () => {
    await renderRouter(routes, { initialUrl: BADGE_PAGE });
    await press('Back');
    expect(await screen.findByRole('header', { name: 'Keep growing' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  });

  it('sends a farm with no badge chosen to the Badges tab', async () => {
    await renderRouter(routes, { initialUrl: '/submit-evidence' });

    expect(await screen.findByRole('header', { name: 'Keep growing' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Badges', selected: true })).toBeOnTheScreen();
  });
});

describe('Submit evidence', () => {
  it('saves answers as the farm goes, without saving an impossible date', async () => {
    await openSubmission();

    expect(await screen.findByText('First submission • Not yet reviewed')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Practice statement'), 'We planted rye.');
    await fireEvent(screen.getByLabelText('Practice statement'), 'blur');
    expect(saveAnswer).toHaveBeenCalledWith('sub-1', 'f-text', { textValue: 'We planted rye.' });

    await fireEvent.changeText(screen.getByLabelText('Planting date'), '2026-02-30');
    await fireEvent(screen.getByLabelText('Planting date'), 'blur');
    expect(screen.getByText('Enter a valid date as YYYY-MM-DD.')).toBeOnTheScreen();
    expect(saveAnswer).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByLabelText('Planting date'), '2026-10-15');
    await fireEvent.changeText(screen.getByLabelText('Caption for Field photo'), 'North field');
    // Continue saves what hasn't been saved yet.
    await press('Continue');
    expect(saveAnswer).toHaveBeenCalledWith('sub-1', 'f-date', { dateValue: '2026-10-15' });
    expect(saveAnswer).toHaveBeenCalledWith('sub-1', 'f-photo', { description: 'North field' });
    expect(await screen.findByText('STEP 2 OF 2 · CHECK & SUBMIT')).toBeOnTheScreen();
    // The required photo is missing.
    expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  });

  it('shows a save failure on its field and stays on the form', async () => {
    jest.mocked(saveAnswer).mockRejectedValue({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
    await openSubmission();
    await fireEvent.changeText(await screen.findByLabelText('Practice statement'), 'We planted rye.');
    await press('Continue');

    expect(await screen.findByText('Unable to connect.')).toBeOnTheScreen();
    expect(screen.getByText("Some answers couldn't be saved. Check the fields below and try again.")).toBeOnTheScreen();
    expect(screen.getByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
  });

  it('uploads a photo and a PDF and lists them', async () => {
    const pdf: EvidenceFile = { ...photo({ fieldId: 'f-pdf', uploadId: 'up-2', kind: 'pdf', sizeBytes: 2 * 1024 * 1024 }) };
    jest.mocked(pickEvidencePhoto).mockResolvedValue(picked);
    jest.mocked(pickEvidenceDocument).mockResolvedValue({ ...picked, kind: 'pdf', name: 'report.pdf' });
    jest.mocked(uploadEvidenceFile).mockResolvedValue({ uploadId: 'up-1', kind: 'jpeg' });
    jest.mocked(listEvidenceFiles).mockResolvedValueOnce([]).mockResolvedValueOnce([photo()]).mockResolvedValue([photo(), pdf]);
    await openSubmission();

    await press('Take photo for Field photo');
    expect(pickEvidencePhoto).toHaveBeenCalledWith('camera');
    expect(uploadEvidenceFile).toHaveBeenCalledWith({ submissionId: 'sub-1', fieldId: 'f-photo' }, picked);
    expect(await screen.findByText('Photo 1 · 250 KB')).toBeOnTheScreen();
    expect(screen.getByText('1 of 5 files • Photos are resized to fit 1000×1000')).toBeOnTheScreen();

    await press('Choose PDF for Soil report');
    expect(pickEvidenceDocument).toHaveBeenCalled();
    expect(await screen.findByText('PDF 1 · 2.0 MB')).toBeOnTheScreen();
    expect(discardPickedFile).not.toHaveBeenCalled();
  });

  it('does nothing when the farm cancels the picker', async () => {
    jest.mocked(pickEvidencePhoto).mockResolvedValue(null);
    await openSubmission();
    await press('Choose photo for Field photo');

    expect(pickEvidencePhoto).toHaveBeenCalledWith('library');
    expect(uploadEvidenceFile).not.toHaveBeenCalled();
  });

  it("shows the server's refusal on the field and discards the picked copy", async () => {
    jest.mocked(pickEvidencePhoto).mockResolvedValue(picked);
    jest.mocked(uploadEvidenceFile).mockRejectedValue({ code: 'FILE_REJECTED', message: 'Photos must be JPEGs within 1000 × 1000.', retryable: false });
    await openSubmission();
    await press('Choose photo for Field photo');

    expect(await screen.findByText('Photos must be JPEGs within 1000 × 1000.')).toBeOnTheScreen();
    expect(discardPickedFile).toHaveBeenCalledWith(picked);
  });

  it('caps a field at five files', async () => {
    jest.mocked(listEvidenceFiles).mockResolvedValue([1, 2, 3, 4, 5].map((n) => photo({ uploadId: `up-${n}` })));
    await openSubmission();

    expect(await screen.findByText('5 of 5 files • Photos are resized to fit 1000×1000')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Take photo for Field photo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Choose photo for Field photo' })).toBeDisabled();
  });

  it('removes a file after confirming', async () => {
    jest.mocked(listEvidenceFiles).mockResolvedValueOnce([photo()]).mockResolvedValue([]);
    await openSubmission();
    await press('Remove Field photo Photo 1');
    await press('Cancel remove');
    expect(removeEvidenceFile).not.toHaveBeenCalled();
    await press('Remove Field photo Photo 1');
    await press('Confirm remove');

    expect(removeEvidenceFile).toHaveBeenCalledWith({ submissionId: 'sub-1', fieldId: 'f-photo', uploadId: 'up-1' });
    expect(await screen.findByText('0 of 5 files • Photos are resized to fit 1000×1000')).toBeOnTheScreen();
  });

  it('opens a file through its link, refreshing an expiring one first', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const fresh = `${LINK}-fresh`;
    jest.mocked(listEvidenceFiles)
      .mockResolvedValueOnce([photo({ urlExpiresAt: new Date(Date.now() + 5_000).toISOString() })])
      .mockResolvedValue([photo({ url: fresh })]);
    await openSubmission();
    await press('View Field photo Photo 1');

    expect(openURL).toHaveBeenCalledWith(fresh);
    openURL.mockRestore();
  });

  it('submits a complete draft', async () => {
    jest.mocked(getSubmission).mockResolvedValue(detail({ answers }));
    jest.mocked(listEvidenceFiles).mockResolvedValue([photo()]);
    jest.mocked(submit).mockResolvedValue({ ...detail(), status: 'submitted', submittedAt: '2026-11-09T12:00:00Z', criteriaVersion: 1 });
    const router = renderRouter(routes, { initialUrl: '/submit-evidence?submission=sub-1' });
    await router;
    expect(await screen.findByRole('tab', { name: 'Farm settings' })).toBeEnabled();
    await press('Continue');
    expect(screen.getByRole('tab', { name: 'Farm settings' })).toBeEnabled();

    expect(screen.getByLabelText('Practice statement')).toHaveTextContent('Rye and clover.');
    await press('Edit');
    expect(screen.getByLabelText('Practice statement')).toHaveDisplayValue('Rye and clover.');
    await press('Continue');
    await press('Submit for review');

    expect(submit).toHaveBeenCalledWith('sub-1');
    expect(await screen.findByRole('header', { name: 'Awaiting review' })).toBeOnTheScreen();
    await press('View submission');
    expect(screen.getByText('Your evidence is in the review queue. No action is needed right now.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Take photo for Field photo' })).toBeNull();
    await press('Back to dashboard');
    expect(await screen.findByRole('tab', { name: 'Home', selected: true })).toBeOnTheScreen();
  });

  it('goes to the page of the badge after submitting', async () => {
    jest.mocked(getSubmission).mockResolvedValue(detail({ answers }));
    jest.mocked(listEvidenceFiles).mockResolvedValue([photo()]);
    jest.mocked(submit).mockResolvedValue({ ...detail(), status: 'submitted', submittedAt: '2026-11-09T12:00:00Z', criteriaVersion: 1 });
    const router = renderRouter(routes, { initialUrl: '/submit-evidence?submission=sub-1' });
    await router;
    await press('Continue');
    await press('Submit for review');
    expect(await screen.findByRole('header', { name: 'Awaiting review' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Back to home' })).toBeNull();
    await press('Back to badge');

    expect(await screen.findByRole('header', { name: 'Soil Health' })).toBeOnTheScreen();
    expect(router.getSearchParams()).toEqual({ badge: 'type-1' });
  });

  it('returns to the badge page it was started from, without opening a second one', async () => {
    jest.mocked(startSubmission).mockResolvedValue(detail({ answers }));
    jest.mocked(getSubmission).mockResolvedValue(detail({ answers }));
    jest.mocked(listEvidenceFiles).mockResolvedValue([photo()]);
    jest.mocked(submit).mockResolvedValue({ ...detail(), status: 'submitted', submittedAt: '2026-11-09T12:00:00Z', criteriaVersion: 1 });
    const router = renderRouter(routes, { initialUrl: '/home?tab=Badges' });
    await router;
    await press('View criteria for Soil Health');
    await press('Submit evidence for Cover Cropping');
    await press('Continue');
    await press('Submit for review');
    await press('Back to badge');

    expect(await screen.findByRole('header', { name: 'Soil Health' })).toBeOnTheScreen();
    expect(router.getSearchParams()).toEqual({ badge: 'type-1' });
    await press('Back');
    expect(await screen.findByRole('header', { name: 'Keep growing' })).toBeOnTheScreen();
  });

  it('returns to the form with the fields the server says are missing', async () => {
    jest.mocked(getSubmission).mockResolvedValue(detail({ answers }));
    jest.mocked(listEvidenceFiles).mockResolvedValue([photo()]);
    jest.mocked(submit).mockRejectedValue({
      code: 'VALIDATION_FAILED', message: 'Complete every required evidence field before submitting.',
      fieldErrors: { 'f-photo': 'This evidence is required.' }, retryable: false,
    });
    await openSubmission();
    await press('Continue');
    await press('Submit for review');

    expect(await screen.findByText('This evidence is required.')).toBeOnTheScreen();
    expect(screen.getByText('Complete every required evidence field before submitting.')).toBeOnTheScreen();
    expect(screen.getByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
  });

  it("shows the reviewer's clarification request and resubmits", async () => {
    jest.mocked(getSubmission).mockResolvedValue(detail({
      status: 'needs_clarification', answers, submittedAt: '2026-11-08T12:00:00Z',
      latestDecision: { id: 'd-1', outcome: 'requires_clarification', reason: 'Add a clearer photo.', submittedAt: '2026-11-09T09:00:00Z' },
    }));
    jest.mocked(listEvidenceFiles).mockResolvedValue([photo()]);
    jest.mocked(submit).mockResolvedValue({ ...detail(), status: 'submitted', submittedAt: '2026-11-09T12:00:00Z' });
    await openSubmission();

    expect(await screen.findByText('Add a clearer photo.')).toBeOnTheScreen();
    expect(screen.queryByText('First submission • Not yet reviewed')).toBeNull();
    expect(screen.getByLabelText('Practice statement')).toHaveDisplayValue('Rye and clover.');
    await press('Continue');
    await press('Resubmit for review');
    expect(await screen.findByRole('header', { name: 'Awaiting review' })).toBeOnTheScreen();
  });

  it('shows a rejection read-only and starts a new submission', async () => {
    jest.mocked(getSubmission)
      .mockResolvedValueOnce(detail({
        status: 'rejected', answers, submittedAt: '2026-11-08T12:00:00Z',
        latestDecision: { id: 'd-1', outcome: 'rejected', reason: 'This is not a cover crop.', submittedAt: '2026-11-09T09:00:00Z' },
      }))
      .mockResolvedValue(detail({ id: 'sub-2' }));
    jest.mocked(startSubmission).mockResolvedValue(detail({ id: 'sub-2' }));
    const router = renderRouter(routes, { initialUrl: '/submit-evidence?submission=sub-1' });
    await router;

    expect(await screen.findByText('This is not a cover crop.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Practice statement')).toHaveTextContent('Rye and clover.');
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    await press('Start a new submission');

    expect(startSubmission).toHaveBeenCalledWith('crit-1');
    expect(await screen.findByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
    expect(router.getSearchParams()).toEqual({ submission: 'sub-2' });
  });

  it('shows an approval with its notes', async () => {
    jest.mocked(getSubmission).mockResolvedValue(detail({
      status: 'approved', answers, submittedAt: '2026-11-08T12:00:00Z',
      latestDecision: { id: 'd-1', outcome: 'approved', reason: 'Clear evidence.', submittedAt: '2026-11-09T09:00:00Z' },
    }));
    await openSubmission();

    expect(await screen.findByText('Approved')).toBeOnTheScreen();
    expect(screen.getByText('Reviewer notes: Clear evidence.')).toBeOnTheScreen();
    expect(screen.getAllByText('Not attached')).toHaveLength(2);
  });

  it('retries a failed load', async () => {
    jest.mocked(getSubmission)
      .mockRejectedValueOnce({ code: 'NOT_FOUND', message: 'That evidence submission could not be found.', retryable: false })
      .mockResolvedValue(detail());
    await openSubmission();

    expect(await screen.findByText('That evidence submission could not be found.')).toBeOnTheScreen();
    await press('Try again');
    expect(await screen.findByText('STEP 1 OF 2 · ADD EVIDENCE')).toBeOnTheScreen();
  });
});


it('keeps an unapproved farm draft editable while preventing submission', async () => {
  mockApproved = false;
  jest.mocked(getSubmission).mockResolvedValue(detail({ answers }));
  jest.mocked(listEvidenceFiles).mockResolvedValue([photo()]);
  await openSubmission();
  expect(await screen.findByLabelText('Practice statement')).not.toHaveProp('editable', false);
  await press('Continue');
  expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  await press('Submit for review');
  expect(submit).not.toHaveBeenCalled();
});
