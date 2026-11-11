import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Field, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { useAuth } from '@/hooks/use-auth';
import type { AppError } from '@/services/errors';
import { isAppError, mapError } from '@/services/errors';
import {
  createProduct,
  deleteProduct,
  listMyProducts,
  MAX_PRODUCT_NAME_LENGTH,
  PRODUCT_CATEGORIES,
  updateProduct,
  type Product,
  type ProductCategory,
} from '@/services/product-service';

type Form = { name: string; category: ProductCategory | null; tokenValue: string };
const EMPTY_FORM: Form = { name: '', category: null, tokenValue: '' };

function categoryLabel(category: ProductCategory): string {
  return PRODUCT_CATEGORIES.find((option) => option.value === category)?.label ?? category;
}

function tokens(count: number): string {
  return `${count} ${count === 1 ? 'token' : 'tokens'}`;
}

function toAppError(error: unknown): AppError {
  return isAppError(error) ? error : mapError(error);
}

/**
 * The farm's priced products on the dashboard (docs/data-model.md, products).
 * TODO(design): not in the prototype; built from the dashboard's own pieces.
 */
export function FarmProducts() {
  const { farm } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  // null: no form open; 'new': adding; otherwise the id of the product being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const fetchProducts = useCallback(
    () =>
      listMyProducts().then(
        (list) => {
          setProducts(list);
          setStatus('ready');
        },
        (caught: unknown) => {
          setLoadError(toAppError(caught).message);
          setStatus('error');
        },
      ),
    [],
  );

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  function retry() {
    setStatus('loading');
    void fetchProducts();
  }

  function openForm(product?: Product) {
    setEditing(product ? product.id : 'new');
    setForm(product ? { name: product.name, category: product.category, tokenValue: String(product.tokenValue) } : EMPTY_FORM);
    setCategoryOpen(false);
    setRemoving(null);
    setError(null);
  }

  function closeForm() {
    setEditing(null);
    setError(null);
  }

  async function save() {
    if (!farm || !form.category || busy) return;
    setBusy(true);
    setError(null);
    const input = { name: form.name, category: form.category, tokenValue: Number(form.tokenValue) };
    try {
      const saved = editing === 'new' ? await createProduct(farm.id, input) : await updateProduct(editing as string, input);
      setProducts((current) =>
        [...current.filter((product) => product.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditing(null);
    } catch (caught) {
      setError(toAppError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove(product: Product) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteProduct(product.id);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setRemoving(null);
    } catch (caught) {
      setError(toAppError(caught));
    } finally {
      setBusy(false);
    }
  }

  const canSave = form.name.trim().length > 0 && form.category !== null && form.tokenValue.trim().length > 0;
  const fieldError = (field: string) => error?.fieldErrors?.[field];

  return <>
    <Text accessibilityRole="header" style={ui.heading}>Your products</Text>
    {editing === null && status === 'ready' && <Button label="＋ Add a product" onPress={() => openForm()} />}

    {editing !== null && <Card title={editing === 'new' ? 'Add a product' : 'Edit product'}>
      <Field editable={!busy} label="Product name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder="e.g. Heirloom Tomatoes" error={form.name.length > MAX_PRODUCT_NAME_LENGTH ? `Product name must be at most ${MAX_PRODUCT_NAME_LENGTH} characters` : fieldError('name')} />
      <View style={ui.field}>
        <Text style={ui.label}>Category</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Category: ${form.category ? categoryLabel(form.category) : 'not selected'}`} disabled={busy} accessibilityState={{ expanded: categoryOpen, disabled: busy }} onPress={() => setCategoryOpen(!categoryOpen)} style={[ui.input, styles.select]}>
          <Text style={form.category ? ui.body : ui.muted}>{form.category ? categoryLabel(form.category) : 'Select a category'}</Text><Text style={ui.muted}>⌄</Text>
        </Pressable>
        {categoryOpen && <View accessibilityRole="radiogroup" style={styles.options}>{PRODUCT_CATEGORIES.map((option) => <Pressable key={option.value} accessibilityRole="radio" disabled={busy} accessibilityState={{ disabled: busy, checked: form.category === option.value }} onPress={() => { setForm({ ...form, category: option.value }); setCategoryOpen(false); }} style={styles.option}><Text style={form.category === option.value ? ui.green : ui.body}>{option.label}</Text></Pressable>)}</View>}
      </View>
      {fieldError('category') && <Text style={ui.error}>{fieldError('category')}</Text>}
      <Field editable={!busy} label="Token value" value={form.tokenValue} onChangeText={(tokenValue) => setForm({ ...form, tokenValue })} numeric placeholder="Tokens to exchange for it" error={fieldError('tokenValue')} />
      <Text style={ui.muted}>Members exchange tokens earned at your farm for this product.</Text>
      {error && !error.fieldErrors && <Text accessibilityRole="alert" style={ui.error}>{error.message}</Text>}
      <Button label={busy ? 'Saving…' : editing === 'new' ? 'Add product' : 'Save product'} disabled={!canSave || busy} onPress={() => void save()} />
      <Pressable accessibilityRole="button" onPress={closeForm} disabled={busy} style={styles.link}><Text style={ui.muted}>Cancel</Text></Pressable>
    </Card>}

    {status === 'loading' && <Card><Text style={ui.muted}>Loading…</Text></Card>}
    {status === 'error' && <Card>
      <Text accessibilityRole="alert" style={ui.error}>{loadError}</Text>
      <Button label="Try again" onPress={retry} />
    </Card>}
    {status === 'ready' && products.length === 0 && editing === null && <Card>
      <Text style={ui.body}>No products yet</Text>
      <Text style={ui.muted}>Add what community members can exchange your farm’s tokens for.</Text>
    </Card>}
    {status === 'ready' && products.length > 0 && <Card>
      {products.map((product, index) => <View key={product.id} style={[styles.product, index > 0 && styles.divider]}>
        <View style={styles.productRow}>
          <View style={ui.grow}>
            <Text style={[ui.body, styles.productName]}>{product.name}</Text>
            <Text style={ui.muted}>{categoryLabel(product.category)} · {tokens(product.tokenValue)}</Text>
          </View>
          {removing !== product.id && <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${product.name}`} disabled={busy} onPress={() => openForm(product)} style={styles.link}><Text style={ui.green}>Edit</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${product.name}`} disabled={busy} onPress={() => { setRemoving(product.id); setError(null); }} style={styles.link}><Text style={styles.danger}>Remove</Text></Pressable>
          </View>}
        </View>
        {removing === product.id && <View style={styles.confirm}>
          {/* TODO(design): ui-spec §4.2 asks for a confirmation modal. */}
          <Text style={ui.body}>Remove {product.name}?</Text>
          {error && editing === null && <Text accessibilityRole="alert" style={ui.error}>{error.message}</Text>}
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Confirm removing ${product.name}`} disabled={busy} onPress={() => void remove(product)} style={styles.link}><Text style={styles.danger}>{busy ? 'Removing…' : 'Remove'}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setRemoving(null); setError(null); }} style={styles.link}><Text style={ui.muted}>Cancel</Text></Pressable>
          </View>
        </View>}
      </View>)}
    </Card>}
  </>;
}

const styles = StyleSheet.create({
  select: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  options: { borderWidth: 1, borderColor: '#E0E0E0', borderRadius: 10 },
  option: { minHeight: 48, justifyContent: 'center', padding: 12 },
  product: { gap: 10 },
  divider: { borderTopWidth: 1, borderColor: '#E0E0E0', paddingTop: 16 },
  productRow: { flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', gap: 12 },
  productName: { fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  confirm: { gap: 8 },
  link: { minHeight: 44, justifyContent: 'center' },
  danger: { fontFamily: ui.green.fontFamily, fontSize: 13, fontWeight: '700', color: '#EB5757' },
});
