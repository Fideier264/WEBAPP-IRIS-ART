import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppBottomBar } from '@/components/AppBottomBar';
import { useAppColors } from '@/lib/appTheme';
import { ACCOUNT_HEADER_CLEARANCE, BOTTOM_BAR_CLEARANCE } from '@/constants/Layout';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { getUserIrisLibrary, removeUserIris, type UserIrisItem } from '@/lib/userIrisLibrary';
import { seedIrisAnalysisCache } from '@/lib/analyzeIris';
import { setShopTextures, setShopTexturesAsync, textureIdentity } from '@/lib/shopTextures';
import { textureUrisAsRouteParams, unpackTextureUris } from '@/lib/textureUris';

function openAnalysis(item: UserIrisItem) {
  if (item.analysis) {
    seedIrisAnalysisCache(item.uri, item.analysis, item.id);
    if (item.fingerprint) seedIrisAnalysisCache(item.uri, item.analysis, item.fingerprint);
  }
  router.push({
    pathname: '/results',
    params: {
      uri: item.uri,
      irisId: item.id,
      ...(item.fingerprint ? { irisFingerprint: item.fingerprint } : {}),
    },
  });
}

export default function LibraryScreen() {
  const c = useAppColors();
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<UserIrisItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [multiMode, setMultiMode] = useState(false);
  const [targetCount, setTargetCount] = useState(2);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const { width } = useWindowDimensions();
  const cardW = Math.floor((width - 36 - 10) / 2);
  const t = useT();
  const params = useLocalSearchParams<{
    pickDual?: string;
    pickCount?: string;
    textureUri?: string;
    textureUri2?: string;
    textureUri3?: string;
    textureUri4?: string;
    textureUri5?: string;
  }>();
  const pickDualParam = params.pickDual === '1' || params.pickDual === 'true';
  const pickCountParam = Number.parseInt(
    typeof params.pickCount === 'string' ? params.pickCount : '',
    10
  );
  const existingUris = useMemo(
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
  const shopPickMode = pickDualParam || (Number.isFinite(pickCountParam) && pickCountParam >= 2);
  const neededTotal = shopPickMode
    ? Math.min(5, Math.max(2, Number.isFinite(pickCountParam) ? pickCountParam : 2))
    : targetCount;
  const remainingToPick = Math.max(0, neededTotal - existingUris.length);

  useEffect(() => {
    if (shopPickMode) {
      setMultiMode(true);
      setTargetCount(neededTotal);
      setPickedIds([]);
    }
  }, [shopPickMode, neededTotal]);

  const reload = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    setLoadingList(true);
    try {
      const list = await getUserIrisLibrary();
      setItems(list);
    } catch {
      setItems([]);
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const pickMax = shopPickMode && existingUris.length > 0 ? remainingToPick : neededTotal;

  const togglePick = (id: string) => {
    setPickedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= pickMax) {
        return [...prev.slice(1), id].slice(0, pickMax);
      }
      return [...prev, id];
    });
  };

  const continueMulti = () => {
    void (async () => {
      const dedupeByIdentity = (uris: string[]) => {
        const out: string[] = [];
        const seen = new Set<string>();
        for (const u of uris) {
          const id = textureIdentity(u);
          if (seen.has(id)) continue;
          seen.add(id);
          out.push(u);
        }
        return out;
      };

      if (shopPickMode && existingUris.length > 0) {
        if (pickedIds.length < remainingToPick) return;
        const extras = pickedIds
          .map((id) => items.find((x) => x.id === id)?.uri)
          .filter((u): u is string => Boolean(u));
        const all = dedupeByIdentity([...existingUris, ...extras]).slice(0, 5);
        if (all.length < neededTotal) return;
        await setShopTexturesAsync(all);
        router.push({
          pathname: '/shop',
          params: { textureUri: all[0]!, eyeCount: String(all.length) },
        });
        return;
      }
      if (pickedIds.length !== neededTotal) return;
      const uris = dedupeByIdentity(
        pickedIds.map((id) => items.find((x) => x.id === id)?.uri).filter((u): u is string => Boolean(u))
      );
      if (uris.length !== neededTotal) return;
      await setShopTexturesAsync(uris);
      router.push({
        pathname: '/shop',
        // Only pass count + first uri; full list lives in shopTextures store (avoids URL truncation).
        params: { textureUri: uris[0]!, eyeCount: String(uris.length) },
      });
    })();
  };

  const canContinue =
    shopPickMode && existingUris.length > 0
      ? pickedIds.length >= remainingToPick && remainingToPick > 0
      : pickedIds.length === neededTotal;

  const pickOrderLabel = (id: string) => {
    const idx = pickedIds.indexOf(id);
    return idx >= 0 ? String(existingUris.length + idx + 1) : null;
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
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: 4, paddingRight: 8 }}>
            <Text style={[styles.hTitle, { color: c.pageText }]}>{t('library.title')}</Text>
            <Text style={[styles.sub, { color: c.pageMuted }]}>
              {multiMode
                ? shopPickMode && existingUris.length > 0
                  ? t('library.multiHintMore', { need: remainingToPick, total: neededTotal })
                  : t('library.multiHint', { count: neededTotal })
                : user
                  ? t('library.subSignedIn')
                  : t('library.subSignedOut')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/orders')}
            style={({ pressed }) => [
              styles.ordersChip,
              { borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.85 : 1 },
            ]}>
            <Text style={[styles.ordersChipTxt, { color: c.text }]}>{t('orders.title')}</Text>
          </Pressable>
          <View style={{ width: ACCOUNT_HEADER_CLEARANCE }} />
        </View>

        {user && items.length >= 2 ? (
          <View style={styles.dualBar}>
            {!multiMode ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setMultiMode(true);
                  setTargetCount(2);
                  setPickedIds([]);
                }}
                style={({ pressed }) => [
                  styles.dualBtn,
                  { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
                ]}>
                <Text style={styles.dualBtnTxt}>{t('library.multiShop')}</Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMultiMode(false);
                    setPickedIds([]);
                  }}
                  style={({ pressed }) => [
                    styles.dualBtnOutline,
                    { borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.9 : 1 },
                  ]}>
                  <Text style={[styles.dualBtnOutlineTxt, { color: c.text }]}>{t('library.dualCancel')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canContinue}
                  onPress={continueMulti}
                  style={({ pressed }) => [
                    styles.dualBtn,
                    {
                      backgroundColor: c.tint,
                      opacity: !canContinue ? 0.45 : pressed ? 0.9 : 1,
                      flex: 1,
                    },
                  ]}>
                  <Text style={styles.dualBtnTxt}>
                    {t('library.multiContinue', { count: neededTotal })}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        ) : null}

        {multiMode && !shopPickMode ? (
          <View style={styles.countRow}>
            {[2, 3, 4, 5].map((n) => {
              const active = targetCount === n;
              const disabled = items.length < n;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={() => {
                    setTargetCount(n);
                    setPickedIds((prev) => prev.slice(0, n));
                  }}
                  style={({ pressed }) => [
                    styles.countChip,
                    {
                      borderColor: active ? c.tint : c.border,
                      backgroundColor: active ? 'rgba(124,92,255,0.16)' : c.surface,
                      opacity: disabled ? 0.4 : pressed ? 0.9 : 1,
                    },
                  ]}>
                  <Text style={[styles.countChipTxt, { color: c.text }]}>{n}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {!user && !authLoading ? (
          <View style={[styles.emptyCard, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={[styles.empty, { color: c.muted }]}>{t('library.loginRequired')}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/account')}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
              ]}>
              <Text style={styles.primaryText}>{t('library.loginCta')}</Text>
            </Pressable>
          </View>
        ) : null}

        {user ? (
          <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
            {loadingList ? <ActivityIndicator color={c.tint} style={{ marginTop: 20 }} /> : null}

            {items.map((x) => {
              const order = pickOrderLabel(x.id);
              const selected = order !== null;
              return (
                <View
                  key={x.id}
                  style={[
                    styles.card,
                    {
                      width: cardW,
                      borderColor: selected ? c.tint : c.border,
                      backgroundColor: c.surface,
                      borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                    },
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      if (multiMode) togglePick(x.id);
                      else openAnalysis(x);
                    }}>
                    <Image source={{ uri: x.uri }} style={styles.thumb} resizeMode="cover" />
                    {order ? (
                      <View style={[styles.badge, { backgroundColor: c.tint }]}>
                        <Text style={styles.badgeTxt}>{order}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                  {!multiMode ? (
                    <View style={styles.row}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => openAnalysis(x)}
                        style={({ pressed }) => [
                          styles.smallBtn,
                          { borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.9 : 1 },
                        ]}>
                        <Text style={[styles.smallBtnTxt, { color: c.text }]}>{t('library.analyze')}</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setShopTextures([x.uri]);
                          router.push({ pathname: '/shop', params: { textureUri: x.uri, eyeCount: '1' } });
                        }}
                        style={({ pressed }) => [
                          styles.smallBtn,
                          { borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.9 : 1 },
                        ]}>
                        <Text style={[styles.smallBtnTxt, { color: c.text }]}>{t('library.shop')}</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={async () => {
                          await removeUserIris(x.id);
                          await reload();
                        }}
                        style={({ pressed }) => [
                          styles.smallBtn,
                          { borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.9 : 1 },
                        ]}>
                        <Text style={[styles.smallBtnTxt, { color: c.muted }]}>{t('library.delete')}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })}

            {!loadingList && items.length === 0 ? (
              <View style={[styles.emptyCard, { borderColor: c.border, backgroundColor: c.surface }]}>
                <Text style={[styles.empty, { color: c.muted }]}>{t('library.empty')}</Text>
              </View>
            ) : null}
          </ScrollView>
        ) : null}

        <AppBottomBar active="library" />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 10, gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  hTitle: { fontSize: 22, fontWeight: '900' },
  sub: { fontSize: 13.5, lineHeight: 18.5, marginBottom: 6 },
  ordersChip: {
    marginTop: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  ordersChipTxt: { fontSize: 13.5, fontWeight: '750' },
  dualBar: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  dualBtn: { borderRadius: 12, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  dualBtnTxt: { color: '#fff', fontSize: 13.5, fontWeight: '850' },
  dualBtnOutline: {
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  dualBtnOutlineTxt: { fontSize: 13.5, fontWeight: '750' },
  countRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  countChip: {
    flex: 1,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    alignItems: 'center',
  },
  countChipTxt: { fontSize: 14, fontWeight: '850' },
  grid: { gap: 10, paddingBottom: BOTTOM_BAR_CLEARANCE, flexDirection: 'row', flexWrap: 'wrap' },
  card: { borderRadius: 18, overflow: 'hidden', padding: 10, gap: 10 },
  thumb: { width: '100%', height: 150, borderRadius: 12, backgroundColor: '#000' },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  row: { flexDirection: 'column', gap: 6 },
  smallBtn: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  smallBtnTxt: { fontSize: 12.5, fontWeight: '750' },
  emptyCard: { width: '100%', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 12 },
  empty: { fontSize: 13.5, lineHeight: 19 },
  primaryBtn: { borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 14.5, fontWeight: '850' },
});
