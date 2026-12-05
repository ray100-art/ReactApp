// The form for adding a product, and for editing an existing product's
// details. The screens (src/app/admin/product/new.tsx and
// src/app/admin/product/edit/[id].tsx) load what it needs and show this.
//
// Adding asks for everything: photo, name, category, description, options,
// price, opening stock and the yes/no settings. Editing asks only for the
// details: price, stock, on sale and backorders already have their own forms
// on the product's page, with their own history and checks.
//
// Nothing is saved until the button at the bottom is pressed. Leaving with
// unsaved changes asks first. The database checks everything again
// (supabase/17_product_editor.sql); the checks here only give quicker, more
// precise messages.
import { useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ConfirmDialog, type ConfirmRequest } from '@/components/admin/confirm-dialog';
import { ActionBar, DetailColumns, useDetailColumns } from '@/components/admin/detail';
import { errorText, wholeNumber } from '@/components/admin/form-utils';
import { radius, space, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import {
  ActionButton, createAdminStyles, Divider, Field, FilterChips, Panel, Section, TextButton, ToggleRow,
} from '@/components/admin/ui';
import { goBackOrHome } from '@/components/app-screen';
import { Icon } from '@/components/icon';
import { ProductImage } from '@/components/shop/product-image';
import {
  createProduct, DETAILS_CONFLICT, updateProductDetails, type EditableProduct, type ProductDetails,
} from '@/data/admin-api';
import { pickProductPhoto, uploadProductPhoto, type PickedPhoto } from '@/data/product-photo-upload';
import { photoFromPath, type Category } from '@/data/shop-api';

const MAX_OPTIONS = 3;
const MAX_CHOICES = 20;

// An option while it's being typed: the choices are one comma-separated text
type OptionDraft = { key: number; name: string; choices: string };

type Draft = {
  title: string;
  categoryId: string;
  description: string;
  options: OptionDraft[];
  imagePath: string | null; // the saved photo, or one uploaded during an earlier try
  picked: PickedPhoto | null; // a newly chosen photo, uploaded when saving
  // Only when adding:
  price: string;
  was: string;
  opening: string;
  isActive: boolean;
  allowBackorder: boolean;
  // Both:
  freeShipping: boolean;
  isFlashDeal: boolean;
};

type Errors = Partial<Record<'photo' | 'title' | 'category' | 'description' | 'price' | 'was' | 'opening', string>> & {
  options?: Record<number, { name?: string; choices?: string }>; // by option key
};

let nextKey = 1;

// What usePreventRemove hands over: the navigation it held back
type LeaveAction = Parameters<NonNullable<Parameters<typeof usePreventRemove>[1]>>[0]['data']['action'];

function startingDraft(product?: EditableProduct): Draft {
  const details = product?.details;
  return {
    title: details?.title ?? '',
    categoryId: details?.categoryId ?? '',
    description: details?.description ?? '',
    options: (details?.options ?? []).map((option) => ({ key: nextKey++, name: option.name, choices: option.values.join(', ') })),
    imagePath: details?.imagePath ?? null,
    picked: null,
    price: '',
    was: '',
    opening: '0',
    isActive: true,
    // On, like the database's own default (10_allow_backorders.sql): customers
    // can keep ordering when it sells out, and wait for the restock
    allowBackorder: true,
    freeShipping: details?.freeShipping ?? false,
    isFlashDeal: details?.isFlashDeal ?? false,
  };
}

// "Black, white ,, Black" -> ["Black", "white"]
function splitChoices(text: string) {
  const seen = new Set<string>();
  return text.split(',').map((choice) => choice.trim()).filter((choice) => {
    if (!choice || seen.has(choice)) return false;
    seen.add(choice);
    return true;
  });
}

// What would be saved, for spotting unsaved changes
function comparable(draft: Draft) {
  const { options, picked, ...rest } = draft;
  return JSON.stringify({ ...rest, picked: picked?.uri ?? null, options: options.map(({ name, choices }) => [name, choices]) });
}

function check(draft: Draft, adding: boolean): Errors {
  const errors: Errors = {};
  const title = draft.title.trim();
  if (title.length < 3 || title.length > 140) errors.title = 'Give a name of 3 to 140 characters';
  if (!draft.categoryId) errors.category = 'Choose where it appears in the shop';
  if (draft.description.length > 4000) errors.description = 'Keep it under 4,000 characters';

  const optionErrors: NonNullable<Errors['options']> = {};
  const names = new Set<string>();
  for (const option of draft.options) {
    const name = option.name.trim();
    const choices = splitChoices(option.choices);
    const problem: { name?: string; choices?: string } = {};
    if (!name || name.length > 30) problem.name = 'Give the option a name of up to 30 characters, e.g. Colour';
    else if (names.has(name.toLowerCase())) problem.name = 'Two options have this name';
    names.add(name.toLowerCase());
    if (choices.length === 0) problem.choices = 'Type at least one choice';
    else if (choices.length > MAX_CHOICES) problem.choices = `At most ${MAX_CHOICES} choices`;
    else if (choices.some((choice) => choice.length > 30)) problem.choices = 'Each choice can be at most 30 characters';
    if (problem.name || problem.choices) optionErrors[option.key] = problem;
  }
  if (Object.keys(optionErrors).length > 0) errors.options = optionErrors;

  if (adding) {
    const price = wholeNumber(draft.price);
    const was = draft.was.trim() === '' ? null : wholeNumber(draft.was);
    const opening = wholeNumber(draft.opening);
    if (price === null || price < 1 || price > 10000000) errors.price = 'Enter the price in whole shillings, e.g. 2400';
    if (draft.was.trim() !== '' && (was === null || (price !== null && was <= price))) {
      errors.was = 'Must be higher than the price, or left empty';
    }
    if (opening === null || opening > 10000) errors.opening = 'Enter a number from 0 to 10,000';
  }
  return errors;
}

function countErrors(errors: Errors) {
  const { options, ...rest } = errors;
  const optionCount = Object.values(options ?? {}).reduce((sum, o) => sum + (o.name ? 1 : 0) + (o.choices ? 1 : 0), 0);
  return Object.values(rest).filter(Boolean).length + optionCount;
}

// product: the product being edited; leave it out to add a new one.
// onSaved: called with the product's id once it's saved.
// onReload: loads the latest saved details (after someone else changed them).
export function ProductEditor({ categories, product, onSaved, onReload }: {
  categories: Category[];
  product?: EditableProduct;
  onSaved: (id: string) => void;
  onReload?: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const twoColumns = useDetailColumns();
  const navigation = useNavigation();
  const adding = !product;

  const [initial] = useState(() => startingDraft(product));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [conflict, setConflict] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  // Set once "Discard changes" is chosen: the way out that was held back
  const [leaving, setLeaving] = useState<LeaveAction | null>(null);

  const dirty = comparable(draft) !== comparable(initial);
  const update = (changes: Partial<Draft>) => setDraft((current) => ({ ...current, ...changes }));

  // Leaving with unsaved changes asks first (the back arrow, Cancel, Android's
  // back button, the browser's back button)...
  usePreventRemove(dirty && !savedId && !leaving, ({ data }) => {
    setConfirm({
      title: 'Discard your changes?',
      message: adding ? 'This product hasn’t been added yet. If you leave now, what you typed is lost.'
        : 'Your changes haven’t been saved. If you leave now, they’re lost.',
      confirmLabel: 'Discard changes',
      cancelLabel: 'Keep editing',
      danger: true,
      run: async () => setLeaving(data.action),
    });
  });

  // ...and once the admin chose to discard, the guard above is off, so the
  // held-back way out can go ahead
  useEffect(() => {
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);

  // ...and so does closing or reloading the browser tab
  useEffect(() => {
    if (Platform.OS !== 'web' || !dirty || savedId) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, savedId]);

  // Once saved, the guard above is off; then move on
  useEffect(() => {
    if (savedId) onSaved(savedId);
  }, [savedId, onSaved]);

  async function choosePhoto() {
    setErrors((current) => ({ ...current, photo: undefined }));
    try {
      const picked = await pickProductPhoto();
      if (picked) update({ picked });
    } catch (e) {
      setErrors((current) => ({ ...current, photo: errorText(e) }));
    }
  }

  function setOption(key: number, changes: Partial<OptionDraft>) {
    update({ options: draft.options.map((option) => (option.key === key ? { ...option, ...changes } : option)) });
  }

  async function save() {
    const found = check(draft, adding);
    setErrors(found);
    const count = countErrors(found);
    if (count > 0) {
      setResult({ tone: 'error', text: count === 1 ? 'Check the field marked in red.' : `Check the ${count} fields marked in red.` });
      return;
    }

    setBusy(true);
    setResult(null);
    setConflict(false);
    try {
      // A newly chosen photo goes up first. Its path is kept, so trying
      // again after an error doesn't upload it twice.
      let imagePath = draft.imagePath;
      if (draft.picked) {
        try {
          imagePath = await uploadProductPhoto(draft.picked);
        } catch (e) {
          setErrors((current) => ({ ...current, photo: errorText(e) }));
          throw e;
        }
        uploadedPreviews.set(imagePath, draft.picked.uri);
        setDraft((current) => ({ ...current, imagePath, picked: null }));
      }

      const details: ProductDetails = {
        categoryId: draft.categoryId,
        title: draft.title.trim(),
        description: draft.description.trim(),
        options: draft.options.map((option) => ({ name: option.name.trim(), values: splitChoices(option.choices) })),
        imagePath,
        freeShipping: draft.freeShipping,
        isFlashDeal: draft.isFlashDeal,
      };
      if (product) {
        await updateProductDetails(product, details);
        setSavedId(product.id);
      } else {
        const id = await createProduct({
          ...details,
          price: wholeNumber(draft.price) ?? 0,
          originalPrice: draft.was.trim() === '' ? null : wholeNumber(draft.was),
          openingStock: wholeNumber(draft.opening) ?? 0,
          isActive: draft.isActive,
          allowBackorder: draft.allowBackorder,
        });
        setSavedId(id);
      }
    } catch (e) {
      const text = errorText(e);
      setConflict(DETAILS_CONFLICT.test(text));
      setResult({ tone: 'error', text });
    } finally {
      setBusy(false);
    }
  }

  // ---- The parts of the form ----

  const photo = (
    <Section title="Photo" subtitle="A square photo on a plain background looks best.">
      <Panel padded>
        <PhotoPicker draft={draft} error={errors.photo} busy={busy} onChoose={choosePhoto}
          onRemove={() => update({ imagePath: null, picked: null })} />
      </Panel>
    </Section>
  );

  const basics = (
    <Section title="Name and category">
      <Panel padded>
        <View style={styles.form}>
          <Field label="Name" value={draft.title} onChangeText={(title) => update({ title })} maxLength={140}
            placeholder="e.g. Handwoven kikoy beach towel" error={errors.title}
            hint="What customers see in the shop and in their orders." />
          <View style={styles.group}>
            <Text style={styles.label} nativeID="category-label">Category</Text>
            <FilterChips label="Category" alwaysWrap value={draft.categoryId}
              options={categories.map((category) => ({ id: category.id, label: category.name }))}
              onChange={(categoryId) => update({ categoryId })} />
            {errors.category ? <ErrorLine text={errors.category} /> : (
              <Text style={styles.muted}>Where customers find it when they browse.</Text>
            )}
          </View>
          <Field label="Description (optional)" value={draft.description} onChangeText={(description) => update({ description })}
            multiline maxLength={4000} error={errors.description}
            placeholder="Material, size, what’s in the box…" hint="Shown on the product’s page." />
        </View>
      </Panel>
    </Section>
  );

  const options = (
    <Section title="Options" subtitle="Choices the customer makes when buying, such as colour or size.">
      <Panel padded>
        <View style={styles.form}>
          {draft.options.length === 0 && (
            <Text style={styles.muted}>No options: customers buy it as it is.</Text>
          )}
          {draft.options.map((option, index) => (
            <View key={option.key} style={styles.group}>
              {index > 0 && <Divider />}
              <Field label={`Option ${index + 1} name`} value={option.name} maxLength={30} placeholder="e.g. Colour"
                onChangeText={(name) => setOption(option.key, { name })} error={errors.options?.[option.key]?.name} />
              <Field label="Choices" value={option.choices} placeholder="e.g. Black, White, Ocean blue"
                onChangeText={(choices) => setOption(option.key, { choices })} error={errors.options?.[option.key]?.choices}
                hint="Separate them with commas." />
              <View style={styles.leftLink}>
                <TextButton label="Remove this option" icon="close" tone="danger"
                  accessibilityLabel={`Remove option ${option.name.trim() || index + 1}`}
                  onPress={() => update({ options: draft.options.filter((o) => o.key !== option.key) })} />
              </View>
            </View>
          ))}
          {draft.options.length < MAX_OPTIONS ? (
            <View style={styles.leftLink}>
              <TextButton label="Add an option" icon="add"
                onPress={() => update({ options: [...draft.options, { key: nextKey++, name: '', choices: '' }] })} />
            </View>
          ) : <Text style={styles.muted}>A product can have up to {MAX_OPTIONS} options.</Text>}
        </View>
      </Panel>
    </Section>
  );

  const priceAndStock = adding && (
    <Section title="Price and stock">
      <Panel padded>
        <View style={styles.form}>
          <Field label="Price (KSh)" value={draft.price} onChangeText={(price) => update({ price })}
            keyboardType="number-pad" maxLength={10} error={errors.price} placeholder="e.g. 2400" />
          <Field label="Was price (KSh, optional)" value={draft.was} onChangeText={(was) => update({ was })}
            keyboardType="number-pad" maxLength={10} error={errors.was}
            hint="Shown crossed out next to the price, as a sale." />
          <Field label="Units on the shelf now" value={draft.opening} onChangeText={(opening) => update({ opening })}
            keyboardType="number-pad" maxLength={6} error={errors.opening}
            hint="Recorded in the stock history as the opening stock. Later deliveries: use Restock." />
        </View>
      </Panel>
    </Section>
  );

  const settings = (
    <Section title="In the shop">
      <Panel padded>
        {adding && (
          <>
            <ToggleRow label="On sale" value={draft.isActive} onChange={(isActive) => update({ isActive })}
              detail={draft.isActive ? 'Customers can see and buy it once it’s added' : 'Hidden from the shop until you switch it on'} />
            <Divider />
            <ToggleRow label="Allow backorders" value={draft.allowBackorder} onChange={(allowBackorder) => update({ allowBackorder })}
              detail={draft.allowBackorder ? 'Can be ordered beyond stock; customers are told it ships when restocked'
                : 'Stops at the stock available'} />
            <Divider />
          </>
        )}
        <ToggleRow label="Free delivery" value={draft.freeShipping} onChange={(freeShipping) => update({ freeShipping })}
          detail={draft.freeShipping ? 'Marked “Free delivery” in the shop' : 'The usual delivery fee applies'} />
        <Divider />
        <ToggleRow label="Flash deal" value={draft.isFlashDeal} onChange={(isFlashDeal) => update({ isFlashDeal })}
          detail={draft.isFlashDeal ? 'Listed under Flash deals on the shop’s home page' : 'Not in Flash deals'} />
      </Panel>
    </Section>
  );

  const footer = (
    <ActionBar message={result}>
      {conflict && onReload && (
        <ActionButton label="Load their changes" variant="secondary" icon="refresh" onPress={onReload}
          accessibilityHint="Your edits on this screen are lost" />
      )}
      <ActionButton label={adding ? 'Add product' : 'Save details'} grow={!twoColumns} onPress={save} busy={busy}
        disabled={!adding && !dirty} accessibilityHint={!adding && !dirty ? 'Change something first' : undefined} />
      <TextButton label="Cancel" onPress={goBackOrHome} disabled={busy} />
    </ActionBar>
  );

  return (
    <AdminScreen title={adding ? 'Add product' : 'Edit details'} footer={footer}>
      {twoColumns ? (
        <DetailColumns
          main={<>{basics}{options}</>}
          side={<>{photo}{priceAndStock}{settings}</>}
        />
      ) : (
        <>
          {photo}
          {basics}
          {options}
          {priceAndStock}
          {settings}
        </>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </AdminScreen>
  );
}

// Previews of photos uploaded on this device, by path, so the picture stays
// on screen without downloading it again
const uploadedPreviews = new Map<string, string>();

function PhotoPicker({ draft, error, busy, onChoose, onRemove }: {
  draft: Draft; error?: string; busy: boolean; onChoose: () => void; onRemove: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const local = draft.picked?.uri ?? (draft.imagePath ? uploadedPreviews.get(draft.imagePath) : undefined);
  const source = local ? { uri: local } : photoFromPath(draft.imagePath);
  const hasPhoto = !!source;
  return (
    <View style={styles.photoRow}>
      <ProductImage source={source} style={styles.photo} />
      <View style={styles.photoText}>
        <Text style={styles.muted}>
          {draft.picked ? 'New photo chosen. It’s uploaded when you save.' : hasPhoto ? 'Customers see this photo.'
            : 'No photo yet. Customers see a plain placeholder.'}
        </Text>
        <View style={styles.photoButtons}>
          <ActionButton label={hasPhoto ? 'Change photo' : 'Choose photo'} variant="secondary" icon="image"
            onPress={onChoose} disabled={busy} />
          {hasPhoto && <TextButton label="Remove photo" tone="danger" onPress={onRemove} disabled={busy} />}
        </View>
        {!!error && <ErrorLine text={error} />}
      </View>
    </View>
  );
}

function ErrorLine({ text }: { text: string }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.errorRow} accessibilityRole="alert">
      <Icon name="warning" size={16} color={colors.dangerText} />
      <Text style={styles.errorText}>{text}</Text>
    </View>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  form: { gap: space.lg },
  group: { gap: space.sm },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.label },
  leftLink: { flexDirection: 'row', marginLeft: -10 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.lg },
  photo: { width: 120, height: 120, borderRadius: radius.md },
  photoText: { flex: 1, minWidth: 180, gap: space.md },
  photoButtons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errorText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.dangerText },
});
