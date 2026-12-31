import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { ORDER_POLL_INTERVAL_MS, ORDER_STATUS, isTerminalStatus } from '../constants/orderStatus';
import { orderApi, paymentApi } from '../api/services';
import { ROLES } from '../data/tables';
import Card from '../components/Card';
import StepProgress from '../components/StepProgress';
import StatusPill from '../components/StatusPill';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import { formatElapsed, formatPrice } from '../utils/format';
import { formatTime } from '../utils/date';

const GATEWAY_NAMES = { jazzcash: 'JazzCash', safepay: 'Safepay', braintree: 'Braintree' };

const STATUS_HINTS = {
  [ORDER_STATUS.PENDING]: 'The kitchen has received your order.',
  [ORDER_STATUS.PREPARING]: 'Your food is being cooked.',
  [ORDER_STATUS.READY]: 'Ready! Collect it at the counter or wait at your table.',
  [ORDER_STATUS.SERVED]: 'Enjoy your meal.',
  [ORDER_STATUS.CANCELLED]: 'This order was cancelled by the restaurant.',
};

// A2 Q7: the fake A1 timer is gone. The status now comes from the server:
// every 10 seconds the screen calls GET /api/orders/my, so the customer sees
// the change as soon as the manager updates it on another phone.
export default function OrderTrackingScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const orderId = route.params?.orderId;
  const isManager = user?.role === ROLES.MANAGER;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now());

  const loadOrder = useCallback(async () => {
    try {
      const list = isManager ? await orderApi.all() : await orderApi.my();
      const found = list.find((o) => o.id === orderId) || null;
      setOrder(found);
      setError(found ? null : 'Order not found');
      setLastUpdated(Date.now());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [orderId, isManager]);

  // Poll the server every 10 s while the order is still in progress.
  const finished = order ? isTerminalStatus(order.status) : false;
  useEffect(() => {
    loadOrder();
    if (finished) return undefined;
    const intervalId = setInterval(loadOrder, ORDER_POLL_INTERVAL_MS);
    return () => clearInterval(intervalId); // cleanup: stop polling when leaving the screen
  }, [loadOrder, finished]);

  // Local 1-second clock for the "time since order" counter (display only).
  useEffect(() => {
    if (finished) return undefined;
    const intervalId = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(intervalId);
  }, [finished]);

  // Quiz 4: which payment gateway the server has switched on (braintree, safepay or jazzcash).
  const [gateway, setGateway] = useState(null);
  const [startingPay, setStartingPay] = useState(false);
  const [payError, setPayError] = useState(null);
  useEffect(() => {
    if (isManager) return;
    paymentApi
      .status()
      .then((s) => setGateway(s.gateway))
      .catch(() => setGateway('jazzcash'));
  }, [isManager]);

  // Coming back from the Safepay / Braintree browser page → reload the order at once.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadOrder();
    });
    return () => sub.remove();
  }, [loadOrder]);

  const startPayment = async () => {
    setPayError(null);
    if (gateway !== 'safepay' && gateway !== 'braintree') {
      navigation.navigate('Payment', { orderId: order.id, total: order.total });
      return;
    }
    setStartingPay(true);
    try {
      const start = gateway === 'braintree' ? paymentApi.startBraintree : paymentApi.startSafepay;
      const { checkoutUrl } = await start(order.id);
      await Linking.openURL(checkoutUrl);
    } catch (err) {
      setPayError(err.message);
    } finally {
      setStartingPay(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrder();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[styles.emptyWrap, { backgroundColor: colors.background }]}>
        <EmptyState icon="cloud-offline-outline" title="Can’t show this order" message={error || 'Order not found'}>
          <PrimaryButton title="Retry" onPress={onRefresh} style={styles.stretch} />
        </EmptyState>
      </View>
    );
  }

  const where = order.type === 'Dine-in' ? `Dine-in · Table ${order.tableId}` : `Takeaway · Pickup ${(order.pickupTime || '').toLowerCase()}`;
  const statusColor =
    order.status === ORDER_STATUS.CANCELLED ? colors.danger : order.status === ORDER_STATUS.SERVED ? colors.success : colors.primary;
  const elapsedEnd = finished ? order.updatedAt : now;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <Card style={styles.hero}>
        <View style={styles.row}>
          <Text style={[styles.orderId, { color: colors.muted }]}>#{order.id.slice(-6).toUpperCase()}</Text>
          <StatusPill status={order.status} />
        </View>
        <Text style={[styles.muted, { color: colors.muted }]}>{where}</Text>
        <Text style={[styles.status, { color: statusColor }]}>{order.status}</Text>
        <Text style={[styles.muted, { color: colors.muted }]}>{STATUS_HINTS[order.status]}</Text>
        <StepProgress status={order.status} />
        <View style={[styles.timer, { backgroundColor: colors.successSoft }]}>
          <Text style={[styles.timerLabel, { color: colors.success }]}>Time since order</Text>
          <Text style={[styles.timerValue, { color: colors.success }]}>
            {formatElapsed(Math.floor((elapsedEnd - order.createdAt) / 1000))}
          </Text>
        </View>
        {error ? <Text style={[styles.small, { color: colors.danger }]}>Couldn’t refresh: {error}</Text> : null}
      </Card>

      <Card>
        {order.items.map((line) => (
          <View key={line.id} style={styles.row}>
            <Text style={[styles.line, { color: colors.text }]}>
              {line.quantity} × {line.name}
            </Text>
            <Text style={[styles.line, { color: colors.text }]}>{formatPrice(line.price * line.quantity)}</Text>
          </View>
        ))}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.row}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
          <Text style={[styles.totalLabel, { color: colors.text }]}>{formatPrice(order.total)}</Text>
        </View>
        <Text style={[styles.small, { color: colors.muted }]}>Placed at {formatTime(order.createdAt)}</Text>
      </Card>

      <Card style={styles.payCard}>
        <View style={styles.row}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Payment</Text>
          <Text
            style={[
              styles.payBadge,
              order.paymentStatus === 'Paid'
                ? { backgroundColor: colors.successSoft, color: colors.success }
                : order.paymentStatus === 'Failed'
                  ? { backgroundColor: colors.dangerSoft, color: colors.danger }
                  : { backgroundColor: colors.border, color: colors.muted },
            ]}
          >
            {order.paymentStatus}
          </Text>
        </View>
        {order.paymentStatus === 'Paid' ? (
          <Text style={[styles.small, { color: colors.muted }]}>
            Paid by {order.paymentMethod} · Ref {order.payment?.txnRefNo || order.payment?.tracker}
          </Text>
        ) : null}
        {order.paymentStatus === 'Failed' ? (
          <Text style={[styles.small, { color: colors.danger }]}>Last attempt: {order.payment?.responseMessage}</Text>
        ) : null}
        {!isManager && order.paymentStatus !== 'Paid' && order.status !== ORDER_STATUS.CANCELLED ? (
          <PrimaryButton
            title={`Pay ${formatPrice(order.total)} with ${GATEWAY_NAMES[gateway] || 'JazzCash'}`}
            onPress={startPayment}
            loading={startingPay}
            disabled={!gateway}
          />
        ) : null}
        {payError ? <Text style={[styles.small, { color: colors.danger }]}>{payError}</Text> : null}
        {(gateway === 'safepay' || gateway === 'braintree') && order.paymentStatus !== 'Paid' && !isManager ? (
          <Text style={[styles.small, { color: colors.muted }]}>
            {GATEWAY_NAMES[gateway]} sandbox opens in your browser. After paying, come back here and the status updates.
          </Text>
        ) : null}
      </Card>

      <Text style={[styles.small, styles.center, { color: colors.muted }]}>
        {finished
          ? 'This order is finished.'
          : `Checks for updates every ${ORDER_POLL_INTERVAL_MS / 1000} s · last checked ${lastUpdated ? formatTime(lastUpdated) : '—'}`}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  emptyWrap: { flex: 1, padding: 16, justifyContent: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: 8 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: { gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  orderId: { fontSize: 13, fontWeight: '700', fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  muted: { fontSize: 14 },
  status: { fontSize: 32, fontWeight: '800' },
  timer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12 },
  timerLabel: { fontSize: 14, fontWeight: '600' },
  timerValue: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  line: { fontSize: 14 },
  divider: { height: 1 },
  totalLabel: { fontSize: 15, fontWeight: '700' },
  small: { fontSize: 12 },
  payCard: { gap: 10 },
  payBadge: { fontSize: 12, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
});
