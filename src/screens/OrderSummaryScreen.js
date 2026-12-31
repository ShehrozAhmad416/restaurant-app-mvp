import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StackActions } from '@react-navigation/native';

import { useTheme } from '../context/ThemeContext';
import { useCart } from '../context/CartContext';
import { CART_ACTIONS } from '../reducers/cartReducer';
import { SALES_TAX_RATE, SERVICE_CHARGE_RATE } from '../constants/pricing';
import useApi from '../hooks/useApi';
import { orderApi, tableApi } from '../api/services';
import Card from '../components/Card';
import Chip from '../components/Chip';
import SegmentedControl from '../components/SegmentedControl';
import PrimaryButton from '../components/PrimaryButton';
import EmptyState from '../components/EmptyState';
import { calculateTotals } from '../utils/pricing';
import { formatPrice } from '../utils/format';
import { showMessage } from '../utils/confirm';

const ORDER_TYPES = { DINE_IN: 'Dine-in', TAKEAWAY: 'Takeaway' };
const PICKUP_OPTIONS = ['In 20 min', 'In 40 min', 'In 1 hour', 'In 90 min'];

// A1 Q8/Q10 → A2 Q7: the order is now sent to POST /api/orders.
export default function OrderSummaryScreen({ navigation }) {
  const { colors } = useTheme();
  const { state: cart, dispatch: cartDispatch } = useCart();

  const [orderType, setOrderType] = useState(ORDER_TYPES.DINE_IN);
  const [tableNumber, setTableNumber] = useState(null);
  const [pickupTime, setPickupTime] = useState(null);
  const [placing, setPlacing] = useState(false);

  // Tables come from the server (GET /api/tables).
  const tables = useApi(() => tableApi.list(), []);

  // Shown to the customer before ordering. The server recalculates the real total
  // from database prices, so this is only a preview.
  const totals = useMemo(
    () => calculateTotals(cart.items, cart.discountPercent),
    [cart.items, cart.discountPercent],
  );

  if (cart.items.length === 0) {
    return (
      <View style={[styles.emptyWrap, { backgroundColor: colors.background }]}>
        <EmptyState icon="receipt-outline" title="Nothing to summarise" message="Your cart is empty." />
      </View>
    );
  }

  const placeOrder = async () => {
    // Quick checks in the app first (instant feedback). The server checks everything again.
    if (orderType === ORDER_TYPES.DINE_IN && !tableNumber) {
      showMessage('Choose a table', 'Pick the table you are sitting at, or switch to Takeaway.');
      return;
    }
    if (orderType === ORDER_TYPES.TAKEAWAY && !pickupTime) {
      showMessage('Choose a pickup time', 'Tell the kitchen when you will collect your order.');
      return;
    }
    setPlacing(true);
    try {
      const order = await orderApi.place({
        items: cart.items,
        type: orderType,
        tableNumber: orderType === ORDER_TYPES.DINE_IN ? tableNumber : undefined,
        pickupTime: orderType === ORDER_TYPES.TAKEAWAY ? pickupTime : undefined,
        promoCode: cart.promoCode,
      });
      cartDispatch({ type: CART_ACTIONS.CLEAR_CART });
      navigation.getParent()?.navigate('OrdersTab', {
        screen: 'OrderTracking',
        params: { orderId: order.id },
        initial: false,
      });
      navigation.dispatch(StackActions.popToTop());
    } catch (error) {
      // e.g. 400 "Seekh Kebab is not available right now. Remove it from your cart."
      showMessage('Order not placed', error.message);
      setPlacing(false);
    }
  };

  const row = (label, value, color = colors.text) => (
    <View style={styles.row} key={label}>
      <Text style={[styles.rowText, { color }]}>{label}</Text>
      <Text style={[styles.rowText, { color }]}>{value}</Text>
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Card>
        {cart.items.map((line) => (
          <View key={line.id} style={styles.row}>
            <View style={styles.flex}>
              <Text style={[styles.rowText, { color: colors.text }]}>
                {line.quantity} × {line.name}
              </Text>
              {line.note ? <Text style={[styles.note, { color: colors.muted }]}>“{line.note}”</Text> : null}
            </View>
            <Text style={[styles.rowText, { color: colors.text }]}>{formatPrice(line.price * line.quantity)}</Text>
          </View>
        ))}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {row('Subtotal', formatPrice(totals.subtotal))}
        {row(`Service charge (${SERVICE_CHARGE_RATE * 100}%)`, formatPrice(totals.serviceCharge))}
        {row(`Sales tax (${SALES_TAX_RATE * 100}%)`, formatPrice(totals.salesTax))}
        {cart.discountPercent > 0 &&
          row(`Promo ${cart.promoCode} (−${cart.discountPercent}%)`, `−${formatPrice(totals.discount)}`, colors.success)}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.row}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Grand total</Text>
          <Text style={[styles.total, { color: colors.primary }]}>{formatPrice(totals.grandTotal)}</Text>
        </View>
        <Text style={[styles.disclaimer, { color: colors.muted }]}>
          The restaurant confirms the final total using today’s menu prices.
        </Text>
      </Card>

      <Text style={[styles.section, { color: colors.muted }]}>HOW WOULD YOU LIKE IT?</Text>
      <SegmentedControl
        options={[
          { value: ORDER_TYPES.DINE_IN, label: 'Dine-in' },
          { value: ORDER_TYPES.TAKEAWAY, label: 'Takeaway' },
        ]}
        value={orderType}
        onChange={setOrderType}
      />

      {orderType === ORDER_TYPES.DINE_IN ? (
        tables.loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : tables.error ? (
          <View style={styles.inlineError}>
            <Text style={[styles.rowText, { color: colors.danger }]}>{tables.error}</Text>
            <PrimaryButton title="Retry" variant="secondary" onPress={() => tables.refetch()} />
          </View>
        ) : (
          <View style={styles.grid}>
            {(tables.data || []).map((table) => (
              <Chip
                key={table.id}
                label={`${table.tableNumber} · ${table.seats} seats`}
                selected={tableNumber === table.tableNumber}
                onPress={() => setTableNumber(table.tableNumber)}
                style={styles.gridChip}
              />
            ))}
          </View>
        )
      ) : (
        <View style={styles.grid}>
          {PICKUP_OPTIONS.map((option) => (
            <Chip key={option} label={option} selected={pickupTime === option} onPress={() => setPickupTime(option)} style={styles.gridChip} />
          ))}
        </View>
      )}

      <PrimaryButton title={`Place order · ${formatPrice(totals.grandTotal)}`} onPress={placeOrder} loading={placing} />
      <Text style={[styles.disclaimer, { color: colors.muted }]}>You can pay online (sandbox) from the order screen, or pay at the counter.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyWrap: { flex: 1, padding: 16, justifyContent: 'center' },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  rowText: { fontSize: 14 },
  note: { fontSize: 12, fontStyle: 'italic', marginTop: 2 },
  divider: { height: 1, marginVertical: 2 },
  totalLabel: { fontSize: 16, fontWeight: '700' },
  total: { fontSize: 22, fontWeight: '800' },
  section: { fontSize: 13, fontWeight: '700', letterSpacing: 1, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridChip: { flexGrow: 1, flexBasis: '30%' },
  inlineError: { gap: 8 },
  disclaimer: { fontSize: 12, textAlign: 'center' },
});
