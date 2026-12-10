import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  InteractionManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtTemplateComposite } from '@/components/ArtTemplateComposite';
import { useAppColors } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ACCOUNT_HEADER_CLEARANCE } from '@/constants/Layout';
import {
  openCheckoutUrl,
  registerCheckoutPrint,
  rememberCheckoutTemplate,
  rememberCheckoutTextures,
  rememberCheckoutSecondaryColor,
  requestCreateCheckoutSession,
  restoreCheckoutTemplate,
  restoreCheckoutTextures,
  restoreCheckoutSecondaryColor,
} from '@/lib/createStripeCheckout';
import {
  getArtTemplateById,
  getTemplateEyeCount,
  isDualEyeTemplate,
  recommendsLargeCanvas,
} from '@/lib/artTemplates';
import { useT, type TranslationKey } from '@/lib/i18n';
import {
  catalogHasPayableSkus,
  getCatalogProducts,
  getCatalogSource,
  uniqueCategories,
  type CatalogProduct,
} from '@/lib/merchOneCatalog';
import {
  CHECKOUT_PRINT_OUTPUT_WIDTH,
  prefetchCheckoutArtwork,
} from '@/lib/orderPrintUpload';
import { hasEnoughTextures, packTextureUris, unpackTextureUris } from '@/lib/textureUris';

type TFn = (key: TranslationKey, vars?: Record<string, string | number>) => string;

function paramString(v: string | string[] | undefined): string | undefined {
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (Array.isArray(v) && typeof v[0] === 'string' && v[0].trim()) return v[0].trim();
  return undefined;
}

function translateCategoryLabel(category: string, categoryLabel: string, t: TFn): string {
  if (category === 'canvas') return t('catalog.canvas');
  return categoryLabel;
}

function translateDescription(description: string | undefined, t: TFn): string | undefined {
  if (!description) return undefined;
  if (description === 'Galerie-Leinwand' || description === 'Gallery canvas') {
    return t('catalog.galleryCanvas');
  }
  return description;
}

export default function CheckoutScreen() {
  const c = useAppColors();
  const { width } = useWindowDimensions();
  const productCols = 2;
  const productGap = 10;
  const cardW = Math.floor((width - 36 - productGap * (productCols - 1)) / productCols);
  const t = useT();
  const { user } = useAuth();

  const params = useLocalSearchParams<{
    textureUri?: string | string[];
    textureUri2?: string | string[];
    textureUri3?: string | string[];
    textureUri4?: string | string[];
    textureUri5?: string | string[];
    templateId?: string | string[];
    secondaryColorTint?: string | string[];
    preferSizeCm?: string | string[];
    canceled?: string | string[];
  }>();
  const paramUris = useMemo(
    () =>
      unpackTextureUris({
        textureUri: paramString(params.textureUri),
        textureUri2: paramString(params.textureUri2),
        textureUri3: paramString(params.textureUri3),
        textureUri4: paramString(params.textureUri4),
        textureUri5: paramString(params.textureUri5),
      }),
    [params.textureUri, params.textureUri2, params.textureUri3, params.textureUri4, params.textureUri5]
  );
  const paramTemplateId = paramString(params.templateId);
  const paramSecondaryColor = paramString(params.secondaryColorTint);
  const preferSizeCm = paramString(params.preferSizeCm);
  const canceled = paramString(params.canceled) === '1' || paramString(params.canceled) === 'true';

  const [textureUris, setTextureUris] = useState<string[]>(paramUris);
  const textureUri = textureUris[0];
  const packedTextures = useMemo(
    () => (textureUri ? packTextureUris(textureUris) : null),
    [textureUri, textureUris]
  );
  const [templateId, setTemplateId] = useState<string | undefined>(paramTemplateId);
  const [secondaryColorTint, setSecondaryColorTint] = useState(() => {
    if (paramSecondaryColor === '0') return false;
    if (paramSecondaryColor === '1') return true;
    return restoreCheckoutSecondaryColor();
  });

  useEffect(() => {
    if (paramUris.length) {
      setTextureUris(paramUris);
      rememberCheckoutTextures(paramUris);
    } else {
      const restored = restoreCheckoutTextures();
      if (restored.length) setTextureUris(restored);
    }

    if (paramTemplateId) {
      setTemplateId(paramTemplateId);
      rememberCheckoutTemplate(paramTemplateId);
    } else {
      const restoredTemplate = restoreCheckoutTemplate();
      if (restoredTemplate) setTemplateId(restoredTemplate);
    }

    if (paramSecondaryColor === '0') {
      setSecondaryColorTint(false);
      rememberCheckoutSecondaryColor(false);
    } else if (paramSecondaryColor === '1') {
      setSecondaryColorTint(true);
      rememberCheckoutSecondaryColor(true);
    } else if (!paramUris.length && !paramTemplateId) {
      setSecondaryColorTint(restoreCheckoutSecondaryColor());
    }
  }, [paramUris, paramTemplateId, paramSecondaryColor]);

  const template = useMemo(
    () => (templateId ? getArtTemplateById(templateId) : undefined),
    [templateId]
  );

  const products = useMemo(() => getCatalogProducts(), []);
  const categories = useMemo(() => uniqueCategories(products), [products]);
  const payable = catalogHasPayableSkus();

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'canvas');
  const visibleProducts = useMemo(
    () => products.filter((p) => p.category === categoryId),
    [products, categoryId]
  );

  const preferredDefaultId = useMemo(() => {
    const wantCm = preferSizeCm || (template && recommendsLargeCanvas(template) ? '40' : undefined);
    if (wantCm) {
      const hit = visibleProducts.find((p) => p.title.includes(wantCm) || p.id.includes(wantCm));
      if (hit) return hit.id;
    }
    return visibleProducts[0]?.id ?? products[0]?.id ?? '';
  }, [visibleProducts, products, preferSizeCm, template]);

  const [selectedId, setSelectedId] = useState(preferredDefaultId);
  const [didPreferSize, setDidPreferSize] = useState(false);

  useEffect(() => {
    if (!visibleProducts.find((p) => p.id === selectedId)) {
      setSelectedId(preferredDefaultId);
      return;
    }
    if (!didPreferSize && preferredDefaultId && preferredDefaultId !== selectedId) {
      setSelectedId(preferredDefaultId);
      setDidPreferSize(true);
    }
  }, [visibleProducts, selectedId, preferredDefaultId, didPreferSize]);

  const selected: CatalogProduct | null =
    products.find((p) => p.id === selectedId) ?? visibleProducts[0] ?? null;

  const [email, setEmail] = useState(() => user?.email?.trim() ?? '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [company, setCompany] = useState('');
  const [street, setStreet] = useState('');
  const [street2, setStreet2] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [country, setCountry] = useState('DE');
  const [region, setRegion] = useState('');

  const [status, setStatus] = useState<'idle' | 'uploading' | 'redirecting' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Keep checkout email tied to the signed-in account.
  useEffect(() => {
    const accountEmail = user?.email?.trim();
    if (accountEmail) setEmail(accountEmail);
  }, [user?.email]);

  const emailLocked = Boolean(user?.email?.trim());

  const inputSurface = { backgroundColor: c.surface, borderColor: c.border, color: c.text };
  const busy = status === 'uploading' || status === 'redirecting';
  const selectedCatLabel = selected
    ? translateCategoryLabel(selected.category, selected.categoryLabel, t)
    : '';
  const selectedDesc = selected ? translateDescription(selected.description, t) : undefined;

  const neededEyes = template ? getTemplateEyeCount(template) : 1;
  const hasAllEyes = hasEnoughTextures(textureUris, neededEyes);

  // Keep / restart prefetch when product aspect changes (gallery may already have started it).
  useEffect(() => {
    if (!packedTextures || !templateId || !template || !selected) return;
    if (isDualEyeTemplate(template) && !hasAllEyes) return;

    const input = {
      ...packedTextures,
      templateId,
      printAspectRatio: selected.printAspectRatio,
      secondaryColorTint,
      outputWidth: CHECKOUT_PRINT_OUTPUT_WIDTH,
    };

    const handle = InteractionManager.runAfterInteractions(() => {
      void prefetchCheckoutArtwork(input).catch(() => {
        /* Pay will retry / surface the error. */
      });
    });
    return () => handle.cancel();
  }, [
    packedTextures,
    textureUris.join('|'),
    templateId,
    template,
    selected?.id,
    selected?.printAspectRatio,
    secondaryColorTint,
    hasAllEyes,
  ]);

  async function onPay() {
    setErrorMsg(null);

    if (!textureUri || !packedTextures) {
      setErrorMsg(t('checkout.errNoArt'));
      setStatus('error');
      return;
    }
    if (!templateId || !template) {
      setErrorMsg(t('checkout.errNoTemplate'));
      setStatus('error');
      return;
    }
    if (isDualEyeTemplate(template) && !hasAllEyes) {
      setErrorMsg(
        neededEyes === 2
          ? t('checkout.errNoSecondIris')
          : t('checkout.errNoMultiIris', { count: neededEyes })
      );
      setStatus('error');
      return;
    }
    if (!selected) {
      setErrorMsg(t('checkout.errNoProduct'));
      setStatus('error');
      return;
    }
    if (!selected.sku) {
      setErrorMsg(t('checkout.errNoSku'));
      setStatus('error');
      return;
    }

    const cc = country.trim().toUpperCase().slice(0, 2);
    if (cc.length !== 2) {
      setErrorMsg(t('checkout.errCountry'));
      setStatus('error');
      return;
    }
    if ((cc === 'US' || cc === 'CA') && !region.trim()) {
      setErrorMsg(t('checkout.errRegion'));
      setStatus('error');
      return;
    }
    if (!email.trim() || !firstName.trim() || !lastName.trim() || !street.trim() || !city.trim() || !postcode.trim()) {
      setErrorMsg(t('checkout.errRequired'));
      setStatus('error');
      return;
    }

    try {
      setStatus('redirecting');
      // Let the redirect spinner paint; keep print render/upload in the background.
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 32));
      });
      rememberCheckoutTextures(textureUris);
      rememberCheckoutTemplate(templateId);
      rememberCheckoutSecondaryColor(secondaryColorTint);
      const artworkPromise = prefetchCheckoutArtwork({
        ...packedTextures,
        templateId,
        printAspectRatio: selected.printAspectRatio,
        secondaryColorTint,
        outputWidth: CHECKOUT_PRINT_OUTPUT_WIDTH,
      });

      // If prefetch already finished (or finishes within ~150ms), attach URL immediately.
      const ready = await Promise.race([
        artworkPromise.then((r) => ({ kind: 'ready' as const, r })),
        new Promise<{ kind: 'pending' }>((resolve) => setTimeout(() => resolve({ kind: 'pending' }), 150)),
      ]);

      const catLabel = translateCategoryLabel(selected.category, selected.categoryLabel, t);
      const stripeTitle = `${catLabel} ${selected.title}`.trim();
      const shipping = {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        company: company.trim() || undefined,
        street: street.trim(),
        street2: street2.trim() || undefined,
        city: city.trim(),
        postcode: postcode.trim(),
        country: cc,
        region: region.trim() || undefined,
      };
      const productLabel = `IrisArt ${stripeTitle} · ${template.title}`;
      const externalId = `irisart_${Date.now()}`;
      const userId = user?.id;

      const res =
        ready.kind === 'ready'
          ? await requestCreateCheckoutSession({
              printFileUrl: ready.r.printFileUrl,
              printStoragePath: ready.r.storagePath,
              templateId,
              productSku: selected.sku,
              productLabel,
              shipping,
              externalId,
              userId,
            })
          : await requestCreateCheckoutSession({
              pendingPrint: true,
              templateId,
              productSku: selected.sku,
              productLabel,
              shipping,
              externalId,
              userId,
            });

      if (!res.ok) {
        setErrorMsg(res.error);
        setStatus('error');
        return;
      }

      if (ready.kind === 'pending') {
        // Finish upload while the customer pays in Stripe.
        void artworkPromise
          .then(async ({ printFileUrl, storagePath }) => {
            const reg = await registerCheckoutPrint(res.sessionId, printFileUrl, storagePath);
            if (!reg.ok) {
              console.warn('register-checkout-print failed', reg.error);
            }
          })
          .catch((e) => {
            console.warn('background print upload failed', e instanceof Error ? e.message : String(e));
          });
      }

      await openCheckoutUrl(res.url);
      setStatus('idle');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setStatus('error');
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.chip,
              { borderColor: c.border, backgroundColor: c.surface },
              pressed && { opacity: 0.85 },
            ]}>
            <Text style={[styles.chipText, { color: c.text }]}>{t('checkout.back')}</Text>
          </Pressable>
          <Text style={[styles.hTitle, { color: c.pageText }]} numberOfLines={1}>
            {t('checkout.title')}
          </Text>
          <View style={{ width: ACCOUNT_HEADER_CLEARANCE }} />
        </View>

        {!textureUri ? (
          <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={[styles.cardTitle, { color: c.text }]}>{t('checkout.noImage')}</Text>
            <Text style={[styles.cardBody, { color: c.muted }]}>{t('checkout.noImageBody')}</Text>
          </View>
        ) : !template ? (
          <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={[styles.cardTitle, { color: c.text }]}>{t('checkout.noTemplate')}</Text>
            <Text style={[styles.cardBody, { color: c.muted }]}>{t('checkout.noTemplateBody')}</Text>
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {canceled ? (
              <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
                <Text style={[styles.cardTitle, { color: c.text }]}>{t('checkout.canceledTitle')}</Text>
                <Text style={[styles.cardBody, { color: c.muted }]}>{t('checkout.canceledBody')}</Text>
              </View>
            ) : null}

            {!payable ? (
              <View style={[styles.card, { borderColor: 'rgba(220,160,40,0.55)', backgroundColor: c.surface }]}>
                <Text style={[styles.cardTitle, { color: c.text }]}>{t('checkout.catalogNoSku')}</Text>
                <Text style={[styles.cardBody, { color: c.muted }]}>
                  {t('checkout.catalogNoSkuBody', { source: getCatalogSource() })}
                </Text>
              </View>
            ) : null}

            <Text style={[styles.sectionTitle, { color: c.pageText }]}>{t('checkout.printMotif')}</Text>
            <View style={[styles.summaryCard, { borderColor: c.border, backgroundColor: c.surface }]}>
              <Text style={[styles.cardTitle, { color: c.text }]}>{template.title}</Text>
              <View style={{ alignItems: 'center', marginTop: 8 }}>
                {packedTextures ? (
                  <ArtTemplateComposite
                    key={`checkout:${template.id}:${textureUris.join('|')}:${secondaryColorTint ? '1' : '0'}`}
                    {...packedTextures}
                    template={template}
                    width={Math.min(280, width - 48)}
                    secondaryColorTint={secondaryColorTint}
                    quality="preview"
                  />
                ) : null}
              </View>
              {recommendsLargeCanvas(template) ? (
                <Text style={[styles.cardBody, { color: c.muted }]}>{t('shop.largeCanvasHint')}</Text>
              ) : null}
              <Text style={[styles.cardBody, { color: c.muted }]}>{t('checkout.printHint')}</Text>
              <Text style={[styles.cardBody, { color: c.muted }]}>{t('checkout.digitalIncluded')}</Text>
            </View>

            <Text style={[styles.sectionTitle, { color: c.pageText }]}>{t('checkout.pickProduct')}</Text>
            {categories.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
                {categories.map((cat) => {
                  const active = cat.id === categoryId;
                  return (
                    <Pressable
                      key={cat.id}
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => setCategoryId(cat.id)}
                      style={({ pressed }) => [
                        styles.catChip,
                        {
                          borderColor: active ? c.chipBorderActive : c.chipBorder,
                          backgroundColor: active ? c.chipBgActive : c.chipBg,
                          opacity: pressed ? 0.9 : 1,
                        },
                      ]}>
                      <Text style={[styles.catChipText, { color: active ? c.chipTextActive : c.chipText }]}>
                        {translateCategoryLabel(cat.id, cat.label, t)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <View style={[styles.productGrid, { gap: productGap }]}>
              {visibleProducts.map((p) => {
                const active = p.id === selected?.id;
                const catLabel = translateCategoryLabel(p.category, p.categoryLabel, t);
                const desc = translateDescription(p.description, t);
                const thumbW = Math.max(96, cardW - 2);
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => setSelectedId(p.id)}
                    style={({ pressed }) => [
                      styles.productCard,
                      {
                        width: cardW,
                        borderColor: active ? c.tint : c.border,
                        backgroundColor: c.surface,
                        opacity: pressed ? 0.92 : 1,
                      },
                    ]}>
                    <View style={styles.productPhotoWrap}>
                      {packedTextures && template ? (
                        <ArtTemplateComposite
                          key={`product:${p.id}:${template.id}:${textureUris.join('|')}:${secondaryColorTint ? '1' : '0'}`}
                          {...packedTextures}
                          template={template}
                          width={thumbW}
                          secondaryColorTint={secondaryColorTint}
                          quality="thumb"
                        />
                      ) : p.imageUrl ? (
                        <Image source={{ uri: p.imageUrl }} style={styles.productPhoto} resizeMode="cover" />
                      ) : (
                        <View style={[styles.productPhoto, { backgroundColor: '#1a1a1f' }]} />
                      )}
                      {active ? (
                        <View style={[styles.selectedBadge, { backgroundColor: c.tint }]}>
                          <Text style={styles.selectedBadgeText}>{t('common.selected')}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.productTitle, { color: c.text }]} numberOfLines={2}>
                      {p.title}
                    </Text>
                    <Text style={[styles.productMeta, { color: c.muted }]} numberOfLines={1}>
                      {catLabel}
                      {desc ? ` · ${desc}` : ''}
                    </Text>
                    <Text style={[styles.productPrice, { color: c.text }]}>{p.priceLabel}</Text>
                  </Pressable>
                );
              })}
            </View>

            {selected ? (
              <View style={[styles.summaryCard, { borderColor: c.border, backgroundColor: c.surface }]}>
                <Text style={[styles.cardTitle, { color: c.text }]}>{t('checkout.selection')}</Text>
                <Text style={[styles.cardBody, { color: c.muted }]}>
                  {selectedCatLabel} — {selected.title}
                  {selectedDesc ? `\n${selectedDesc}` : ''}
                </Text>
                <Text style={[styles.summaryPrice, { color: c.text }]}>{selected.priceLabel}</Text>
              </View>
            ) : null}

            <Text style={[styles.sectionTitle, { color: c.pageText }]}>{t('checkout.shipping')}</Text>
            <View style={[styles.formCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={styles.form}>
              <LabeledInput
                label={t('checkout.email')}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                editable={!emailLocked}
                hint={emailLocked ? t('checkout.emailFromAccount') : undefined}
                style={inputSurface}
                labelColor={c.text}
                placeholderColor={c.inputPlaceholder}
              />
              <LabeledInput label={t('checkout.firstName')} value={firstName} onChangeText={setFirstName} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput label={t('checkout.lastName')} value={lastName} onChangeText={setLastName} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput label={t('checkout.company')} value={company} onChangeText={setCompany} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput label={t('checkout.street')} value={street} onChangeText={setStreet} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput label={t('checkout.street2')} value={street2} onChangeText={setStreet2} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput label={t('checkout.postcode')} value={postcode} onChangeText={setPostcode} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput label={t('checkout.city')} value={city} onChangeText={setCity} style={inputSurface} labelColor={c.text} placeholderColor={c.inputPlaceholder} />
              <LabeledInput
                label={t('checkout.country')}
                value={country}
                onChangeText={(v) => setCountry(v.toUpperCase().slice(0, 2))}
                autoCapitalize="characters"
                maxLength={2}
                style={inputSurface}
                labelColor={c.text}
                placeholderColor={c.inputPlaceholder}
              />
              <LabeledInput
                label={t('checkout.region')}
                value={region}
                onChangeText={setRegion}
                style={inputSurface}
                labelColor={c.text}
                placeholderColor={c.inputPlaceholder}
              />
            </View>
            </View>

            {errorMsg ? (
              <View style={[styles.card, { borderColor: 'rgba(220,80,80,0.5)', backgroundColor: c.surface }]}>
                <Text style={[styles.cardTitle, { color: c.text }]}>{t('checkout.payFailed')}</Text>
                <Text style={[styles.cardBody, { color: c.text }]}>{errorMsg}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void onPay()}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: c.tint,
                  opacity: busy ? 0.55 : pressed ? 0.88 : 1,
                },
              ]}>
              {busy ? (
                <View style={styles.busyRow}>
                  <ActivityIndicator color="#fff" />
                  <Text style={styles.primaryBtnText}>
                    {status === 'uploading' ? t('checkout.uploading') : t('checkout.redirecting')}
                  </Text>
                </View>
              ) : (
                <Text style={styles.primaryBtnText}>
                  {selected?.priceLabel
                    ? t('checkout.payCtaPrice', { price: selected.priceLabel })
                    : t('checkout.payCta')}
                </Text>
              )}
            </Pressable>
            <Text style={[styles.legal, { color: c.pageMuted }]}>{t('checkout.legal')}</Text>
            <View style={styles.legalLinks}>
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push('/privacy')}
                style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.legalLink, { color: c.pageMuted }]}>{t('account.privacy')}</Text>
              </Pressable>
              <Text style={[styles.legalSep, { color: c.pageMuted }]}>·</Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push('/terms')}
                style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.legalLink, { color: c.pageMuted }]}>{t('account.terms')}</Text>
              </Pressable>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function LabeledInput({
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
  maxLength,
  editable = true,
  hint,
  style,
  labelColor,
  placeholderColor,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  editable?: boolean;
  hint?: string;
  style: { backgroundColor: string; borderColor: string; color: string };
  labelColor: string;
  placeholderColor: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'sentences'}
        maxLength={maxLength}
        editable={editable}
        selectTextOnFocus={editable}
        placeholderTextColor={placeholderColor}
        style={[
          styles.input,
          {
            backgroundColor: style.backgroundColor,
            borderColor: style.borderColor,
            color: style.color,
            opacity: editable ? 1 : 0.72,
          },
        ]}
      />
      {hint ? <Text style={[styles.fieldHint, { color: placeholderColor }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: 18, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: 72,
    alignItems: 'center',
  },
  chipText: { fontSize: 13.5, fontWeight: '600' },
  hTitle: { flex: 1, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  scroll: { paddingBottom: 48, gap: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  catRow: { gap: 8, paddingBottom: 2 },
  catChip: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  catChipText: { fontSize: 13.5, fontWeight: '750' },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  productCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingBottom: 6,
  },
  productPhotoWrap: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#111',
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productPhoto: { width: '100%', height: '100%' },
  selectedBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  selectedBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  productTitle: {
    fontSize: 11.5,
    fontWeight: '850',
    marginTop: 6,
    paddingHorizontal: 6,
  },
  productMeta: { fontSize: 10, marginTop: 1, paddingHorizontal: 6 },
  productPrice: { fontSize: 11.5, fontWeight: '800', marginTop: 4, paddingHorizontal: 6 },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  cardBody: { fontSize: 14, lineHeight: 20 },
  summaryPrice: { fontSize: 18, fontWeight: '850', marginTop: 4 },
  form: { gap: 12 },
  formCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  fieldHint: { fontSize: 12, lineHeight: 16 },
  input: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 16,
  },
  primaryBtn: {
    marginTop: 8,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  primaryBtnText: { color: '#fff', fontSize: 16.5, fontWeight: '800' },
  legal: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  legalLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  legalLink: { fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  legalSep: { fontSize: 12 },
});
