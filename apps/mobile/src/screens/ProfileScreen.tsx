import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { EventCategory } from '@explora/shared';
import { CategorySelector } from '../components/CategorySelector';
import { useAuth } from '../context/AuthContext';
import { THEME } from '../utils/theme';

export function ProfileScreen() {
  const { user, updatePreferences, logout } = useAuth();
  const [selected, setSelected] = useState<EventCategory[]>(user?.preferences.categories ?? []);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelected(user?.preferences.categories ?? []);
  }, [user]);

  const handleSave = async () => {
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await updatePreferences(selected, true);
      setFeedback('Preferenze salvate. La mappa è già aggiornata.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile salvare le preferenze.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.header}>Profilo</Text>

        <View style={styles.card}>
          <View style={styles.accountRow}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={20} color={THEME.accent} />
            </View>
            <View style={styles.accountTextWrap}>
              <Text style={styles.cardLabel}>ACCOUNT ATTIVO</Text>
              <Text style={styles.email} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>PREFERENZE MAPPA</Text>
          <Text style={styles.helper}>
            Attiva le categorie che preferisci vedere quando il filtro "Per te" è attivo. Senza
            selezioni vedrai tutti gli eventi in zona.
          </Text>

          <View style={styles.selectorWrap}>
            <CategorySelector selected={selected} onChange={setSelected} disabled={saving} />
          </View>

          {feedback ? (
            <View style={styles.successBox}>
              <Text style={styles.success}>{feedback}</Text>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.saveBtn,
              saving && styles.disabled,
              pressed && styles.pressed,
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={THEME.textPrimary} />
            ) : (
              <Text style={styles.saveBtnText}>Salva preferenze</Text>
            )}
          </Pressable>
        </View>

        <Pressable
          style={({ pressed }) => [styles.logoutBtn, pressed && styles.pressed]}
          onPress={logout}
          disabled={saving}
        >
          <Ionicons name="log-out-outline" size={18} color="#FDA4AF" />
          <Text style={styles.logoutBtnText}>Esci dall'account</Text>
        </Pressable>
      </ScrollView>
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
  },
  content: {
    padding: 20,
    paddingBottom: 32,
    gap: 16,
  },
  header: {
    fontSize: 30,
    fontWeight: '800',
    color: THEME.textPrimary,
    marginBottom: 4,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountTextWrap: {
    flex: 1,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  helper: {
    fontSize: 14,
    lineHeight: 20,
    color: THEME.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },
  selectorWrap: {
    marginBottom: 16,
  },
  successBox: {
    backgroundColor: THEME.successSoft,
    borderRadius: THEME.radiusInput,
    padding: 12,
    marginBottom: 12,
  },
  success: {
    color: '#6EE7B7',
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: THEME.dangerSoft,
    borderRadius: THEME.radiusInput,
    padding: 12,
    marginBottom: 12,
  },
  error: {
    color: '#FDA4AF',
    fontSize: 13,
  },
  saveBtn: {
    backgroundColor: THEME.accent,
    borderRadius: THEME.radiusInput,
    paddingVertical: 14,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: THEME.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  logoutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.3)',
    borderRadius: THEME.radiusCard,
    paddingVertical: 15,
  },
  logoutBtnText: {
    color: '#FDA4AF',
    fontSize: 15,
    fontWeight: '700',
  },
});
