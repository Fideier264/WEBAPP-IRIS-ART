import { router, usePathname } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppColors } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

/** Floating top-right Orders + Account / Login controls on every screen. */
export function AppAccountButton() {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const t = useT();

  const onAccount = pathname === '/account';
  const onOrders = pathname === '/orders';

  const accountLabel = loading ? t('common.loading') : user ? t('common.account') : t('common.login');

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { top: Math.max(10, insets.top + 6), right: 18 }]}>
      {!onOrders ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('orders.title')}
          hitSlop={8}
          onPress={() => router.push('/orders')}
          style={({ pressed }) => [
            styles.chip,
            { borderColor: c.border, backgroundColor: c.surface },
            pressed && { opacity: 0.85 },
          ]}>
          <Text style={[styles.txt, { color: c.text }]}>{t('orders.title')}</Text>
        </Pressable>
      ) : null}
      {!onAccount ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accountLabel}
          hitSlop={8}
          onPress={() => router.push('/account')}
          style={({ pressed }) => [
            styles.chip,
            { borderColor: c.border, backgroundColor: c.surface },
            pressed && { opacity: 0.85 },
          ]}>
          <Text style={[styles.txt, { color: c.text }]}>{accountLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  txt: { fontSize: 13.5, fontWeight: '750' },
});
