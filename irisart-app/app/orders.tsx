import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppColors } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ACCOUNT_HEADER_CLEARANCE } from '@/constants/Layout';
import { useT } from '@/lib/i18n';
import { requestListMyOrders, type AppOrder } from '@/lib/orders';
import { shareRemoteImage } from '@/lib/shareArtwork';

function formatMoney(cents: number | null, currency: string): string {
  if (cents == null || !Number.isFinite(cents)) return '—';
  try {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: (currency || 'eur').toUpperCase(),
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function OrdersScreen() {
  const c = useAppColors();
  const t = useT();
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<AppOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await requestListMyOrders();
    if (!res.ok) {
      setError(res.error === 'AUTH_REQUIRED' ? t('orders.needLogin') : res.error);
      setOrders([]);
    } else {
      setOrders(res.orders);
    }
    setLoading(false);
  }, [user, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const statusLabel = (status: string) => {
    if (status === 'ordered') return t('orders.statusOrdered');
    if (status === 'shipped') return t('orders.statusShipped');
    if (status === 'cancelled') return t('orders.statusCancelled');
    if (status === 'failed') return t('orders.statusFailed');
    return t('orders.statusPaid');
  };

  const deliveryLine = (order: AppOrder) => {
    if (order.status === 'cancelled') return t('orders.cancelledHint');
    if (order.status === 'shipped' || order.deliveryHint === 'shipped') return t('orders.shippedHint');
    if (order.status === 'paid' || order.status === 'ordered') return t('orders.etaEu');
    return null;
  };

  const onSaveDigital = async (order: AppOrder) => {
    if (!order.printFileUrl || savingId) return;
    setSavingId(order.id);
    try {
      await shareRemoteImage(order.printFileUrl, order.productLabel || 'IrisArt');
    } catch (e) {
      Alert.alert(t('orders.downloadFailed'), e instanceof Error ? e.message : String(e));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <LinearGradient
        colors={[...c.pageGradient]}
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
              { borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.85 : 1 },
            ]}>
            <Text style={[styles.chipText, { color: c.text }]}>{t('common.back')}</Text>
          </Pressable>
          <Text style={[styles.hTitle, { color: c.pageText }]}>{t('orders.title')}</Text>
          <View style={{ width: ACCOUNT_HEADER_CLEARANCE }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {authLoading || loading ? (
            <ActivityIndicator color={c.tint} style={{ marginTop: 24 }} />
          ) : !user ? (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.cardTitle, { color: c.text }]}>{t('orders.needLoginTitle')}</Text>
              <Text style={[styles.body, { color: c.muted }]}>{t('orders.needLogin')}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/account')}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
                ]}>
                <Text style={styles.primaryText}>{t('common.login')}</Text>
              </Pressable>
            </View>
          ) : error ? (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.body, { color: c.muted }]}>{error}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void load()}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.9 : 1 },
                ]}>
                <Text style={[styles.secondaryText, { color: c.text }]}>{t('orders.retry')}</Text>
              </Pressable>
            </View>
          ) : orders.length === 0 ? (
            <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.cardTitle, { color: c.text }]}>{t('orders.emptyTitle')}</Text>
              <Text style={[styles.body, { color: c.muted }]}>{t('orders.emptyBody')}</Text>
              <Text style={[styles.hint, { color: c.muted }]}>{t('orders.emailHint')}</Text>
            </View>
          ) : (
            orders.map((order) => (
              <View
                key={order.id}
                style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
                {order.printFileUrl ? (
                  <Image
                    source={{ uri: order.printFileUrl }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                ) : null}
                <Text style={[styles.cardTitle, { color: c.text }]}>
                  {order.productLabel || order.productSku || t('orders.untitled')}
                </Text>
                <Text style={[styles.meta, { color: c.muted }]}>{formatDate(order.createdAt)}</Text>
                <Text
                  style={[
                    styles.meta,
                    {
                      color: order.status === 'cancelled' ? '#B00020' : c.muted,
                      fontWeight: order.status === 'cancelled' ? '700' : '400',
                    },
                  ]}>
                  {statusLabel(order.status)} · {formatMoney(order.amountCents, order.currency)}
                </Text>
                {deliveryLine(order) ? (
                  <Text style={[styles.hint, { color: c.muted }]}>{deliveryLine(order)}</Text>
                ) : null}
                {order.hasDigital && order.printFileUrl ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={savingId === order.id}
                    onPress={() => void onSaveDigital(order)}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      {
                        backgroundColor: c.tint,
                        opacity: savingId === order.id ? 0.55 : pressed ? 0.9 : 1,
                      },
                    ]}>
                    {savingId === order.id ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.primaryText}>{t('orders.saveDigital')}</Text>
                    )}
                  </Pressable>
                ) : (
                  <Text style={[styles.hint, { color: c.muted }]}>{t('orders.digitalPending')}</Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { fontSize: 14, fontWeight: '650' },
  hTitle: { fontSize: 18, fontWeight: '750' },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 12 },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  meta: { fontSize: 13, lineHeight: 18 },
  hint: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  thumb: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    marginBottom: 4,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  primaryBtn: {
    marginTop: 8,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: {
    marginTop: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: { fontWeight: '650', fontSize: 15 },
});
