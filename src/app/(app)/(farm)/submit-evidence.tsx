import { ApprovalNotice } from '@/components/farm-approval-notice';
import { useAuth } from '@/hooks/use-auth';
import { FarmNavigation } from '@/components/farm-navigation';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { Colors } from '@/constants/theme';
import { CriteriaSelection, type CriteriaSelectionState } from '@/components/criteria-selection';
import { EvidenceCriteriaScreen } from '@/components/evidence-criteria-screen';
import { EvidenceFormScreen } from '@/components/evidence-form-screen';
import { useState } from 'react';
import { PracticeIcon } from '@/components/practice-icon';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Card, FarmPage, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { badgeSubmissionPreviews, badgeCriteriaPreviews, evidenceCriterionPreview, evidenceCriteriaPreviews, type EvidenceCriterionPreview, evidencePreviewStatuses, evidenceStatusLabels, validEvidenceDate, type EvidenceStatus } from '@/constants/evidence-preview';

type SampleEvidence = { values: Record<string, string>; files: Record<string, string[]>; submittedAt: string };

/**
 * `?submission={id}` is one of the farm's real submissions (GLE-147), and
 * `?badge={id}` is a badge's page: that badge type's real criteria (badges
 * plan step 3.2). The Badges tab's sample practices (`?practice=`), status
 * previews (`?preview=`), and picker states (`?selectionState=`) are labeled
 * samples. With no parameters there's nothing to show, so the farm goes to
 * the Badges tab to choose a badge.
 */
export default function SubmitEvidenceScreen() {
  const { submission, badge, from, preview, practice, selectionState } = useLocalSearchParams<{ submission?: string; badge?: string; from?: string; preview?: string; practice?: string; selectionState?: string }>();
  if (submission) return <EvidenceFormScreen id={submission} fromBadge={from === 'badge'} />;
  if (badge) return <EvidenceCriteriaScreen badgeTypeId={badge} />;
  if (practice || preview || selectionState) return <SampleEvidenceScreen />;
  return <Redirect href={{ pathname: '/home', params: { tab: 'Badges' } }} />;
}

function SampleEvidenceScreen() {
  const { farm } = useAuth();
  const router = useRouter();
  const { preview, practice, selectionState, sampleProgress } = useLocalSearchParams<{ preview?: string; practice?: string; selectionState?: string; sampleProgress?: string }>();
  const badge = badgeCriteriaPreviews.find(item => item.id === practice);
  const [savedSamples, setSavedSamples] = useState<Record<string, SampleEvidence>>({});
  const [sampleSubmissions, setSampleSubmissions] = useState<{ criterionId: string; status: EvidenceStatus }[]>(() => sampleProgress === 'true' ? badgeSubmissionPreviews[practice ?? ''] ?? [] : []);
  const pickerState: CriteriaSelectionState = selectionState === 'loading'
    ? { status: 'loading' }
    : selectionState === 'error'
      ? { status: 'error', message: 'We couldn’t load the criteria. Please try again.' }
      : { status: 'ready', criteria: selectionState === 'empty' ? [] : (badge?.criteria ?? evidenceCriteriaPreviews).map(item => ({ ...item, active: true })), submissions: sampleSubmissions };
  function backToDashboard() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/home', params: { tab: 'Badges' } });
  }
  const status = evidencePreviewStatuses.includes(preview as EvidenceStatus) ? preview as EvidenceStatus : null;
  const [selected, setSelected] = useState<EvidenceCriterionPreview | null>(null);
  const criterion = selected ?? (status ? badge?.criteria[0] ?? evidenceCriterionPreview : null);
  if (!criterion) return <FarmPage title={badge?.name ?? "Criteria"} onBack={backToDashboard}
    header={<View style={{ backgroundColor: Colors.light.mist, borderRadius: 24, paddingBottom: 16 }}>
      <FarmSetupHeader compact />
      <View style={{ paddingHorizontal: 12, gap: 4 }}>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text style={ui.muted}>Select Criterion</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={backToDashboard} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={ui.green}>← Back</Text></Pressable>
        </View>
        <Text accessibilityRole="header" style={ui.heading}>{badge?.name ?? 'Criteria'}</Text>
      </View>
    </View>}
    navigation={<EvidenceNavigation />}
  >
    {!farm?.approval_status && <ApprovalNotice />}
    <CriteriaSelection submissionDisabled={!farm?.approval_status} description="Choose a criterion to submit evidence for." state={pickerState} onSelect={setSelected} onOpenSubmission={setSelected} onRetry={() => router.setParams({ selectionState: 'ready' })} onBack={backToDashboard} />
    <Text style={ui.muted}>All criteria are required. Sample criteria • Not the live program requirements.</Text>
  </FarmPage>;
  return <EvidencePreview key={`${criterion.id}:${status ?? 'draft'}`} criterion={criterion} initialStatus={savedSamples[criterion.id] ? 'submitted' : status ?? sampleSubmissions.find(item => item.criterionId === criterion.id)?.status ?? 'draft'} sample={savedSamples[criterion.id]} onChoose={() => setSelected(null)} canChoose={!status} badgeName={badge?.name} onPreviewSubmit={!status ? sample => { setSavedSamples(current => ({ ...current, [criterion.id]: sample })); setSampleSubmissions(current => [...current.filter(item => item.criterionId !== criterion.id), { criterionId: criterion.id, status: 'submitted' }]); } : undefined} />;
}

// Local design preview only. No files are uploaded and no records are created.
function EvidencePreview({ initialStatus, criterion, onChoose, canChoose, onPreviewSubmit, sample }: { initialStatus: EvidenceStatus; criterion: EvidenceCriterionPreview; onChoose: () => void; canChoose: boolean; badgeName?: string; sample?: SampleEvidence; onPreviewSubmit?: (sample: SampleEvidence) => void }) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [step, setStep] = useState<'form' | 'review' | 'sent' | 'details'>(initialStatus === 'draft' || initialStatus === 'needs_clarification' ? 'form' : 'details');
  const [values, setValues] = useState<Record<string, string>>(sample?.values ?? (initialStatus !== 'draft' ? { date: '2026-10-15', statement: criterion.id === 'cover-cropping' ? 'I planted rye and clover in North Meadow after harvest to keep living roots in the soil, reduce erosion and build organic matter over winter.' : `Sample answer: ${criterion.description}` } : {}));
  const [files, setFiles] = useState<Record<string, string[]>>(sample?.files ?? (initialStatus !== 'draft' ? { photo: ['sample-1.jpg'] } : {}));
  const [remove, setRemove] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(sample?.submittedAt ?? null);
  const editable = status === 'draft' || status === 'needs_clarification';
  const complete = criterion.fields.every(field => (field.type !== 'date' || !values[field.id] || validEvidenceDate(values[field.id])) && (!field.required || (field.type === 'image' || field.type === 'file' ? !!files[field.id]?.length : field.type === 'date' ? validEvidenceDate(values[field.id] ?? '') : !!values[field.id]?.trim())));
  const title = step === 'form' ? criterion.name : step === 'review' ? 'Review evidence' : step === 'sent' ? undefined : 'Submission details';
  function backToBadges() { router.replace({ pathname: '/home', params: { tab: 'Badges' } }); }
  function addSample(id: string, extension: string) {
    setFiles(current => {
      const selected = current[id] ?? [];
      if (selected.length >= 5) return current;
      let number = 1;
      while (selected.includes(`sample-${number}.${extension}`)) number++;
      return { ...current, [id]: [...selected, `sample-${number}.${extension}`] };
    });
  }
  function back() {
    if (step === 'review') setStep('form');
    else if (canChoose) onChoose();
    else if (router.canGoBack()) router.back();
    else backToBadges();
  }
  function fileControls(field: EvidenceCriterionPreview['fields'][number]) {
    const selected = files[field.id] ?? [];
    return <View style={styles.field}>
      {field.type === 'image' && selected.length > 0 && <View accessibilityLabel="Sample photo placeholder" style={styles.photo}><PracticeIcon name="soil" size={40} /><Text style={ui.muted}>Sample photo preview</Text></View>}
      {selected.length === 0 && (step === 'review' || step === 'details' ? <Text style={ui.muted}>Not attached</Text> : <View style={styles.fileRow}><Text style={[ui.muted, ui.grow]}>No {field.type === 'image' ? 'photo' : 'file'} selected</Text><Pressable accessibilityRole="button" accessibilityLabel={field.type === 'image' ? 'Browse photo' : 'Browse PDF'} accessibilityState={{ disabled: true }} disabled style={styles.browse}><Text style={styles.browseText}>Browse</Text></Pressable></View>)}
      {selected.map(name => <View key={name} style={styles.field}>
        <View style={styles.fileRow}><PracticeIcon name="check" /><Text style={[ui.green, ui.grow]}>{name} • Sample file</Text></View>
        {editable && step === 'form' && <Link label={`Remove ${name}`} onPress={() => setRemove(`${field.id}:${name}`)} />}
        {remove === `${field.id}:${name}` && step === 'form' && <><Text style={ui.body}>Remove this sample file?</Text><Button label="Confirm remove" onPress={() => { setFiles(current => ({ ...current, [field.id]: selected.filter(file => file !== name) })); setRemove(null); }} /><Link label="Cancel remove" onPress={() => setRemove(null)} /></>}
      </View>)}
      {editable && step === 'form' && <Button label={`Add sample ${field.type === 'image' ? 'photo' : 'PDF'}`} disabled={selected.length >= 5} onPress={() => addSample(field.id, field.type === 'image' ? 'jpg' : 'pdf')} />}
      {step === 'form' && <Text style={ui.muted}>{selected.length} of 5 files • {field.type === 'image' ? 'JPEG up to 1000×1000' : 'PDF up to 10 MB'}</Text>}
    </View>;
  }
  function evidenceFields(readOnly: boolean) {
    return criterion.fields.map(field => <View key={field.id} style={styles.field}>
      <View style={styles.labelRow}><Text style={[styles.label, ui.grow]}>{field.label}</Text><Text style={field.required ? ui.green : ui.muted}>{field.required ? 'Required' : 'Optional'}</Text></View>
      {field.type === 'image' || field.type === 'file' ? fileControls(field) : <>
        <TextInput accessibilityLabel={field.label} value={values[field.id] ?? ''} onChangeText={value => setValues(current => ({ ...current, [field.id]: value }))} editable={!readOnly} multiline={field.type === 'text'} placeholder={field.type === 'date' ? 'YYYY-MM-DD' : field.helpText} placeholderTextColor={Colors.light.gray3} style={[ui.input, styles.input, field.type === 'text' && styles.statement, readOnly && field.type === 'text' && styles.readOnly]} />
        {field.type === 'date' && !!values[field.id] && !validEvidenceDate(values[field.id]) && <Text accessibilityRole="alert" style={ui.error}>Enter a valid date as YYYY-MM-DD.</Text>}
      </>}
      {!readOnly && <Text style={ui.muted}>{field.helpText}</Text>}
    </View>);
  }
  return <FarmPage key={title ?? 'sent'} title={title} onBack={back}
    header={step !== 'details' ? <View style={{ backgroundColor: Colors.light.mist, borderRadius: 24, paddingBottom: 16 }}>
      <FarmSetupHeader compact />
      <View style={{ paddingHorizontal: 12, gap: 4 }}>
        <Text style={ui.muted}>{step === 'form' ? 'Add evidence' : step === 'review' ? 'Review evidence' : 'Your submissions'}</Text>
        <Text accessibilityRole="header" style={ui.heading}>{criterion.name}</Text>
        {step !== 'sent' && <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={back} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={ui.green}>← Back</Text></Pressable>}
      </View>
    </View> : undefined}
    footer={step !== 'details' || status === 'rejected' ? <View style={styles.footer}>
      {step === 'form' && <Button label="Continue" onPress={() => { setRemove(null); setStep('review'); }} />}
      {step === 'review' && <>
        {!complete && <Text accessibilityRole="alert" style={ui.error}>Complete required fields and correct any invalid dates before submitting.</Text>}
        <Button label={status === 'needs_clarification' ? 'Resubmit for review' : 'Submit'} disabled />
        <Button label="Preview sample submission" disabled={!complete} onPress={() => { const timestamp = new Date().toLocaleString(); setStatus('submitted'); setSubmittedAt(timestamp); setStep('sent'); onPreviewSubmit?.({ values, files, submittedAt: timestamp }); }} />
      </>}
      {step === 'sent' && <>
        <Button accent label="Back to badge" onPress={canChoose ? onChoose : backToBadges} />
        <Link label="Go to home" onPress={() => router.replace({ pathname: '/home', params: { tab: 'Home' } })} />
      </>}
      {step === 'details' && status === 'rejected' && <Link label="Preview a new submission" onPress={() => { setStatus('draft'); setStep('form'); setValues({}); setFiles({}); }} />}
    </View> : undefined}
    navigation={step === 'sent' || step === 'details' ? <EvidenceNavigation /> : undefined}>
    <Text style={styles.preview}>Screen preview • Sample evidence only. Nothing is uploaded, sent, or saved.</Text>
    {editable && (step === 'form' || step === 'review') && <Text style={styles.step}>STEP {step === 'form' ? 1 : 2} OF 2 · {step === 'form' ? 'ADD EVIDENCE' : 'CHECK & SUBMIT'}</Text>}
    {status === 'needs_clarification' && <Card title="Clarification requested"><Text style={ui.body}>Sample request: Please explain which field was planted and add a clearer photo.</Text></Card>}
    {status === 'rejected' && <Card title="Rejection reason"><Text style={ui.body}>Sample reason: The evidence does not demonstrate this criterion. Start a new submission with evidence of this practice.</Text></Card>}
    {step === 'form' && <><Text style={styles.description}>{criterion.description}</Text>{evidenceFields(false)}<Notice text="New evidence is reviewed before badges update." /></>}
    {step === 'review' && <><Text style={styles.description}>Check your evidence before sending it for review.</Text><Card><View style={styles.labelRow}><Text style={[ui.heading, ui.grow]}>{criterion.name}</Text><Link label="Edit" onPress={() => setStep('form')} /></View>{evidenceFields(true)}</Card><Notice text="Submitting sends this evidence for review. Your badges will not change until it has been reviewed." /></>}
    {step === 'sent' && <><View style={styles.success}><View style={styles.successIcon}><PracticeIcon name="check" size={44} /></View><Text style={ui.title}>Submission received</Text><Text style={[styles.description, styles.center]}>Thank you for sharing how you care for your farm.</Text></View><Card title={criterion.name}><Text style={styles.status}>◷ Pending review · Sample</Text><Text style={ui.muted}>Sample submission · {submittedAt}</Text></Card><Text style={ui.heading}>What happens next?</Text><Text style={ui.body}>A reviewer will check your evidence. You can follow its status in your submission details.</Text><Notice text="This is a local preview. No evidence has been sent for review." /></>}
    {step === 'details' && <><Card><View style={styles.labelRow}><Text style={[ui.body, ui.grow]}>Sample submission</Text><Text style={styles.status}>{status === 'submitted' ? '◷ Pending review' : evidenceStatusLabels[status]}</Text></View><Text style={ui.muted}>{submittedAt ?? 'Sample submission date · 8 Nov 2026'}</Text><Text style={ui.body}>{status === 'submitted' ? 'Your evidence is in the review queue. No action is needed right now.' : `Sample status: ${evidenceStatusLabels[status]}`}</Text></Card><Card title={criterion.name}>{evidenceFields(true)}</Card><Notice text="New evidence is reviewed before badges update. This preview does not change your badges." /></>}

  </FarmPage>;
}
function EvidenceNavigation() {
  return <FarmNavigation selected="Badges" />;
}
function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}><Text style={styles.linkText}>{label}</Text></Pressable>;
}
function Notice({ text }: { text: string }) {
  return <View style={styles.notice}><Text style={styles.info}>ⓘ</Text><Text style={[ui.body, ui.grow]}>{text}</Text></View>;
}
const styles = StyleSheet.create({
  preview: { ...ui.muted, fontSize: 11 },
  step: { ...ui.green, fontWeight: '400', fontSize: 14 },
  description: { ...ui.muted, fontSize: 15, lineHeight: 23 },
  field: { gap: 12 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { ...ui.body, color: Colors.light.gray2, fontSize: 15 },
  input: { borderRadius: 24, padding: 16, backgroundColor: Colors.light.white },
  statement: { minHeight: 140, textAlignVertical: 'top', lineHeight: 23 },
  readOnly: { borderWidth: 0, padding: 0, minHeight: 0 },
  browse: { backgroundColor: Colors.light.primary, paddingHorizontal: 20, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 4 },
  browseText: { ...ui.buttonText, fontSize: 14 },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 16, padding: 8 },
  photo: { minHeight: 160, backgroundColor: Colors.light.mist, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 16 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: Colors.light.mist, padding: 16, borderRadius: 24 },
  info: { fontSize: 23, color: Colors.light.primary },
  footer: { gap: 8 },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  linkText: { ...ui.green, fontSize: 15 },
  success: { alignItems: 'center', gap: 16, paddingVertical: 20 },
  successIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  status: { ...ui.body, backgroundColor: Colors.light.mist, padding: 12, borderRadius: 18 },
});
