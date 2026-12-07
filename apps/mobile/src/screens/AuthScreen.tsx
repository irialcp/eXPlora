import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { THEME } from '../utils/theme';

export function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setError('Inserisci una email valida e una password di almeno 6 caratteri.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(trimmedEmail, password);
      } else {
        await register(trimmedEmail, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operazione non riuscita.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.headerBlock}>
          <Text style={styles.kicker}>ESPLORAZIONE URBANA</Text>
          <Text style={styles.brand}>eXPlora</Text>
          <Text style={styles.subtitle}>
            {mode === 'login'
              ? 'Accedi per scoprire cosa succede stasera intorno a te.'
              : 'Crea il tuo profilo e personalizza la mappa della città.'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="nome@esempio.it"
              placeholderTextColor={THEME.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              keyboardAppearance="dark"
              editable={!submitting}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Minimo 6 caratteri"
              placeholderTextColor={THEME.textMuted}
              secureTextEntry
              keyboardAppearance="dark"
              editable={!submitting}
            />
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              submitting && styles.btnDisabled,
              pressed && styles.pressed,
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={THEME.textPrimary} />
            ) : (
              <Text style={styles.primaryBtnText}>
                {mode === 'login' ? 'Accedi' : 'Crea account'}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchBtn}
            onPress={() => {
              setError(null);
              setMode(mode === 'login' ? 'register' : 'login');
            }}
            disabled={submitting}
          >
            <Text style={styles.switchBtnText}>
              {mode === 'login'
                ? 'Non hai un account? Registrati'
                : 'Hai già un account? Accedi'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  headerBlock: {
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.accent,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  brand: {
    fontSize: 36,
    fontWeight: '800',
    color: THEME.textPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: THEME.textSecondary,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 22,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.textSecondary,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: THEME.radiusInput,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: THEME.textPrimary,
    backgroundColor: THEME.inputBg,
  },
  errorBox: {
    backgroundColor: THEME.dangerSoft,
    borderRadius: THEME.radiusInput,
    padding: 12,
    marginBottom: 14,
  },
  error: {
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '500',
  },
  primaryBtn: {
    backgroundColor: THEME.accent,
    borderRadius: THEME.radiusInput,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  pressed: {
    opacity: 0.88,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  switchBtn: {
    marginTop: 18,
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchBtnText: {
    color: THEME.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});
