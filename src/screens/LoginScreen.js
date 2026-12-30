import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import useForm from '../hooks/useForm';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import SegmentedControl from '../components/SegmentedControl';
import { ROLES } from '../data/tables';
import { authApi } from '../api/services';
import { validateAuthForm } from '../utils/validation';
import { resetRoot } from '../navigation/navigationRef';
import { radius } from '../theme/colors';
import { showMessage } from '../utils/confirm';

const MODE = { LOGIN: 'login', SIGNUP: 'signup' };
const INITIAL_VALUES = { name: '', email: '', password: '', confirmPassword: '', role: ROLES.CUSTOMER };

/**
 * A1 Q3 (useState): mode, showPassword and isSubmitting are separate state.
 * A1 Q6 (useContext): a successful login stores the user in AuthContext.
 * A1 Q9 (custom hooks): form values and errors come from useForm.
 * A2 Q6: login/signup call POST /api/auth/login and /api/auth/register.
 *        The token and user are saved in AuthContext and AsyncStorage.
 */
export default function LoginScreen() {
  const { colors } = useTheme();
  const { login } = useAuth();

  const [mode, setMode] = useState(MODE.LOGIN);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = useCallback((values) => validateAuthForm(values, mode), [mode]);
  const { values, errors, handleChange, handleSubmit, setFieldValue, reset, setErrors } = useForm(INITIAL_VALUES, validate);

  // Don't update state if the screen unmounts while a request is in flight.
  const mountedRef = useRef(true);
  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrors({});
  };

  // A1 validation still runs first (instant feedback); the server checks again.
  const onValid = async (formValues) => {
    setIsSubmitting(true);
    try {
      const email = formValues.email.trim().toLowerCase();
      const { token, user } =
        mode === MODE.LOGIN
          ? await authApi.login(email, formValues.password)
          : await authApi.register({
              name: formValues.name.trim(),
              email,
              password: formValues.password,
              role: formValues.role,
            });
      await login(token, user);
      reset();
      // Customer -> Menu, Manager -> Dashboard. reset() removes Login from history.
      resetRoot('Main', { screen: user.role === ROLES.MANAGER ? 'DashboardTab' : 'MenuTab' });
    } catch (error) {
      // The message comes from the server, e.g. "Invalid email or password" (401)
      // or "An account with this email already exists" (409).
      showMessage(mode === MODE.LOGIN ? 'Login failed' : 'Signup failed', error.message);
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
    }
  };

  const fillDemo = (email, password) => {
    switchMode(MODE.LOGIN);
    reset({ ...INITIAL_VALUES, email, password });
  };

  const isSignup = mode === MODE.SIGNUP;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={[styles.brand, { color: colors.primary }]}>SAFFRON TABLE</Text>
            <Text style={[styles.title, { color: colors.text }]}>{isSignup ? 'Create your account' : 'Welcome back'}</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {isSignup
                ? 'Order ahead and reserve tables in a few taps.'
                : 'Skip the queue: browse the menu, book a table and order from your phone.'}
            </Text>
          </View>

          <SegmentedControl
            options={[
              { value: MODE.LOGIN, label: 'Log in' },
              { value: MODE.SIGNUP, label: 'Sign up' },
            ]}
            value={mode}
            onChange={switchMode}
          />

          {isSignup && (
            <FormField
              label="Full name"
              value={values.name}
              onChangeText={handleChange('name')}
              placeholder="Ayesha Khan"
              autoCapitalize="words"
              error={errors.name}
            />
          )}
          <FormField
            label="Email"
            value={values.email}
            onChangeText={handleChange('email')}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={errors.email}
          />
          <FormField
            label="Password"
            value={values.password}
            onChangeText={handleChange('password')}
            placeholder="8+ characters, 1 digit"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            error={errors.password}
            right={
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                style={[styles.showButton, { backgroundColor: colors.chip }]}
              >
                <Text style={[styles.showText, { color: colors.text }]}>{showPassword ? 'Hide' : 'Show'}</Text>
              </Pressable>
            }
          />
          {isSignup && (
            <>
              <FormField
                label="Confirm password"
                value={values.confirmPassword}
                onChangeText={handleChange('confirmPassword')}
                placeholder="Repeat password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                error={errors.confirmPassword}
              />
              <View style={styles.roleBlock}>
                <Text style={[styles.label, { color: colors.text }]}>I am a</Text>
                <SegmentedControl
                  options={[
                    { value: ROLES.CUSTOMER, label: 'Customer' },
                    { value: ROLES.MANAGER, label: 'Manager' },
                  ]}
                  value={values.role}
                  onChange={(role) => setFieldValue('role', role)}
                />
              </View>
            </>
          )}

          <PrimaryButton
            title={isSubmitting ? (isSignup ? 'Creating account…' : 'Logging in…') : isSignup ? 'Create account' : 'Log in'}
            onPress={handleSubmit(onValid)}
            loading={isSubmitting}
            disabled={isSubmitting}
          />

          <View style={[styles.demoBox, { borderColor: colors.border, backgroundColor: colors.successSoft }]}>
            <Text style={[styles.demoTitle, { color: colors.text }]}>Seeded demo accounts (server/seed.js)</Text>
            <View style={styles.demoRow}>
              <PrimaryButton title="Customer" variant="secondary" style={styles.flex} onPress={() => fillDemo('customer@demo.pk', 'customer1')} />
              <PrimaryButton title="Manager" variant="secondary" style={styles.flex} onPress={() => fillDemo('manager@demo.pk', 'manager1')} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 24, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' },
  header: { gap: 6, marginTop: 16, marginBottom: 4 },
  brand: { fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  title: { fontSize: 30, fontWeight: '800' },
  subtitle: { fontSize: 15, lineHeight: 21 },
  label: { fontSize: 13, fontWeight: '600' },
  roleBlock: { gap: 6 },
  showButton: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  showText: { fontSize: 13, fontWeight: '700' },
  demoBox: { padding: 14, borderRadius: radius.lg, borderWidth: 1, gap: 10, marginTop: 4 },
  demoTitle: { fontSize: 13, fontWeight: '600' },
  demoRow: { flexDirection: 'row', gap: 10 },
});
