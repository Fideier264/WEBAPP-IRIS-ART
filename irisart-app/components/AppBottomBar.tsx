import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppColors } from '@/lib/appTheme';
import { useT } from '@/lib/i18n';
import { getShopTextures, setShopTextures } from '@/lib/shopTextures';

export function AppBottomBar({
  active,
  shopTextureUri,
  shopTextureUris,
  shopIrisFingerprint,
}: {
  active: 'library' | 'scan' | 'shop';
  shopTextureUri?: string;
  /** All selected irises — preferred over shopTextureUri alone. */
  shopTextureUris?: string[];
  shopIrisFingerprint?: string;
}) {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const t = useT();

  const goShop = () => {
    const fromProp =
      shopTextureUris && shopTextureUris.length
        ? shopTextureUris
        : shopTextureUri
          ? [shopTextureUri]
          : [];
    const uris = fromProp.length ? setShopTextures(fromProp) : getShopTextures();
    router.replace({
      pathname: '/shop',
      // Avoid stuffing all file URIs into the route (iOS truncates) — store holds the full list.
      params: {
        ...(uris[0] ? { textureUri: uris[0] } : {}),
        ...(uris.length ? { eyeCount: String(uris.length) } : {}),
        ...(shopIrisFingerprint ? { irisFingerprint: shopIrisFingerprint } : {}),
      },
    });
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { paddingBottom: Math.max(8, insets.bottom) }]}>
      <View style={[styles.wrap, { borderColor: c.border, backgroundColor: c.surface }]}>
      <BarBtn
        label={t('nav.gallery')}
        active={active === 'library'}
        onPress={() => router.replace('/library')}
        tint={c.tint}
        text={c.text}
      />
      <BarBtn
        label={t('nav.scan')}
        active={active === 'scan'}
        onPress={() => router.replace('/')}
        tint={c.tint}
        text={c.text}
      />
      <BarBtn
        label={t('nav.shop')}
        active={active === 'shop'}
        onPress={goShop}
        tint={c.tint}
        text={c.text}
      />
      </View>
    </View>
  );
}

function BarBtn({
  label,
  active,
  onPress,
  tint,
  text,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  tint: string;
  text: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        active && { backgroundColor: 'rgba(124,92,255,0.14)' },
        pressed && { opacity: 0.85 },
      ]}>
      <Text style={[styles.txt, { color: active ? tint : text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 0,
    zIndex: 30,
  },
  wrap: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    padding: 6,
    flexDirection: 'row',
    gap: 6,
  },
  btn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  txt: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});

