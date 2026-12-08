import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminCriteriaShell, CriteriaCard, CriteriaInput, CriteriaSelect, CriterionChip, criteriaActionStyle, evidenceFieldCount } from '@/components/admin-criteria-ui';
import { AdminEvidenceFields } from '@/components/admin-evidence-fields';
import { ErrorBanner } from '@/components/error-banner';
import { HomeActionButton, HomeMutedText } from '@/components/role-home-ui';
import { HomeLayout, Spacing, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { listAllBadgeTypes, type AdminBadgeType } from '@/services/badge-service';
import { getAdminCriterion, saveCriterion, setCriterionActive, type AdminCriterion, type CriterionInput } from '@/services/criteria-service';
import { isAppError, type AppError } from '@/services/errors';

type EditorData = { types: AdminBadgeType[]; criterion: AdminCriterion | null };
type LoadState = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & EditorData);

function toInput(criterion: AdminCriterion | null): CriterionInput {
  return {
    badgeTypeId: criterion?.badgeTypeId ?? '',
    name: criterion?.name ?? '',
    description: criterion?.description ?? '',
    rubric: criterion?.rubric ?? '',
    fields: criterion?.fields.map(({ label, fieldType, required, helpText }) => ({ label, fieldType, required, helpText: helpText ?? '' })) ?? [],
  };
}

export default function AdminCriterionScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <CriterionRoute key={id ?? 'new'} id={id} />;
}

function CriterionRoute({ id }: { id?: string }) {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([listAllBadgeTypes(), id ? getAdminCriterion(id) : Promise.resolve(null)]).then(
      ([types, criterion]) => {
        if (!active) return;
        setState(id && !criterion ? { status: 'error', message: 'This criterion could not be found.' } : { status: 'ready', types, criterion });
      },
      error => {
        if (active) setState({ status: 'error', message: isAppError(error) ? error.message : 'The criterion could not be loaded.' });
      },
    );
    return () => { active = false; };
  }, [id, attempt]);

  function shell(children: ReactNode, busy = false) {
    const back = () => router.dismissTo('/criteria');
    return (
      <AdminCriteriaShell title={id ? 'Criterion details' : 'Add New Criterion'}
        busy={busy} onBack={back} onCriteria={back}
        onHome={() => router.dismissTo('/home')} onUsers={() => router.replace('/users')} onAuditLog={() => router.replace('/audit')} onMore={() => router.replace('/admin-more')}>
        {children}
      </AdminCriteriaShell>
    );
  }

  if (state.status === 'loading') return shell(<HomeMutedText variant="staff">Loading criterion…</HomeMutedText>);
  if (state.status === 'error') return shell(<>
    <ErrorBanner message={state.message} />
    <HomeActionButton variant="staff" style={criteriaActionStyle} label="Try again" onPress={() => {
      setState({ status: 'loading' });
      setAttempt(value => value + 1);
    }} />
  </>);

  return <CriterionEditor {...state} shell={shell}
    onCreated={criterion => router.replace({ pathname: '/criterion', params: { id: criterion.id } })} />;
}

function CriterionEditor({ types, criterion, shell, onCreated }: EditorData & {
  shell: (children: ReactNode, busy: boolean) => ReactNode;
  onCreated: (criterion: AdminCriterion) => void;
}) {
  const [saved, setSaved] = useState(criterion);
  const [input, setInput] = useState(() => toInput(criterion));
  const [editingField, setEditingField] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);
  const locked = !!saved?.hasSubmissions;
  const dirty = JSON.stringify(input) !== JSON.stringify(toInput(saved));
  const badge = types.find(type => type.id === input.badgeTypeId);
  const errors = error?.fieldErrors ?? {};
  const options = types.map(type => ({ value: type.id, label: type.active ? type.name : `${type.name} (inactive)` }));

  function update(patch: Partial<CriterionInput>) {
    setInput(current => ({ ...current, ...patch }));
    setNotice('');
    setError(null);
  }

  async function persist(operation: 'save' | 'activate' | 'deactivate') {
    if (inFlight.current || editingField) return;
    if (operation === 'save' && locked) return;
    if (operation !== 'save' && (!saved || dirty)) return;
    const write = operation === 'save'
      ? () => saveCriterion(input, saved?.id)
      : saved && (() => setCriterionActive(saved.id, operation === 'activate'));
    if (!write) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const result = await write();
      setSaved(result);
      setInput(toInput(result));
      setConfirming(false);
      if (!saved) onCreated(result);
      else setNotice(operation === 'save' ? 'Changes saved.' : operation === 'activate' ? 'Criterion activated.' : 'Criterion deactivated.');
    } catch (failure) {
      const problem: AppError = isAppError(failure) ? failure : { code: 'UNKNOWN', message: 'The criterion could not be updated.', retryable: true };
      setError(problem);
      if (operation === 'save' && problem.code === 'INVALID_STATE_TRANSITION' && saved) {
        try {
          const latest = await getAdminCriterion(saved.id);
          if (latest?.hasSubmissions) {
            setSaved(latest);
            setInput(toInput(latest));
            setEditingField(false);
          }
        } catch {
          // Keep the server's lock error visible if refreshing the record fails.
        }
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function cancelActivation() {
    if (inFlight.current) return;
    setConfirming(false);
    setError(null);
  }

  return shell(
    <>
      {saved && (
        <View style={styles.group}>
          <Text accessibilityRole="header" style={[WundergrowType.subheading, { color: Wundergrow.forest }]}>{saved.name}</Text>
          <CriterionChip status={saved.status} />
          {locked && <CriteriaCard mist><HomeMutedText variant="staff">A farm has started an evidence submission. Criterion content is read-only.</HomeMutedText></CriteriaCard>}
        </View>
      )}
      {notice && <Text accessibilityLiveRegion="polite" style={[WundergrowType.smallStrong, { color: Wundergrow.forest }]}>{notice}</Text>}
      {locked ? <CriteriaInput label="Badge type" value={badge?.name ?? ''} /> :
        <CriteriaSelect label="Badge type" placeholder="Choose a badge type" value={input.badgeTypeId} options={options}
          disabled={busy || !options.length} error={errors.badgeTypeId} onChange={badgeTypeId => update({ badgeTypeId })} />}
      {!locked && <CriteriaInput label="Criterion name" value={input.name} placeholder="e.g. Rotational Grazing"
        disabled={busy} error={errors.name} onChange={name => update({ name })} />}
      <CriteriaInput label="Description" value={input.description} placeholder="Describe the regenerative practice."
        multiline disabled={busy} onChange={locked ? undefined : description => update({ description })} />
      <AdminEvidenceFields fields={input.fields} disabled={busy} errors={errors}
        onChange={locked ? undefined : fields => update({ fields })} onEditing={setEditingField} />
      <CriteriaInput label="Approval rubric" value={input.rubric} placeholder="Describe what constitutes sufficient evidence."
        multiline disabled={busy} onChange={locked ? undefined : rubric => update({ rubric })} />
      {!saved && <CriteriaCard><CriterionChip status="draft" /><HomeMutedText variant="staff">Save as a draft, then activate from criterion details when ready.</HomeMutedText></CriteriaCard>}
      {!confirming && error && <ErrorBanner message={error.message} />}
      {!locked && <HomeActionButton variant="staff" style={criteriaActionStyle}
        label={busy && !confirming ? 'Saving…' : !saved ? 'Save as draft' : saved.status === 'draft' ? 'Save draft' : 'Save changes'}
        onPress={busy || editingField || !options.length || (saved && !dirty) ? undefined : () => void persist('save')} />}
      {editingField && <HomeMutedText variant="staff">Finish adding or editing the evidence field before saving.</HomeMutedText>}
      {saved && (
        <>
          <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle}
            label={saved.active ? 'Deactivate' : 'Activate criterion'}
            onPress={busy || dirty || editingField ? undefined : () => {
              if (saved.active) void persist('deactivate');
              else { setError(null); setConfirming(true); }
            }} />
          {dirty && !editingField && <HomeMutedText variant="staff">Save your changes before changing the criterion’s status.</HomeMutedText>}
        </>
      )}
      {confirming && saved && (
        <Modal visible transparent animationType="fade" onRequestClose={cancelActivation}>
          <View style={styles.overlay}>
            <ScrollView contentContainerStyle={styles.modalScroll}>
              <View accessibilityViewIsModal role="dialog" accessibilityLabel="Criterion activation confirmation" style={[styles.dialog, { backgroundColor: Wundergrow.white }]}>
                <Text accessibilityRole="header" style={[WundergrowType.subheading, { color: Wundergrow.forest }]}>{`Activate ${saved.name}?`}</Text>
                <HomeMutedText variant="staff">Farms can submit evidence for this criterion after activation. Farms working toward this badge will also need to meet it.</HomeMutedText>
                <CriteriaCard mist><HomeMutedText variant="staff">{`${badge?.name ?? 'Badge type'} · ${evidenceFieldCount(saved.fields.length)}`}</HomeMutedText></CriteriaCard>
                {error && <ErrorBanner message={error.message} />}
                <HomeActionButton variant="staff" style={criteriaActionStyle} label={busy ? 'Activating…' : 'Activate criterion'}
                  onPress={busy ? undefined : () => void persist('activate')} />
                <HomeActionButton variant="staff" tone="secondary" style={criteriaActionStyle}
                  label={saved.status === 'draft' ? 'Keep as draft' : 'Cancel'} onPress={busy ? undefined : cancelActivation} />
              </View>
            </ScrollView>
          </View>
        </Modal>
      )}
    </>,
    busy && !confirming,
  );
}

const styles = StyleSheet.create({
  group: { gap: HomeLayout.itemGap },
  overlay: { flex: 1, backgroundColor: Wundergrow.backdrop },
  modalScroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  dialog: { width: '100%', maxWidth: 420, borderRadius: WundergrowLayout.cardRadius, padding: Spacing.four, gap: Spacing.three },
});
