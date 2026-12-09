import { Wundergrow, WundergrowLayout } from '@/constants/theme';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Card, Field, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { useAuth } from '@/hooks/use-auth';
import type { AppError } from '@/services/errors';
import { isAppError, mapError } from '@/services/errors';
import {
  createProduct,
  deleteProduct,
  isSoldOut,
  listMyProducts,
  MAX_PRODUCT_DESCRIPTION_LENGTH,
  MAX_PRODUCT_NAME_LENGTH,
  PRODUCT_CATEGORIES,
  updateProduct,
  type Product,
  type ProductCategory,
} from '@/services/product-service';

/** `quantity` is blank for no limit. */
type Form = { name: string; category: ProductCategory | null; tokenValue: string; description: string; quantity: string; soldOut: boolean };
const EMPTY_FORM: Form = { name: '', category: null, tokenValue: '', description: '', quantity: '', soldOut: false };

function categoryLabel(category: ProductCategory): string {
  return PRODUCT_CATEGORIES.find((option) => option.value === category)?.label ?? category;
}

function tokens(count: number): string {
  return `${count} ${count === 1 ? 'token' : 'tokens'}`;
}

/** "Eggs · 5 tokens · 3 left", or "· Sold out"; the farm sees its own count, members never do. */
function productLine(product: Product): string {
  const parts = [categoryLabel(product.category), tokens(product.tokenValue)];
  if (isSoldOut(product)) parts.push('Sold out');
  else if (product.quantity !== null) parts.push(`${product.quantity} left`);
  return parts.join(' · ');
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
    setForm(product ? {
      name: product.name,
      category: product.category,
      tokenValue: String(product.tokenValue),
      description: product.description ?? '',
      quantity: product.quantity === null ? '' : String(product.quantity),
      soldOut: product.soldOut,
    } : EMPTY_FORM);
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
    const input = {
      name: form.name,
      category: form.category,
      tokenValue: Number(form.tokenValue),
      description: form.description,
      quantity: form.quantity.trim() ? Number(form.quantity) : null,
      soldOut: form.soldOut,
    };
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
  const productToRemove = products.find(product => product.id === removing);
  function closeRemoval() {
    if (busy) return;
    setRemoving(null);
    setError(null);
  }

  const fieldError = (field: string) => error?.fieldErrors?.[field];

  return <>
    <Text accessibilityRole="header" style={[ui.heading, { marginTop: 24 }]}>Your products</Text>

    {editing !== null && <Card title={editing === 'new' ? 'Add a product' : 'Edit product'}>
      <Field editable={!busy} label="Product name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder="e.g. Heirloom Tomatoes" error={form.name.length > MAX_PRODUCT_NAME_LENGTH ? `Product name must be at most ${MAX_PRODUCT_NAME_LENGTH} characters` : fieldError('name')} />
      <View style={ui.field}>
        <Text style={ui.label}>Category</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Category: ${form.category ? categoryLabel(form.category) : 'not selected'}`} disabled={busy} accessibilityState={{ expanded: categoryOpen, disabled: busy }} onPress={() => setCategoryOpen(!categoryOpen)} style={[ui.input, styles.select]}>
          <Text style={form.category ? ui.body : ui.muted}>{form.category ? categoryLabel(form.category) : 'Select a category'}</Text><Text style={ui.muted}>⌄</Text>
        </Pressable>
        {categoryOpen && <View accessibilityRole="radiogroup" style={styles.options}>{PRODUCT_CATEGORIES.map((option) => <Pressable key={option.value} accessibilityRole="radio" disabled={busy} accessibilityState={{ disabled: busy, checked: form.category === option.value }} onPress={() => { setForm({ ...form, category: option.value }); setCategoryOpen(false); }} style={styles.option}><Text style={form.category === option.value ? [ui.body, { color: Wundergrow.leaf }] : ui.body}>{option.label}</Text></Pressable>)}</View>}
      </View>
      {fieldError('category') && <Text style={ui.error}>{fieldError('category')}</Text>}
      <Field editable={!busy} label="Token value" value={form.tokenValue} onChangeText={(tokenValue) => setForm({ ...form, tokenValue })} numeric placeholder="Tokens to exchange for it" error={fieldError('tokenValue')} />
      <Text style={ui.muted}>Members exchange tokens earned at your farm for this product.</Text>
      <Field editable={!busy} multiline label="Description (optional)" value={form.description} onChangeText={(description) => setForm({ ...form, description })} placeholder="What members get, and anything about pickup" error={form.description.trim().length > MAX_PRODUCT_DESCRIPTION_LENGTH ? `Description must be at most ${MAX_PRODUCT_DESCRIPTION_LENGTH} characters` : fieldError('description')} />
      <Field editable={!busy} label="Quantity (optional)" value={form.quantity} onChangeText={(quantity) => setForm({ ...form, quantity })} numeric placeholder="Leave blank for no limit" error={fieldError('quantity')} />
      <Text style={ui.muted}>Each redemption lowers it. At 0 the product shows as sold out. Members never see how many are left.</Text>
      <View style={styles.preference}>
        <View style={ui.grow}><Text style={ui.body}>Sold out</Text><Text style={ui.muted}>Members can’t redeem it until you turn this off.</Text></View>
        <Switch accessibilityLabel="Sold out" accessibilityState={{ disabled: busy, checked: form.soldOut }} value={form.soldOut} disabled={busy} onValueChange={(soldOut) => setForm({ ...form, soldOut })} />
      </View>
      {error && !error.fieldErrors && <Text accessibilityRole="alert" style={ui.error}>{error.message}</Text>}
      <Button label={busy ? 'Saving…' : editing === 'new' ? 'Add product' : 'Save product'} disabled={!canSave || busy} onPress={() => void save()} />
      <Pressable accessibilityRole="button" onPress={closeForm} disabled={busy} style={styles.link}><Text style={ui.link}>Cancel</Text></Pressable>
    </Card>}

    {status === 'loading' && <Card><Text style={ui.muted}>Loading…</Text></Card>}
    {status === 'error' && <Card>
      <Text accessibilityRole="alert" style={ui.error}>{loadError}</Text>
      <Button compact tone="outline" label="Try again" onPress={retry} />
    </Card>}
    {status === 'ready' && products.length === 0 && editing === null && <Card>
      <Text style={ui.body}>No products yet</Text>
      <Text style={ui.muted}>Add what community members can exchange your farm’s tokens for.</Text>
    </Card>}
    {status === 'ready' && editing === null && products.map(product => <View key={product.id} style={styles.product}>
      <View style={styles.productRow}>
        <Text style={ui.body}>{product.name}</Text>
        {!!product.description && <Text style={ui.muted}>{product.description}</Text>}
        <Text style={ui.muted}>{productLine(product)}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${product.name}`} disabled={busy}
          onPress={() => openForm(product)} style={[styles.action, styles.editAction]}>
          <Text style={ui.body}>Edit</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${product.name}`} disabled={busy}
          onPress={() => { setRemoving(product.id); setError(null); }} style={[styles.action, styles.removeAction]}>
          <Text style={ui.body}>Remove</Text>
        </Pressable>
      </View>
    </View>)}
    {editing === null && status === 'ready' && <Button compact label="＋ Add a product" onPress={() => openForm()} />}
    {productToRemove && <Modal transparent animationType="fade" onRequestClose={closeRemoval}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.sheet}>
          <Text accessibilityRole="header" style={ui.heading}>Remove {productToRemove.name}?</Text>
          <Text style={ui.body}>This permanently removes the product from your farm. A product members have redeemed can’t be removed; mark it sold out instead.</Text>
          <View style={[ui.card, styles.summary]}>
            <Text style={ui.cardTitle}>{productToRemove.name}</Text>
            <Text style={ui.muted}>{productLine(productToRemove)}</Text>
          </View>
          {!!error && <Text accessibilityRole="alert" style={ui.error}>{error.message}</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel={`Confirm removing ${productToRemove.name}`}
            disabled={busy} onPress={() => void remove(productToRemove)} style={[ui.primaryButton, styles.destructive, busy && ui.disabledButton]}>
            <Text style={ui.body}>{busy ? 'Removing…' : 'Remove product'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={closeRemoval} style={styles.link}>
            <Text style={ui.link}>Keep product</Text>
          </Pressable>
        </View>
      </View>
    </Modal>}
  </>;
}

const styles = StyleSheet.create({
  select: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  // As the public profile switch in Farm settings.
  preference: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  options: { borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white, overflow: 'hidden' },
  option: { minHeight: 48, justifyContent: 'center', padding: 12 },
  // Figma "Vegetables product": the row, then Edit and Remove under it.
  product: { gap: 8, alignItems: 'center' },
  productRow: { width: '100%', minHeight: 60, justifyContent: 'center', gap: 4, padding: 16, borderWidth: 1, borderColor: Wundergrow.lightGray, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white },
  actions: { flexDirection: 'row', gap: 8, width: '90%' },
  action: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: WundergrowLayout.cardRadius, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  editAction: { backgroundColor: Wundergrow.white, borderColor: Wundergrow.darkGray },
  removeAction: { backgroundColor: Wundergrow.error, borderColor: Wundergrow.forest },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: Wundergrow.backdrop },
  sheet: { width: '100%', maxWidth: 480, gap: 16, padding: 24, paddingBottom: 36, borderTopLeftRadius: WundergrowLayout.cardRadius, borderTopRightRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.canvas },
  summary: { gap: 4 },
  destructive: { backgroundColor: Wundergrow.error, borderColor: Wundergrow.forest },
  link: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
