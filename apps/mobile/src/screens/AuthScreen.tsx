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
import { useTheme } from '../context/ThemeContext';

export function AuthScreen() {
  const { login, register } = useAuth();
  const { theme, mode, toggleMode } = useTheme();
  const [modeAuth, setModeAuth] = useState<'login' | 'register'>('login');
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
      if (modeAuth === 'login') {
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
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.canvas }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topActionRow}>
          <Pressable
            onPress={toggleMode}
            style={[
              styles.themeToggle,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: theme.radii.pill,
              },
              theme.shadows.card,
            ]}
          >
            <Text style={styles.themeToggleEmoji}>{mode === 'day' ? '☀️' : '🌙'}</Text>
            <Text style={[styles.themeToggleLabel, { color: theme.colors.textSecondary }]}>
              {mode === 'day' ? 'Giorno' : 'Notte'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.headerBlock}>
          <Text style={[styles.kicker, { color: theme.colors.accentLive }]}>
            ESPLORAZIONE URBANA
          </Text>
          <Text style={[styles.brand, { color: theme.colors.textPrimary }]}>eXPlora</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            {modeAuth === 'login'
              ? 'Accedi per scoprire cosa succede intorno a te.'
              : 'Crea il tuo profilo e personalizza la mappa della città.'}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.card,
            },
            theme.shadows.card,
          ]}
        >
          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Email</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.input,
                  color: theme.colors.textPrimary,
                  backgroundColor: theme.colors.inputBg,
                },
              ]}
              value={email}
              onChangeText={setEmail}
              placeholder="nome@esempio.it"
              placeholderTextColor={theme.colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              keyboardAppearance={mode === 'night' ? 'dark' : 'light'}
              editable={!submitting}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Password</Text>
            <TextInput
              style={[
                styles.input,
                {
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.input,
                  color: theme.colors.textPrimary,
                  backgroundColor: theme.colors.inputBg,
                },
              ]}
              value={password}
              onChangeText={setPassword}
              placeholder="Minimo 6 caratteri"
              placeholderTextColor={theme.colors.textMuted}
              secureTextEntry
              keyboardAppearance={mode === 'night' ? 'dark' : 'light'}
              editable={!submitting}
            />
          </View>

          {error ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: theme.colors.dangerSoft,
                  borderRadius: theme.radii.input,
                },
              ]}
            >
              <Text style={[styles.error, { color: theme.colors.dangerText }]}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: theme.colors.accentLive,
                borderRadius: theme.radii.input,
              },
              submitting && styles.btnDisabled,
              pressed && styles.pressed,
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={theme.colors.accentLiveText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: theme.colors.accentLiveText }]}>
                {modeAuth === 'login' ? 'Accedi' : 'Crea account'}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchBtn}
            onPress={() => {
              setError(null);
              setModeAuth(modeAuth === 'login' ? 'register' : 'login');
            }}
            disabled={submitting}
          >
            <Text style={[styles.switchBtnText, { color: theme.colors.textSecondary }]}>
              {modeAuth === 'login'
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
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  topActionRow: {
    position: 'absolute',
    top: 12,
    right: 20,
  },
  themeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  themeToggleEmoji: {
    fontSize: 13,
  },
  themeToggleLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  headerBlock: {
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  brand: {
    fontSize: 36,
    fontWeight: '800',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    borderWidth: 1,
    padding: 22,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
  },
  errorBox: {
    padding: 12,
    marginBottom: 14,
  },
  error: {
    fontSize: 13,
    fontWeight: '500',
  },
  primaryBtn: {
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
    fontSize: 16,
    fontWeight: '800',
  },
  switchBtn: {
    marginTop: 18,
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
