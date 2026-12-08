import { ApprovalNotice } from '@/components/farm-approval-notice';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Linking, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { EvidenceHeader, EvidenceLink, EvidenceNotice, formatFileSize } from '@/components/evidence-ui';
import { Card, FarmPage, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { FarmNavigation, type FarmTab } from '@/components/farm-navigation';
import { PracticeIcon } from '@/components/practice-icon';
import { evidenceStatusLabels, validEvidenceDate } from '@/constants/evidence-preview';
import { Wundergrow, WundergrowLayout } from '@/constants/theme';
import { toAppError, useEvidenceSubmission } from '@/hooks/use-farm-evidence';
import type { EvidenceField } from '@/services/criteria-service';
import {
  discardPickedFile,
  listEvidenceFiles,
  needsFreshLink,
  pickEvidenceDocument,
  pickEvidencePhoto,
  removeEvidenceFile,
  uploadEvidenceFile,
  type EvidenceFile,
  type PhotoSource,
  type PickedEvidenceFile,
} from '@/services/evidence-file-service';
import {
  saveAnswer,
  startSubmission,
  submit,
  type EvidenceSubmissionDetail,
  type SaveAnswerInput,
} from '@/services/evidence-service';

const MAX_FILES_PER_FIELD = 5;

type Step = 'form' | 'review' | 'sent';
type AnswerKind = 'value' | 'caption';

function isFileField(field: EvidenceField) {
  return field.fieldType === 'image' || field.fieldType === 'file';
}

function initialValues(submission: EvidenceSubmissionDetail): Record<string, string> {
  return Object.fromEntries(submission.answers.map((answer) => [answer.fieldId, answer.textValue ?? answer.dateValue ?? '']));
}

function initialCaptions(submission: EvidenceSubmissionDetail): Record<string, string> {
  return Object.fromEntries(submission.answers.map((answer) => [answer.fieldId, answer.description ?? '']));
}

/**
 * Submit evidence for one of the farm's submissions (plan steps 4.3 and 4.4),
 * at `/submit-evidence?submission={id}`. A draft or a clarification request is
 * an editable form whose answers save as the farm goes; anything else is the
 * read-only Submission details.
 */
export function EvidenceFormScreen({ id, fromBadge = false }: {
  id: string;
  /** Opened from the badge's page, so going back returns to it. */
  fromBadge?: boolean;
}) {
  return <EvidenceFormLoader key={id} id={id} fromBadge={fromBadge} />;
}

function EvidenceFormLoader({ id, fromBadge }: { id: string; fromBadge: boolean }) {
  const router = useRouter();
  const { state, reload, setData } = useEvidenceSubmission(id);

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  if (state.status !== 'ready') {
    return <FarmPage header={<EvidenceHeader eyebrow="Submit evidence" title="Evidence" onBack={leave} />} navigation={<FarmNavigation selected="Badges" />}>
      {state.status === 'loading'
        ? <Card><Text accessibilityLiveRegion="polite" style={ui.body}>Loading…</Text></Card>
        : <>
          <ErrorBanner message={state.message} />
          <Button label="Try again" onPress={reload} />
        </>}
    </FarmPage>;
  }

  return <EvidenceForm
    submission={state.data.submission}
    files={state.data.files}
    onSubmissionChange={(submission) => setData((data) => ({ ...data, submission }))}
    onFilesChange={(files) => setData((data) => ({ ...data, files }))}
    leave={leave}
    fromBadge={fromBadge}
  />;
}

function EvidenceForm({ submission, files, onSubmissionChange, onFilesChange, leave, fromBadge }: {
  submission: EvidenceSubmissionDetail;
  files: EvidenceFile[];
  onSubmissionChange: (submission: EvidenceSubmissionDetail) => void;
  onFilesChange: (files: EvidenceFile[]) => void;
  leave: () => void;
  fromBadge: boolean;
}) {
  const router = useRouter();
  const { farm } = useAuth();
  const approved = farm?.approval_status === true;
  const { criterion } = submission;
  const fields = criterion.fields;
  const editable = submission.status === 'draft' || submission.status === 'needs_clarification';
  const [step, setStep] = useState<Step>('form');
  const [values, setValues] = useState(() => initialValues(submission));
  const [captions, setCaptions] = useState(() => initialCaptions(submission));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitFailed, setSubmitFailed] = useState(false);
  const [saving, setSaving] = useState(0);
  // The field whose file is being uploaded or removed.
  const [working, setWorking] = useState<{ fieldId: string; action: 'upload' | 'remove' } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [switchingTab, setSwitchingTab] = useState(false);
  const navigating = useRef(false);
  // Edits not saved yet, as `${kind}:${fieldId}`.
  const dirty = useRef(new Set<string>());
  // Saves run one at a time, so an older value can't land after a newer one.
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const picking = useRef(false);

  const filesFor = (fieldId: string) => files.filter((file) => file.fieldId === fieldId);
  const setFieldError = (fieldId: string, message: string | null) => setFieldErrors((current) => {
    const next = { ...current };
    if (message) next[fieldId] = message;
    else delete next[fieldId];
    return next;
  });

  function invalidDate(field: EvidenceField) {
    const value = values[field.id]?.trim() ?? '';
    return field.fieldType === 'date' && value !== '' && !validEvidenceDate(value);
  }

  function answered(field: EvidenceField) {
    if (isFileField(field)) return filesFor(field.id).length > 0;
    const value = values[field.id]?.trim() ?? '';
    return field.fieldType === 'date' ? validEvidenceDate(value) : value !== '';
  }

  const complete = fields.every((field) => !invalidDate(field) && (!field.required || answered(field)));

  function edit(kind: AnswerKind, fieldId: string, value: string) {
    (kind === 'value' ? setValues : setCaptions)((current) => ({ ...current, [fieldId]: value }));
    dirty.current.add(`${kind}:${fieldId}`);
  }

  // Saves one edited answer. Returns false if the server refused it; an
  // invalid date isn't sent, and stays unsaved until it's corrected.
  function save(kind: AnswerKind, field: EvidenceField): Promise<boolean> {
    const key = `${kind}:${field.id}`;
    if (!dirty.current.has(key)) return Promise.resolve(true);
    let input: SaveAnswerInput;
    if (kind === 'caption') input = { description: captions[field.id] ?? '' };
    else if (field.fieldType === 'date') {
      if (invalidDate(field)) return Promise.resolve(true);
      input = { dateValue: values[field.id]?.trim() || null };
    } else input = { textValue: values[field.id] ?? '' };
    dirty.current.delete(key);
    setSaving((count) => count + 1);
    const result = saves.current.then(() => saveAnswer(submission.id, field.id, input)).then(
      () => { setFieldError(field.id, null); return true; },
      (caught: unknown) => {
        dirty.current.add(key);
        setFieldError(field.id, toAppError(caught).message);
        return false;
      },
    ).finally(() => setSaving((count) => count - 1));
    saves.current = result;
    return result;
  }

  async function saveAll(): Promise<boolean> {
    const pending = [...dirty.current].map((key) => {
      const [kind, fieldId] = key.split(':') as [AnswerKind, string];
      const field = fields.find((item) => item.id === fieldId);
      return field ? save(kind, field) : Promise.resolve(true);
    });
    const results = await Promise.all([...pending, saves.current.then(() => true)]);
    // A save already in flight may have failed too; only invalid dates may
    // stay unsaved.
    const unsaved = [...dirty.current].some((key) => {
      const [kind, fieldId] = key.split(':');
      const field = fields.find((item) => item.id === fieldId);
      return !(kind === 'value' && field && invalidDate(field));
    });
    return results.every(Boolean) && !unsaved;
  }

  async function navigateToTab(tab: FarmTab) {
    if (busy || working || picking.current || navigating.current) return;
    navigating.current = true;
    setSwitchingTab(true);
    try {
      if (editable && !(await saveAll())) {
        setFormError("Some answers couldn't be saved. Check the fields below and try again.");
        setStep('form');
        return;
      }
      router.replace({ pathname: '/home', params: { tab } });
    } finally {
      navigating.current = false;
      setSwitchingTab(false);
    }
  }

  async function back() {
    if (step === 'review') { setStep('form'); return; }
    if (editable && step === 'form' && !(await saveAll())) {
      setFormError("Some answers couldn't be saved. Check the fields below and try again.");
      return;
    }
    leave();
  }

  async function addFile(field: EvidenceField, source?: PhotoSource) {
    if (picking.current || working) return;
    picking.current = true;
    setFieldError(field.id, null);
    let picked: PickedEvidenceFile | null = null;
    try {
      picked = field.fieldType === 'image' ? await pickEvidencePhoto(source) : await pickEvidenceDocument();
      if (!picked) return;
      setWorking({ fieldId: field.id, action: 'upload' });
      await uploadEvidenceFile({ submissionId: submission.id, fieldId: field.id }, picked);
      picked = null;
      onFilesChange(await listEvidenceFiles(submission.id));
    } catch (caught) {
      setFieldError(field.id, toAppError(caught).message);
    } finally {
      // The service keeps a failed upload's copy for another try; this screen
      // asks the farm to pick again instead.
      if (picked) void discardPickedFile(picked).catch(() => undefined);
      picking.current = false;
      setWorking(null);
    }
  }

  async function removeFile(file: EvidenceFile) {
    setConfirmRemove(null);
    setWorking({ fieldId: file.fieldId, action: 'remove' });
    try {
      await removeEvidenceFile({ submissionId: submission.id, fieldId: file.fieldId, uploadId: file.uploadId });
      onFilesChange(await listEvidenceFiles(submission.id));
    } catch (caught) {
      setFieldError(file.fieldId, toAppError(caught).message);
    } finally {
      setWorking(null);
    }
  }

  // TODO(design): there's no file viewer; the file opens through its
  // five-minute link in the browser or the device's viewer.
  async function viewFile(file: EvidenceFile) {
    let url = file.url;
    if (needsFreshLink(file)) {
      try {
        const fresh = await listEvidenceFiles(submission.id);
        onFilesChange(fresh);
        url = fresh.find((item) => item.uploadId === file.uploadId)?.url ?? null;
      } catch (caught) {
        setFieldError(file.fieldId, toAppError(caught).message);
        return;
      }
    }
    try {
      if (!url) throw new Error('No link');
      await Linking.openURL(url);
    } catch {
      setFieldError(file.fieldId, "This file couldn't be opened. Please try again.");
    }
  }

  async function continueToReview() {
    setFormError('');
    setConfirmRemove(null);
    if (!(await saveAll())) {
      setFormError("Some answers couldn't be saved. Check the fields below and try again.");
      return;
    }
    setStep('review');
  }

  async function send() {
    if (busy || !approved) return;
    setBusy(true);
    setFormError('');
    setSubmitFailed(false);
    try {
      if (!(await saveAll())) {
        setStep('form');
        setFormError("Some answers couldn't be saved. Check the fields below and try again.");
        return;
      }
      const submitted = await submit(submission.id);
      onSubmissionChange({ ...submission, ...submitted });
      setStep('sent');
    } catch (caught) {
      const error = toAppError(caught);
      if (error.fieldErrors) {
        setFieldErrors(error.fieldErrors);
        setStep('form');
      }
      setFormError(error.message);
      setSubmitFailed(!error.fieldErrors);
    } finally {
      setBusy(false);
    }
  }

  async function startAgain() {
    if (busy || !approved) return;
    setBusy(true);
    setFormError('');
    try {
      const next = await startSubmission(submission.criterionId);
      router.replace({ pathname: '/submit-evidence', params: fromBadge ? { submission: next.id, from: 'badge' } : { submission: next.id } });
    } catch (caught) {
      setFormError(toAppError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  // The badge's page, which shows the criterion as submitted. Going back
  // returns to the page this was opened from, rather than adding another.
  function backToBadge() {
    if (fromBadge && router.canGoBack()) router.back();
    else router.replace({ pathname: '/submit-evidence', params: { badge: criterion.badgeTypeId } });
  }

  function fileList(field: EvidenceField, canEdit: boolean) {
    const fieldFiles = filesFor(field.id);
    if (fieldFiles.length === 0 && !canEdit) return <Text style={ui.muted}>Not attached</Text>;
    return fieldFiles.map((file, index) => {
      const name = `${file.kind === 'jpeg' ? 'Photo' : 'PDF'} ${index + 1}`;
      const size = formatFileSize(file.sizeBytes);
      return <View key={file.uploadId} style={styles.field}>
        {file.kind === 'jpeg' && file.url && !canEdit && (
          <Image source={{ uri: file.url }} style={styles.previewImage} resizeMode="contain"
            accessibilityLabel={`${field.label} ${name}`} accessibilityIgnoresInvertColors />
        )}
        <View style={styles.fileRow}>
          {file.kind === 'jpeg' && file.url && canEdit
            ? <Image source={{ uri: file.url }} style={styles.thumbnail} accessibilityIgnoresInvertColors accessible={false} />
            : <PracticeIcon name="check" />}
          <Text style={[ui.body, ui.grow]}>{size ? `${name} · ${size}` : name}</Text>
          <EvidenceLink label="View" accessibilityLabel={`View ${field.label} ${name}`} onPress={() => void viewFile(file)} />
          {canEdit && <EvidenceLink label="Remove" accessibilityLabel={`Remove ${field.label} ${name}`}
            disabled={working !== null} onPress={() => setConfirmRemove(file.uploadId)} />}
        </View>
        {/* TODO(design): removal confirms inline rather than with the §4.2 modal. */}
        {canEdit && confirmRemove === file.uploadId && <>
          <Text style={ui.body}>Remove this file?</Text>
          <Button label="Confirm remove" onPress={() => void removeFile(file)} />
          <EvidenceLink label="Cancel remove" onPress={() => setConfirmRemove(null)} />
        </>}
      </View>;
    });
  }

  function fieldBody(field: EvidenceField, canEdit: boolean) {
    if (isFileField(field)) {
      const count = filesFor(field.id).length;
      const full = count >= MAX_FILES_PER_FIELD;
      const caption = captions[field.id] ?? '';
      return <>
        {fileList(field, canEdit)}
        {/* TODO(design): the photo and PDF pickers aren't designed yet. */}
        {canEdit && <>
          {working?.fieldId === field.id && <Text accessibilityLiveRegion="polite" style={ui.muted}>{working.action === 'upload' ? 'Uploading…' : 'Removing…'}</Text>}
          {field.fieldType === 'image'
            ? <View style={styles.pickers}>
              <View style={ui.grow}><Button secondary label="Take photo" accessibilityLabel={`Take photo for ${field.label}`}
                disabled={full || working !== null} onPress={() => void addFile(field, 'camera')} /></View>
              <View style={ui.grow}><Button secondary label="Choose photo" accessibilityLabel={`Choose photo for ${field.label}`}
                disabled={full || working !== null} onPress={() => void addFile(field, 'library')} /></View>
            </View>
            : <Button secondary label="Choose PDF" accessibilityLabel={`Choose PDF for ${field.label}`}
              disabled={full || working !== null} onPress={() => void addFile(field)} />}
          <Text style={ui.muted}>{count} of {MAX_FILES_PER_FIELD} files • {field.fieldType === 'image' ? 'Photos are resized to fit 1000×1000' : 'PDF up to 10 MB'}</Text>
          <TextInput accessibilityLabel={`Caption for ${field.label}`} value={caption} placeholder="Caption (optional)"
            placeholderTextColor={Wundergrow.darkGray} onChangeText={(value) => edit('caption', field.id, value)}
            onBlur={() => void save('caption', field)} style={[ui.input, styles.input]} />
        </>}
        {!canEdit && !!caption && <Text style={ui.body}>{caption}</Text>}
      </>;
    }
    const value = values[field.id] ?? '';
    if (!canEdit) return <Text accessibilityLabel={field.label} style={ui.body}>{value || 'Not answered'}</Text>;
    return <>
      <TextInput accessibilityLabel={field.label} value={value} multiline={field.fieldType === 'text'}
        placeholder={field.fieldType === 'date' ? 'YYYY-MM-DD' : field.helpText ?? undefined} placeholderTextColor={Wundergrow.darkGray}
        onChangeText={(next) => edit('value', field.id, next)} onBlur={() => void save('value', field)}
        style={[ui.input, styles.input, field.fieldType === 'text' && styles.statement]} />
      {invalidDate(field) && <Text accessibilityRole="alert" style={ui.error}>Enter a valid date as YYYY-MM-DD.</Text>}
    </>;
  }

  function evidenceFields(canEdit: boolean) {
    return fields.map((field) => <View key={field.id} style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, ui.grow]}>{field.label}</Text>
        <Text style={field.required ? ui.green : ui.muted}>{field.required ? 'Required' : 'Optional'}</Text>
      </View>
      {fieldBody(field, canEdit)}
      {canEdit && !!field.helpText && <Text style={ui.muted}>{field.helpText}</Text>}
      {!!fieldErrors[field.id] && <Text accessibilityRole="alert" style={ui.error}>{fieldErrors[field.id]}</Text>}
    </View>);
  }

  const decision = submission.latestDecision;
  const showForm = editable && step === 'form';
  const showReview = editable && step === 'review';
  const showDetails = !editable && step !== 'sent';
  const submittedOn = submission.submittedAt ? new Date(submission.submittedAt).toLocaleString() : null;

  return <FarmPage
    header={showDetails ? undefined : <EvidenceHeader
      eyebrow={showForm ? undefined : showReview ? 'Review evidence' : 'Your submissions'}
      title={criterion.name} onBack={step !== 'sent' ? () => void back() : undefined} />}
    title={showDetails ? 'Submission details' : undefined}
    onBack={() => void back()}
    fixedFooter={showForm || showReview}
    footer={<View style={styles.footer}>
      {!approved && <ApprovalNotice />}
      {showForm && <Button label="Continue" disabled={busy} onPress={() => void continueToReview()} />}
      {showReview && <>
        {!complete && <Text accessibilityRole="alert" style={ui.error}>Complete required fields and correct any invalid dates before submitting.</Text>}
        <Button label={busy ? 'Submitting…' : submitFailed ? 'Retry submission' : submission.status === 'needs_clarification' ? 'Resubmit for review' : 'Submit for review'}
          disabled={!approved || !complete || busy} onPress={() => void send()} />
      </>}
      {step === 'sent' && <>
        <Button accent label="Back to badge" onPress={backToBadge} />
        <EvidenceLink label="View submission" onPress={() => setStep('form')} />
        <EvidenceLink label="Go to home" onPress={() => router.replace({ pathname: '/home', params: { tab: 'Home' } })} />
      </>}
      {showDetails && submission.status === 'rejected' && <Button label="Start a new submission" disabled={!approved || busy} onPress={() => void startAgain()} />}
    </View>}
    navigation={<FarmNavigation selected="Badges" disabled={busy || !!working || switchingTab}
      onSelect={tab => void navigateToTab(tab)} />}
  >
    {!!formError && <ErrorBanner message={formError} />}
    {(showForm || showReview) && <Text style={styles.step}>STEP {showForm ? 1 : 2} OF 2 · {showForm ? 'ADD EVIDENCE' : 'CHECK & SUBMIT'}</Text>}
    {showForm && submission.status === 'draft' && !decision && <Text style={ui.muted}>First submission • Not yet reviewed</Text>}
    {saving > 0 && <Text accessibilityLiveRegion="polite" style={ui.muted}>Saving…</Text>}

    {submission.status === 'needs_clarification' && step !== 'sent' && <Card title="Clarification requested">
      <Text style={ui.body}>{decision?.reason ?? 'The reviewer asked for more information.'}</Text>
    </Card>}
    {showDetails && submission.status === 'rejected' && <Card title="Rejection reason">
      <Text style={ui.body}>{decision?.reason ?? 'No reason was given.'}</Text>
      <Text style={ui.muted}>A rejection is final. You can start a new submission for this criterion.</Text>
    </Card>}

    {showForm && <>
      {!!criterion.description && <Text style={styles.description}>{criterion.description}</Text>}
      {evidenceFields(true)}
      <EvidenceNotice text="Your answers save as you go. New evidence is reviewed before badges update." />
    </>}
    {showReview && <>
      <Card>
        <View style={styles.labelRow}>
          <Text style={[ui.heading, ui.grow]}>{criterion.name}</Text>
          <EvidenceLink label="Edit" onPress={() => setStep('form')} />
        </View>
        {evidenceFields(false)}
      </Card>
      <EvidenceNotice text="Submitting sends this evidence for review. You can't change it while it's being reviewed." />
    </>}
    {step === 'sent' && <>
      <View style={styles.success}>
        <View style={styles.successIcon}><PracticeIcon name="check" size={26} color={Wundergrow.white} /></View>
        <Text accessibilityRole="header" style={ui.title}>Awaiting review</Text>
        <Text style={[styles.description, styles.center]}>Thank you for sharing how you care for your farm.</Text>
      </View>
      <Card title={criterion.name}>
        <Text style={styles.status}>◷ {evidenceStatusLabels.submitted}</Text>
        {!!submittedOn && <Text style={ui.muted}>Submitted {submittedOn}</Text>}
      </Card>
      <Text style={ui.heading}>What happens next?</Text>
      <Text style={ui.body}>A reviewer will check your evidence. Its status shows on your dashboard.</Text>
    </>}
    {showDetails && <>
      <Card>
        <View style={styles.labelRow}>
          <Text selectable style={[ui.body, ui.grow]}>{submission.id}</Text>
          <Text style={[styles.status, submission.status === 'rejected' && styles.rejectedStatus]}>{submission.status === 'submitted' ? '◷ ' : ''}{evidenceStatusLabels[submission.status]}</Text>
        </View>
        {!!submittedOn && <Text style={ui.muted}>Submitted {submittedOn}</Text>}
        {submission.status === 'submitted' && <Text style={ui.body}>Your evidence is in the review queue. No action is needed right now.</Text>}
        {submission.status === 'approved' && !!decision?.reason && <Text style={ui.body}>Reviewer notes: {decision.reason}</Text>}
      </Card>
      <Card title={criterion.name}>{evidenceFields(false)}</Card>
      <EvidenceNotice text="New evidence is reviewed before badges update." />
    </>}
  </FarmPage>;
}

const styles = StyleSheet.create({
  step: ui.muted,
  description: ui.body,
  field: { gap: 12 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: ui.body,
  input: {},
  statement: { minHeight: 140, textAlignVertical: 'top', borderRadius: WundergrowLayout.cardRadius },
  // TODO(design): no uploaded-file row in the frames; it keeps its shape in the guide's colors.
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: 16, padding: 8, backgroundColor: Wundergrow.white },
  previewImage: { width: '100%', height: 160, borderRadius: 8, backgroundColor: Wundergrow.lightMist },
  thumbnail: { width: 48, height: 48, borderRadius: 8, backgroundColor: Wundergrow.lightMist },
  pickers: { flexDirection: 'row', gap: 8 },
  footer: { gap: 8 },
  success: { alignItems: 'center', gap: 16, paddingVertical: 20 },
  successIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: Wundergrow.leaf, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  // Forest text on error is 4.69:1.
  rejectedStatus: { backgroundColor: Wundergrow.error },
  status: { ...ui.body, backgroundColor: Wundergrow.lightMist, padding: 12, borderRadius: 18 },
});
