import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../context/ThemeContext';
import { paymentApi } from '../api/services';
import Card from '../components/Card';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { formatPrice } from '../utils/format';

// Quiz 4: JazzCash Mobile Wallet payment (SANDBOX — no real money moves).
export default function PaymentScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { orderId, total } = route.params || {};

  const [mobileNumber, setMobileNumber] = useState('');
  const [cnicLast6, setCnicLast6] = useState('');
  const [errors, setErrors] = useState({});
  const [paying, setPaying] = useState(false);
  const [result, setResult] = useState(null); // { ok, message, txnRefNo, code }

  const validate = () => {
    const next = {};
    if (!/^03\d{9}$/.test(mobileNumber)) next.mobileNumber = 'Enter 11 digits starting with 03, e.g. 03123456789';
    if (!/^\d{6}$/.test(cnicLast6)) next.cnicLast6 = 'Enter exactly 6 digits';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const pay = async () => {
    if (!validate()) return;
    setPaying(true);
    setResult(null);
    try {
      const data = await paymentApi.payJazzCash(orderId, { mobileNumber, cnicLast6 });
      setResult({ ok: true, message: data.message, txnRefNo: data.txnRefNo, code: data.code });
    } catch (error) {
      setResult({ ok: false, message: error.message, txnRefNo: error.data?.txnRefNo, code: error.data?.code });
    } finally {
      setPaying(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.hero}>
          <View style={[styles.logo, { backgroundColor: '#C8102E' }]}>
            <Ionicons name="wallet" size={28} color="#FFFFFF" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>JazzCash Mobile Wallet</Text>
          <Text style={[styles.muted, { color: colors.muted }]}>Order #{String(orderId || '').slice(-6).toUpperCase()}</Text>
          <Text style={[styles.amount, { color: colors.primary }]}>{formatPrice(total || 0)}</Text>
          <Text style={[styles.sandbox, { backgroundColor: colors.successSoft, color: colors.success }]}>SANDBOX MODE · test payment</Text>
        </Card>

        {result?.ok ? (
          <Card style={styles.hero}>
            <Ionicons name="checkmark-circle" size={56} color={colors.success} />
            <Text style={[styles.title, { color: colors.success }]}>Payment successful</Text>
            <Text style={[styles.muted, { color: colors.muted }]}>Transaction ref: {result.txnRefNo}</Text>
            <Text style={[styles.muted, { color: colors.muted }]}>Response code: {result.code}</Text>
            <PrimaryButton title="Back to my order" onPress={() => navigation.goBack()} style={styles.stretch} />
          </Card>
        ) : (
          <Card style={styles.form}>
            <FormField
              label="JazzCash mobile number"
              placeholder="03XXXXXXXXX"
              keyboardType="number-pad"
              maxLength={11}
              value={mobileNumber}
              onChangeText={(t) => setMobileNumber(t.replace(/[^\d]/g, ''))}
              error={errors.mobileNumber}
            />
            <FormField
              label="Last 6 digits of CNIC"
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              secureTextEntry
              value={cnicLast6}
              onChangeText={(t) => setCnicLast6(t.replace(/[^\d]/g, ''))}
              error={errors.cnicLast6}
            />
            {result && !result.ok ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="close-circle" size={20} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {result.message}
                  {result.code ? ` (code ${result.code})` : ''}
                </Text>
              </View>
            ) : null}
            <PrimaryButton title={`Pay ${formatPrice(total || 0)}`} onPress={pay} loading={paying} />
            <Text style={[styles.note, { color: colors.muted }]}>
              The amount is taken from your saved order on the server. Your CNIC digits are sent only to JazzCash and are not stored.
            </Text>
          </Card>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hero: { alignItems: 'center', gap: 8 },
  logo: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800' },
  muted: { fontSize: 14 },
  amount: { fontSize: 32, fontWeight: '800' },
  sandbox: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  form: { gap: 14 },
  errorBox: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, alignItems: 'center' },
  errorText: { flex: 1, fontSize: 14 },
  note: { fontSize: 12, textAlign: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: 8 },
});
