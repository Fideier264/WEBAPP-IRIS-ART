import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  InteractionManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtTemplateComposite } from '@/components/ArtTemplateComposite';
import { AppBottomBar } from '@/components/AppBottomBar';
import { useAppColors } from '@/lib/appTheme';
import { ACCOUNT_HEADER_CLEARANCE, BOTTOM_BAR_CLEARANCE, HEADER_BACK_CHIP_MIN_WIDTH } from '@/constants/Layout';
import {
  ART_TEMPLATES,
  getArtTemplateHoles,
  getTemplateEyeCount,
  isDualEyeTemplate,
  isFreeDigitalTemplate,
  recommendsLargeCanvas,
  type ArtTemplate,
} from '@/lib/artTemplates';
import { useT } from '@/lib/i18n';
import { resolveEnhancedIrisUri } from '@/lib/aiIrisInpaint';
import { getCatalogProducts } from '@/lib/merchOneCatalog';
import {
  CHECKOUT_PRINT_OUTPUT_WIDTH,
  scheduleCheckoutArtworkPrefetch,
} from '@/lib/orderPrintUpload';
import {
  rememberCheckoutSecondaryColor,
  rememberCheckoutTemplate,
  rememberCheckoutTextures,
} from '@/lib/createStripeCheckout';
import { shareArtwork } from '@/lib/shareArtwork';
import {
  hydrateShopTextures,
  mergeShopTextures,
  moveShopTexture,
  setShopTextures,
  uniqueTextureCount,
} from '@/lib/shopTextures';
import { hasEnoughTextures, packTextureUris, textureUrisAsRouteParams, unpackTextureUris } from '@/lib/textureUris';

const COLLAPSIBLE_EYE_COUNTS = [2, 3, 4, 5] as const;

function isCollapsibleClassic(template: ArtTemplate): boolean {
  return template.id.startsWith('classic.') && getTemplateEyeCount(template) >= 2;
}

export default function ArtGalleryScreen() {
  const c = useAppColors();
  const t = useT();
  const params = useLocalSearchParams<{
    textureUri?: string;
    textureUri2?: string;
    textureUri3?: string;
    textureUri4?: string;
    textureUri5?: string;
    eyeCount?: string;
    sourceUri?: string;
    irisFingerprint?: string;
  }>();
  const paramUris = useMemo(
    () =>
      unpackTextureUris({
        textureUri: typeof params.textureUri === 'string' ? params.textureUri : undefined,
        textureUri2: typeof params.textureUri2 === 'string' ? params.textureUri2 : undefined,
        textureUri3: typeof params.textureUri3 === 'string' ? params.textureUri3 : undefined,
        textureUri4: typeof params.textureUri4 === 'string' ? params.textureUri4 : undefined,
        textureUri5: typeof params.textureUri5 === 'string' ? params.textureUri5 : undefined,
      }),
    [params.textureUri, params.textureUri2, params.textureUri3, params.textureUri4, params.textureUri5]
  );
  const sourceUri = typeof params.sourceUri === 'string' ? params.sourceUri : undefined;
  const irisFingerprint = typeof params.irisFingerprint === 'string' ? params.irisFingerprint : undefined;
  const expectedEyeCount = useMemo(() => {
    const n = Number.parseInt(typeof params.eyeCount === 'string' ? params.eyeCount : '', 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }, [params.eyeCount]);
  const [baseUris, setBaseUris] = useState<string[]>(() => mergeShopTextures(paramUris, expectedEyeCount));
  const [resolvedUris, setResolvedUris] = useState<string[]>(baseUris);
  const effectiveUris = resolvedUris.length ? resolvedUris : baseUris;
  const effectiveTextureUri = effectiveUris[0];
  const packed = effectiveTextureUri ? packTextureUris(effectiveUris) : null;
  const analysisUri = sourceUri ?? effectiveTextureUri;

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      await hydrateShopTextures();
      if (cancelled) return;
      const merged = mergeShopTextures(paramUris, expectedEyeCount);
      setBaseUris(merged);
      if (!merged.length) {
        setResolvedUris([]);
        return;
      }
      const next = await Promise.all(
        merged.map((uri, i) =>
          resolveEnhancedIrisUri({
            fingerprint: i === 0 ? irisFingerprint : undefined,
            fallbackUri: uri,
          })
        )
      );
      if (!cancelled) {
        const cleaned = next.filter((u): u is string => Boolean(u));
        setResolvedUris(cleaned);
        setShopTextures(cleaned.length ? cleaned : merged);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [paramUris, irisFingerprint, expectedEyeCount]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [secondaryColorTint, setSecondaryColorTint] = useState(true);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [gridThumbsReady, setGridThumbsReady] = useState(false);
  const [expandedEyes, setExpandedEyes] = useState<Partial<Record<number, boolean>>>({});

  const screenW = Dimensions.get('window').width;
  const cardWidth = Math.min(280, screenW - 48);
  const templateCols = 3;
  const gridGap = 8;
  const thumbWidth = Math.floor((screenW - 36 - gridGap * (templateCols - 1)) / templateCols);

  const allTemplates = ART_TEMPLATES;
  const mainTemplates = useMemo(
    () => allTemplates.filter((tmpl) => !isCollapsibleClassic(tmpl)),
    [allTemplates]
  );
  const collapsibleGroups = useMemo(
    () =>
      COLLAPSIBLE_EYE_COUNTS.map((eyes) => ({
        eyes,
        templates: allTemplates.filter(
          (tmpl) => tmpl.id.startsWith('classic.') && getTemplateEyeCount(tmpl) === eyes
        ),
      })).filter((g) => g.templates.length > 0),
    [allTemplates]
  );

  const selected = useMemo(
    () =>
      allTemplates.find((tmpl) => tmpl.id === selectedId) ??
      mainTemplates[0] ??
      allTemplates[0] ??
      null,
    [allTemplates, mainTemplates, selectedId]
  );

  const neededEyes = selected ? getTemplateEyeCount(selected) : 1;
  const selectedIsMulti = selected ? isDualEyeTemplate(selected) : false;
  const hasAllEyes = hasEnoughTextures(effectiveUris, neededEyes);
  const selectedIsClassic = Boolean(selected && isFreeDigitalTemplate(selected));
  const canOrder = Boolean(selected && effectiveTextureUri && hasAllEyes);
  const canFreeDownload = Boolean(selectedIsClassic && effectiveTextureUri && hasAllEyes);
  const showLargeCanvasHint = Boolean(selected && recommendsLargeCanvas(selected));

  const onFreeDownload = async () => {
    if (!selected || !packed || downloadBusy || !selectedIsClassic) return;
    setDownloadBusy(true);
    try {
      await shareArtwork({
        ...packed,
        template: selected,
        secondaryColorTint,
        title: selected.title,
      });
    } catch (e) {
      Alert.alert(t('shop.downloadFailed'), e instanceof Error ? e.message : String(e));
    } finally {
      setDownloadBusy(false);
    }
  };

  const onReorderEye = (index: number, direction: -1 | 1) => {
    const next = moveShopTexture(index, direction, effectiveUris);
    if (!next.length) return;
    setBaseUris(next);
    setResolvedUris(next);
  };

  const showSecondaryToggle = Boolean(selected?.multiColorTint);

  useEffect(() => {
    if (!allTemplates.length) return;
    if (allTemplates.find((tmpl) => tmpl.id === selectedId)) return;
    const multi =
      effectiveUris.length >= 2
        ? allTemplates.find((tmpl) => getTemplateEyeCount(tmpl) === effectiveUris.length) ??
          allTemplates.find((tmpl) => isDualEyeTemplate(tmpl))
        : undefined;
    setSelectedId(multi?.id ?? mainTemplates[0]?.id ?? allTemplates[0]!.id);
  }, [allTemplates, mainTemplates, selectedId, effectiveUris.length]);

  useEffect(() => {
    if (!selected || !isCollapsibleClassic(selected)) return;
    const eyes = getTemplateEyeCount(selected);
    setExpandedEyes((prev) => (prev[eyes] ? prev : { ...prev, [eyes]: true }));
  }, [selected]);

  useEffect(() => {
    setGridThumbsReady(false);
    if (!effectiveTextureUri) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const handle = InteractionManager.runAfterInteractions(() => {
      timeout = setTimeout(() => setGridThumbsReady(true), 120);
    });
    return () => {
      handle.cancel();
      if (timeout) clearTimeout(timeout);
    };
  }, [effectiveTextureUri, effectiveUris.join('|'), secondaryColorTint]);

  const eyeBadge = (count: number) => {
    if (count <= 1) return '';
    if (count === 2) return ` · ${t('shop.dualBadge')}`;
    return ` · ${t('shop.multiBadge', { count })}`;
  };

  const groupLabel = (eyes: number) => {
    if (eyes === 2) return t('shop.expandDuo');
    if (eyes === 3) return t('shop.expandTrio');
    if (eyes === 4) return t('shop.expandQuattro');
    return t('shop.expandFive');
  };

  const renderThumb = (tmpl: ArtTemplate) => {
    const active = tmpl.id === (selectedId ?? selected?.id);
    const eyes = getTemplateEyeCount(tmpl);
    const paintThumb = !active && gridThumbsReady;
    return (
      <Pressable
        key={tmpl.id}
        accessibilityRole="button"
        onPress={() => setSelectedId(tmpl.id)}
        style={({ pressed }) => [
          styles.thumbWrap,
          {
            width: thumbWidth,
            borderColor: active ? c.tint : c.border,
            backgroundColor: c.surfaceAlt,
            opacity: pressed ? 0.92 : 1,
          },
        ]}>
        {paintThumb && packed ? (
          <ArtTemplateComposite
            key={`${tmpl.id}:${effectiveUris.join('|')}:${secondaryColorTint ? '1' : '0'}`}
            {...packed}
            template={tmpl}
            width={thumbWidth - 2}
            secondaryColorTint={secondaryColorTint}
            quality="thumb"
          />
        ) : (
          <View
            style={{
              width: thumbWidth - 2,
              height: (thumbWidth - 2) / tmpl.aspectRatio,
              backgroundColor: '#1a1a1f',
              borderRadius: 10,
            }}
          />
        )}
        <Text style={[styles.thumbTitle, { color: c.text }]} numberOfLines={1}>
          {tmpl.title}
          {eyeBadge(eyes)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <LinearGradient
        colors={c.pageGradient}
        start={{ x: 0.15, y: 0.05 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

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
            <Text style={[styles.chipText, { color: c.text }]}>{t('shop.back')}</Text>
          </Pressable>
          <Text style={[styles.hTitle, { color: c.pageText }]} numberOfLines={1}>
            {t('shop.title')}
          </Text>
          <View style={{ width: ACCOUNT_HEADER_CLEARANCE }} />
        </View>

        {!effectiveTextureUri ? (
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.cardTitle, { color: c.text }]}>{t('shop.noTexture')}</Text>
            <Text style={[styles.cardBody, { color: c.muted }]}>{t('shop.noTextureBody')}</Text>
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}>
            <View style={[styles.pricingCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.pricingTitle, { color: c.text }]}>{t('shop.pricingTitle')}</Text>
              <Text style={[styles.pricingBody, { color: c.pageText }]}>{t('shop.digitalRulesClassic')}</Text>
              <Text style={[styles.pricingBody, { color: c.pageText }]}>{t('shop.digitalRulesOther')}</Text>
            </View>

            <Text style={[styles.sectionLabel, { color: c.pageText }]}>{t('shop.templates')}</Text>
            <View style={[styles.grid, { justifyContent: 'flex-start', gap: gridGap }]}>
              {mainTemplates.map((tmpl) => renderThumb(tmpl))}
            </View>

            {collapsibleGroups.map((group) => {
              const open = Boolean(expandedEyes[group.eyes]);
              return (
                <View key={`eyes-${group.eyes}`} style={styles.expandBlock}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() =>
                      setExpandedEyes((prev) => ({ ...prev, [group.eyes]: !prev[group.eyes] }))
                    }
                    style={({ pressed }) => [
                      styles.expandHeader,
                      {
                        borderColor: c.border,
                        backgroundColor: c.surface,
                        opacity: pressed ? 0.92 : 1,
                      },
                    ]}>
                    <Text style={[styles.expandHeaderText, { color: c.text }]}>
                      {groupLabel(group.eyes)}
                    </Text>
                    <Text style={[styles.expandChevron, { color: c.muted }]}>{open ? '▴' : '▾'}</Text>
                  </Pressable>
                  {open ? (
                    <View style={[styles.grid, { justifyContent: 'flex-start', gap: gridGap }]}>
                      {group.templates.map((tmpl) => renderThumb(tmpl))}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {selected && effectiveTextureUri && packed ? (
              <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  {t('shop.preview', { title: selected.title })}
                </Text>
                {showSecondaryToggle ? (
                  <View style={styles.secondaryRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.secondaryLabel, { color: c.text }]}>{t('shop.secondaryColor')}</Text>
                      <Text style={[styles.secondaryHint, { color: c.muted }]}>{t('shop.secondaryColorHint')}</Text>
                    </View>
                    <View style={styles.secondaryToggle}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: secondaryColorTint }}
                        onPress={() => setSecondaryColorTint(true)}
                        style={({ pressed }) => [
                          styles.secondaryChip,
                          {
                            borderColor: secondaryColorTint ? c.tint : c.border,
                            backgroundColor: secondaryColorTint ? 'rgba(124,92,255,0.16)' : c.surfaceAlt,
                            opacity: pressed ? 0.9 : 1,
                          },
                        ]}>
                        <Text style={[styles.secondaryChipText, { color: c.text }]}>{t('shop.secondaryColorOn')}</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: !secondaryColorTint }}
                        onPress={() => setSecondaryColorTint(false)}
                        style={({ pressed }) => [
                          styles.secondaryChip,
                          {
                            borderColor: !secondaryColorTint ? c.tint : c.border,
                            backgroundColor: !secondaryColorTint ? 'rgba(124,92,255,0.16)' : c.surfaceAlt,
                            opacity: pressed ? 0.9 : 1,
                          },
                        ]}>
                        <Text style={[styles.secondaryChipText, { color: c.text }]}>{t('shop.secondaryColorOff')}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {effectiveUris.length >= 2 ? (
                  <View style={styles.orderInline}>
                    <Text style={[styles.orderInlineTitle, { color: c.text }]}>{t('shop.eyeOrderTitle')}</Text>
                    <Text style={[styles.cardBody, { color: c.muted }]}>{t('shop.eyeOrderHint')}</Text>
                    {uniqueTextureCount(effectiveUris) < effectiveUris.length ? (
                      <Text style={[styles.cardBody, { color: '#b45309' }]}>{t('shop.eyeOrderDupes')}</Text>
                    ) : null}
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.orderRow}>
                      {effectiveUris.map((uri, index) => (
                        <View
                          key={`eye-order:${index}:${uri.slice(-32)}`}
                          style={[styles.orderItem, { borderColor: c.border, backgroundColor: c.surfaceAlt }]}>
                          <Image source={{ uri }} style={styles.orderThumb} resizeMode="cover" />
                          <Text style={[styles.orderIndex, { color: c.text }]}>{index + 1}</Text>
                          <View style={styles.orderBtns}>
                            <Pressable
                              accessibilityRole="button"
                              disabled={index === 0}
                              onPress={() => onReorderEye(index, -1)}
                              style={({ pressed }) => [
                                styles.orderBtn,
                                {
                                  borderColor: c.border,
                                  opacity: index === 0 ? 0.35 : pressed ? 0.85 : 1,
                                },
                              ]}>
                              <Text style={[styles.orderBtnTxt, { color: c.text }]}>←</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              disabled={index >= effectiveUris.length - 1}
                              onPress={() => onReorderEye(index, 1)}
                              style={({ pressed }) => [
                                styles.orderBtn,
                                {
                                  borderColor: c.border,
                                  opacity: index >= effectiveUris.length - 1 ? 0.35 : pressed ? 0.85 : 1,
                                },
                              ]}>
                              <Text style={[styles.orderBtnTxt, { color: c.text }]}>→</Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                <View style={{ alignItems: 'center', marginTop: 8 }}>
                  <ArtTemplateComposite
                    key={`preview:${selected.id}:${effectiveUris.join('|')}:${secondaryColorTint ? '1' : '0'}`}
                    {...packed}
                    template={selected}
                    width={cardWidth}
                    secondaryColorTint={secondaryColorTint}
                    quality="preview"
                  />
                </View>
                {showLargeCanvasHint ? (
                  <Text style={[styles.cardBody, { color: c.muted, marginTop: 10 }]}>
                    {t('shop.largeCanvasHint')}
                  </Text>
                ) : null}
                {selectedIsMulti && !hasAllEyes ? (
                  <View style={{ gap: 8, marginTop: 10 }}>
                    <Text style={[styles.cardBody, { color: c.muted }]}>
                      {neededEyes === 2
                        ? t('shop.dualNeedSecond')
                        : t('shop.multiNeedMore', { count: neededEyes, have: effectiveUris.length })}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/library',
                          params: {
                            pickCount: String(neededEyes),
                            ...textureUrisAsRouteParams(effectiveUris),
                          },
                        })
                      }
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        { borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.9 : 1 },
                      ]}>
                      <Text style={[styles.secondaryText, { color: c.text }]}>
                        {neededEyes === 2
                          ? t('shop.dualPickSecond')
                          : t('shop.multiPickMore', { count: neededEyes })}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                {__DEV__ ? (
                  <Text style={[styles.meta, { color: c.muted }]}>
                    {isDualEyeTemplate(selected)
                      ? t('shop.holeMetaDual', {
                          count: getArtTemplateHoles(selected).length,
                          mode: selected.irisResizeMode ?? 'contain',
                          scale: selected.irisScale ?? 1,
                        })
                      : t('shop.holeMeta', {
                          x: selected.irisHole.x.toFixed(2),
                          y: selected.irisHole.y.toFixed(2),
                          w: selected.irisHole.w.toFixed(2),
                          h: selected.irisHole.h.toFixed(2),
                          mode: selected.irisResizeMode ?? 'contain',
                          scale: selected.irisScale ?? 1,
                        })}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {canFreeDownload ? (
              <Pressable
                accessibilityRole="button"
                disabled={downloadBusy}
                onPress={() => void onFreeDownload()}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    borderColor: c.border,
                    backgroundColor: c.surface,
                    opacity: downloadBusy ? 0.55 : pressed ? 0.9 : 1,
                  },
                ]}>
                {downloadBusy ? (
                  <ActivityIndicator color={c.tint} />
                ) : (
                  <Text style={[styles.secondaryText, { color: c.text }]}>{t('shop.downloadFree')}</Text>
                )}
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={!canOrder}
              onPress={() => {
                if (!packed || !selected) return;
                const templateId = selected.id;
                rememberCheckoutTextures(effectiveUris);
                rememberCheckoutTemplate(templateId);
                rememberCheckoutSecondaryColor(secondaryColorTint);
                const products = getCatalogProducts();
                const prefer40 = recommendsLargeCanvas(selected);
                const defaultProduct =
                  (prefer40
                    ? products.find((p) => /40/.test(p.title) && Boolean(p.sku))
                    : undefined) ??
                  products.find((p) => Boolean(p.sku)) ??
                  products[0];
                scheduleCheckoutArtworkPrefetch({
                  ...packed,
                  templateId,
                  printAspectRatio: defaultProduct?.printAspectRatio ?? 1,
                  secondaryColorTint,
                  outputWidth: CHECKOUT_PRINT_OUTPUT_WIDTH,
                });
                router.push({
                  pathname: '/checkout',
                  params: {
                    ...textureUrisAsRouteParams(effectiveUris),
                    templateId,
                    secondaryColorTint: secondaryColorTint ? '1' : '0',
                    ...(prefer40 ? { preferSizeCm: '40' } : {}),
                  },
                });
              }}
              style={({ pressed }) => [
                styles.primaryCta,
                {
                  backgroundColor: c.tint,
                  opacity: !canOrder ? 0.45 : pressed ? 0.9 : 1,
                },
              ]}>
              <Text style={styles.primaryCtaText}>{t('shop.orderCanvas')}</Text>
              <Text style={styles.primaryCtaSub}>
                {!selected
                  ? t('shop.orderSubPick')
                  : selectedIsMulti && !hasAllEyes
                    ? neededEyes === 2
                      ? t('shop.orderSubNeedSecond')
                      : t('shop.orderSubNeedMore', { count: neededEyes })
                    : t('shop.orderSub', { title: selected.title })}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/results',
                  params: {
                    uri: effectiveTextureUri,
                    sourceUri: analysisUri,
                    ...(irisFingerprint ? { irisFingerprint } : {}),
                  },
                })
              }
              style={({ pressed }) => [
                styles.secondaryBtn,
                { borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.9 : 1 },
              ]}>
              <Text style={[styles.secondaryText, { color: c.text }]}>{t('shop.colorAnalyzer')}</Text>
            </Pressable>
          </ScrollView>
        )}
        <AppBottomBar
          active="shop"
          shopTextureUri={effectiveTextureUri}
          shopTextureUris={effectiveUris}
          shopIrisFingerprint={irisFingerprint}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 18, paddingTop: 8, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: HEADER_BACK_CHIP_MIN_WIDTH,
    alignItems: 'center',
  },
  chipText: { fontSize: 13.5, fontWeight: '650' },
  hTitle: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  scroll: { paddingBottom: BOTTOM_BAR_CLEARANCE, gap: 14 },
  pricingCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 8,
  },
  pricingTitle: { fontSize: 17, fontWeight: '850' },
  pricingBody: { fontSize: 15.5, lineHeight: 22, fontWeight: '600' },
  orderInline: { gap: 8, marginTop: 4 },
  orderInlineTitle: { fontSize: 14, fontWeight: '850' },
  orderRow: { gap: 10, paddingVertical: 4 },
  orderItem: {
    width: 86,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 6,
    gap: 6,
    alignItems: 'center',
  },
  orderThumb: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#111' },
  orderIndex: { fontSize: 13, fontWeight: '850' },
  orderBtns: { flexDirection: 'row', gap: 4 },
  orderBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  orderBtnTxt: { fontSize: 13, fontWeight: '800' },
  primaryCta: {
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 4,
  },
  primaryCtaText: { color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center' },
  primaryCtaSub: { color: 'rgba(255,255,255,0.88)', fontSize: 12.5, textAlign: 'center' },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '850' },
  cardBody: { fontSize: 13.5, lineHeight: 19 },
  sectionLabel: { fontSize: 15, fontWeight: '850', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  expandBlock: { gap: 8 },
  expandHeader: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandHeaderText: { fontSize: 14.5, fontWeight: '800' },
  expandChevron: { fontSize: 16, fontWeight: '700' },
  thumbWrap: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingBottom: 4,
    gap: 4,
  },
  thumbTitle: { fontSize: 10.5, fontWeight: '750', paddingHorizontal: 4, textAlign: 'center' },
  secondaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  secondaryLabel: { fontSize: 13.5, fontWeight: '800' },
  secondaryHint: { fontSize: 11.5, lineHeight: 16 },
  secondaryToggle: { flexDirection: 'row', gap: 6 },
  secondaryChip: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  secondaryChipText: { fontSize: 12.5, fontWeight: '750' },
  meta: { fontSize: 11, marginTop: 8 },
  secondaryBtn: {
    marginTop: 8,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondaryText: { fontSize: 15, fontWeight: '750' },
});
