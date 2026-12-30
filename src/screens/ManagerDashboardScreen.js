import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { useTheme } from '../context/ThemeContext';
import { ALLOWED_TRANSITIONS, ORDER_POLL_INTERVAL_MS, ORDER_STATUS, RESERVATION_STATUS } from '../constants/orderStatus';
import { categories } from '../data/categories';
import useApi from '../hooks/useApi';
import useForm from '../hooks/useForm';
import { menuApi, orderApi, reservationApi } from '../api/services';
import Card from '../components/Card';
import Chip from '../components/Chip';
import EmptyState from '../components/EmptyState';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import SegmentedControl from '../components/SegmentedControl';
import StatusPill from '../components/StatusPill';
import { formatPrice } from '../utils/format';
import { formatDateLabel, formatTime } from '../utils/date';
import { showMessage } from '../utils/confirm';

const TABS = { ORDERS: 'orders', RESERVATIONS: 'reservations', MENU: 'menu' };
const NEW_ITEM = { name: '', price: '', description: '', category: 'Mains' };

const validateNewItem = (values) => {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Give the item a name.';
  const price = Number(values.price);
  if (values.price === '' || !Number.isFinite(price) || price < 0) errors.price = 'Enter a price of 0 or more.';
  return errors;
};

// Runs an API call, shows the server's message if it fails, then reloads the list.
async function runAction(action, reload) {
  try {
    await action();
  } catch (error) {
    showMessage('Not saved', error.message);
  } finally {
    await reload({ silent: true });
  }
}

// ---------- Incoming Orders ----------
function OrderRow({ order, onChangeStatus }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(null);
  const nextStatuses = ALLOWED_TRANSITIONS[order.status];
  const change = async (status) => {
    setBusy(status);
    await onChangeStatus(order.id, status);
    setBusy(null);
  };
  return (
    <Card>
      <View style={styles.rowBetween}>
        <Text style={[styles.bold, { color: colors.text }]}>#{order.id.slice(-6).toUpperCase()}</Text>
        <StatusPill status={order.status} />
      </View>
      <Text style={[styles.body, { color: colors.text }]}>
        {order.customerName} · {order.type === 'Dine-in' ? `Table ${order.tableId}` : `Pickup ${order.pickupTime}`}
      </Text>
      <Text style={[styles.small, { color: colors.muted }]}>
        {order.items.map((l) => `${l.quantity}× ${l.name}${l.note ? ` (${l.note})` : ''}`).join(', ')}
      </Text>
      <View style={styles.rowBetween}>
        <Text style={[styles.small, { color: colors.muted }]}>Placed {formatTime(order.createdAt)}</Text>
        <Text style={[styles.bold, { color: colors.text }]}>{formatPrice(order.total)}</Text>
      </View>
      {nextStatuses.length > 0 && (
        <View style={styles.actions}>
          {nextStatuses.map((status) => (
            <PrimaryButton
              key={status}
              title={status === ORDER_STATUS.CANCELLED ? 'Cancel' : `Mark ${status}`}
              variant={status === ORDER_STATUS.CANCELLED ? 'danger' : 'primary'}
              style={styles.flex}
              loading={busy === status}
              disabled={Boolean(busy)}
              onPress={() => change(status)}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

// ---------- Menu Management row with inline price editing ----------
function MenuRow({ item, onSavePrice, onToggle }) {
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(item.price));
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const price = Number(draft);
    if (!Number.isFinite(price) || price < 0) {
      showMessage('Invalid price', 'Enter a price of 0 or more.');
      return;
    }
    setSaving(true);
    await onSavePrice(item.id, Math.round(price));
    setSaving(false);
    setEditing(false);
  };
  return (
    <Card style={styles.menuRow}>
      <View style={styles.flex}>
        <Text style={[styles.bold, { color: colors.text }]}>{item.name}</Text>
        {editing ? (
          <View style={styles.priceEdit}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              keyboardType="numeric"
              autoFocus
              accessibilityLabel={`New price for ${item.name}`}
              style={[styles.priceInput, { color: colors.text, borderColor: colors.border }]}
            />
            <Pressable onPress={save} disabled={saving} accessibilityRole="button" style={styles.linkButton}>
              {saving ? <ActivityIndicator color={colors.primary} /> : <Text style={[styles.link, { color: colors.primary }]}>Save</Text>}
            </Pressable>
            <Pressable onPress={() => setEditing(false)} accessibilityRole="button" style={styles.linkButton}>
              <Text style={[styles.link, { color: colors.muted }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => {
              setDraft(String(item.price));
              setEditing(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Edit price of ${item.name}, currently ${formatPrice(item.price)}`}
            style={styles.linkButton}
          >
            <Text style={[styles.small, { color: colors.muted }]}>
              {item.category} · {formatPrice(item.price)} · <Text style={{ color: colors.primary }}>Edit price</Text>
            </Text>
          </Pressable>
        )}
      </View>
      <Switch
        value={item.isAvailable}
        onValueChange={() => onToggle(item)}
        accessibilityLabel={`${item.name} available`}
        trackColor={{ false: colors.border, true: colors.success }}
        thumbColor="#FFFFFF"
      />
    </Card>
  );
}

// A2: every tab loads from the server, and every change calls a protected
// (manager-only) endpoint and then reloads the list from the server.
export default function ManagerDashboardScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState(TABS.ORDERS);
  const [refreshing, setRefreshing] = useState(false);

  const orders = useApi(() => orderApi.all(), []); // GET /api/orders
  const reservations = useApi(() => reservationApi.all(), []); // GET /api/reservations
  const menu = useApi(() => menuApi.list(), []); // GET /api/menu
  const form = useForm(NEW_ITEM, validateNewItem);
  const [adding, setAdding] = useState(false);

  const current = { [TABS.ORDERS]: orders, [TABS.RESERVATIONS]: reservations, [TABS.MENU]: menu }[tab];

  // Reload the visible tab when the screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      current.refetch({ silent: true });
    }, [tab]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  // New customer orders appear automatically: poll the Orders tab every 10 s.
  useEffect(() => {
    if (tab !== TABS.ORDERS) return undefined;
    const id = setInterval(() => orders.refetch({ silent: true }), ORDER_POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const onRefresh = async () => {
    setRefreshing(true);
    await current.refetch({ silent: true });
    setRefreshing(false);
  };

  const activeOrders = useMemo(
    () => (orders.data || []).filter((o) => o.status !== ORDER_STATUS.SERVED && o.status !== ORDER_STATUS.CANCELLED).length,
    [orders.data],
  );
  const pendingReservations = useMemo(
    () => (reservations.data || []).filter((r) => r.status === RESERVATION_STATUS.PENDING).length,
    [reservations.data],
  );

  // PATCH /api/orders/:id/status — the server rejects illegal changes with 400.
  const changeOrderStatus = useCallback(
    (id, status) => runAction(() => orderApi.setStatus(id, status), orders.refetch),
    [orders.refetch],
  );
  // PATCH /api/reservations/:id
  const respond = (id, status) => runAction(() => reservationApi.respond(id, status), reservations.refetch);
  // PUT /api/menu/:id
  const savePrice = useCallback((id, price) => runAction(() => menuApi.update(id, { price }), menu.refetch), [menu.refetch]);
  const toggleAvailability = useCallback(
    (item) => runAction(() => menuApi.update(item.id, { isAvailable: !item.isAvailable }), menu.refetch),
    [menu.refetch],
  );
  // POST /api/menu
  const addItem = form.handleSubmit(async (values) => {
    setAdding(true);
    await runAction(
      () =>
        menuApi
          .create({
            name: values.name.trim(),
            description: values.description.trim(),
            price: Math.round(Number(values.price)),
            category: values.category,
          })
          .then(() => form.reset()),
      menu.refetch,
    );
    setAdding(false);
  });

  const header = (
    <View style={styles.headerGap}>
      <SegmentedControl
        options={[
          { value: TABS.ORDERS, label: `Orders (${activeOrders})` },
          { value: TABS.RESERVATIONS, label: `Bookings (${pendingReservations})` },
          { value: TABS.MENU, label: 'Menu' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {current.error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.body, { color: colors.danger }]}>{current.error}</Text>
          <PrimaryButton title="Retry" variant="danger" onPress={() => current.refetch()} />
        </View>
      ) : null}
      {tab === TABS.MENU && (
        <>
          <Card>
            <Text style={[styles.bold, { color: colors.text }]}>Add a menu item</Text>
            <FormField label="Name" value={form.values.name} onChangeText={form.handleChange('name')} placeholder="e.g. Chicken Handi" error={form.errors.name} />
            <FormField label="Price (Rs)" value={form.values.price} onChangeText={form.handleChange('price')} keyboardType="numeric" placeholder="e.g. 950" error={form.errors.price} />
            <FormField label="Description (optional)" value={form.values.description} onChangeText={form.handleChange('description')} placeholder="Short description" />
            <View style={styles.catRow}>
              {categories.map((c) => (
                <Chip key={c.id} label={c.name} selected={form.values.category === c.name} onPress={() => form.setFieldValue('category', c.name)} />
              ))}
            </View>
            <PrimaryButton title="Add to menu" onPress={addItem} loading={adding} />
          </Card>
          <Text style={[styles.small, { color: colors.muted }]}>Saved on the server: every customer sees changes after a refresh.</Text>
        </>
      )}
    </View>
  );

  const common = {
    style: { backgroundColor: colors.background },
    contentContainerStyle: styles.list,
    ListHeaderComponent: header,
    refreshing: refreshing || (current.loading && !current.data),
    onRefresh,
    keyboardShouldPersistTaps: 'handled',
  };

  if (tab === TABS.ORDERS) {
    return (
      <FlatList
        {...common}
        data={orders.data || []}
        keyExtractor={(o) => o.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={orders.loading ? null : <EmptyState icon="receipt-outline" title="No orders yet" message="New customer orders appear here." />}
        renderItem={({ item }) => <OrderRow order={item} onChangeStatus={changeOrderStatus} />}
      />
    );
  }

  if (tab === TABS.RESERVATIONS) {
    return (
      <FlatList
        {...common}
        data={reservations.data || []}
        keyExtractor={(r) => r.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={reservations.loading ? null : <EmptyState icon="calendar-outline" title="No reservations" />}
        renderItem={({ item: r }) => (
          <Card>
            <View style={styles.rowBetween}>
              <Text style={[styles.bold, { color: colors.text }]}>{r.name}</Text>
              <StatusPill status={r.status} />
            </View>
            <Text style={[styles.body, { color: colors.text }]}>
              {formatDateLabel(r.date)} · {r.timeSlot}
            </Text>
            <Text style={[styles.small, { color: colors.muted }]}>
              {r.partySize} guests · Table {r.tableId} · {r.phone}
            </Text>
            {r.status === RESERVATION_STATUS.PENDING && (
              <View style={styles.actions}>
                <PrimaryButton title="Accept" variant="success" style={styles.flex} onPress={() => respond(r.id, RESERVATION_STATUS.ACCEPTED)} />
                <PrimaryButton title="Decline" variant="danger" style={styles.flex} onPress={() => respond(r.id, RESERVATION_STATUS.DECLINED)} />
              </View>
            )}
          </Card>
        )}
      />
    );
  }

  return (
    <FlatList
      {...common}
      data={menu.data || []}
      keyExtractor={(m) => m.id}
      ItemSeparatorComponent={() => <View style={styles.separatorSmall} />}
      renderItem={({ item }) => <MenuRow item={item} onSavePrice={savePrice} onToggle={toggleAvailability} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 40 },
  headerGap: { gap: 12, marginBottom: 12 },
  separator: { height: 12 },
  separatorSmall: { height: 8 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 14 },
  small: { fontSize: 13 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  errorBox: { padding: 12, borderRadius: 12, gap: 8 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  priceEdit: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  priceInput: { minWidth: 90, minHeight: 40, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, fontSize: 15 },
  linkButton: { minHeight: 36, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '700' },
});
