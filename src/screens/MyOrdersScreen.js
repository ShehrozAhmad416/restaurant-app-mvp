import { useCallback, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { useTheme } from '../context/ThemeContext';
import useApi from '../hooks/useApi';
import { orderApi } from '../api/services';
import StatusPill from '../components/StatusPill';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import { formatPrice } from '../utils/format';
import { formatTime } from '../utils/date';
import { radius } from '../theme/colors';

// A2: orders are loaded from GET /api/orders/my, so they show on any phone you log in on.
export default function MyOrdersScreen({ navigation }) {
  const { colors } = useTheme();
  const { data, loading, error, refetch } = useApi(() => orderApi.my(), []);
  const [refreshing, setRefreshing] = useState(false);

  // Reload quietly when coming back to this tab (e.g. after placing an order).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refetch({ silent: true });
    }, [refetch]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch({ silent: true });
    setRefreshing(false);
  };

  if (error && !data) {
    return (
      <View style={[styles.emptyWrap, { backgroundColor: colors.background }]}>
        <EmptyState icon="cloud-offline-outline" title="Couldn’t load your orders" message={error}>
          <PrimaryButton title="Retry" onPress={() => refetch()} style={styles.stretch} />
        </EmptyState>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={data || []}
      keyExtractor={(o) => o.id}
      refreshing={refreshing || (loading && !data)}
      onRefresh={onRefresh}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListEmptyComponent={
        loading ? null : (
          <EmptyState icon="receipt-outline" title="No orders yet" message="Orders you place will appear here with their live status." />
        )
      }
      renderItem={({ item: order }) => (
        <Pressable
          onPress={() => navigation.navigate('OrderTracking', { orderId: order.id })}
          accessibilityRole="button"
          accessibilityLabel={`Order ${order.id.slice(-6)}, ${order.status}. Open tracking`}
          style={({ pressed }) => [
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <View style={styles.row}>
            <Text style={[styles.id, { color: colors.text }]}>#{order.id.slice(-6).toUpperCase()}</Text>
            <StatusPill status={order.status} />
          </View>
          <Text style={[styles.summary, { color: colors.muted }]} numberOfLines={2}>
            {order.items.map((l) => `${l.quantity}× ${l.name}`).join(', ')}
          </Text>
          <View style={styles.row}>
            <Text style={[styles.meta, { color: colors.muted }]}>
              {order.type} · {formatTime(order.createdAt)}
            </Text>
            <Text style={[styles.total, { color: colors.text }]}>{formatPrice(order.total)}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  emptyWrap: { flex: 1, padding: 16, justifyContent: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: 8 },
  list: { padding: 16, paddingBottom: 32 },
  separator: { height: 12 },
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { fontSize: 14, fontWeight: '800', fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  summary: { fontSize: 14 },
  meta: { fontSize: 13 },
  total: { fontSize: 15, fontWeight: '700' },
});
