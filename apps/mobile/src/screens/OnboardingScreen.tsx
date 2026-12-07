import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { EventCategory } from '@explora/shared';
import { CategorySelector } from '../components/CategorySelector';
import { useAuth } from '../context/AuthContext';
import { THEME } from '../utils/theme';

export function OnboardingScreen() {
  const { updatePreferences } = useAuth();
  const [selected, setSelected] = useState<EventCategory[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      await updatePreferences(selected, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel salvataggio.');
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setError(null);
    setSaving(true);
    try {
      await updatePreferences([], true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nello skip.');
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View>
          <Text style={styles.kicker}>BENVENUTO SU EXPLORA</Text>
          <Text style={styles.title}>Cosa ti va di scoprire?</Text>
          <Text style={styles.description}>
            Seleziona una o più categorie per filtrare la mappa secondo i tuoi gusti. Puoi sempre
            cambiare idea dal tuo profilo o attivare "Tutti".
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Categorie disponibili</Text>
            <CategorySelector selected={selected} onChange={setSelected} disabled={saving} />
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              saving && styles.disabled,
              pressed && styles.pressed,
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={THEME.textPrimary} />
            ) : (
              <Text style={styles.primaryBtnText}>
                {selected.length > 0 ? 'Salva preferenze' : 'Continua senza filtri'}
              </Text>
            )}
          </Pressable>

          <Pressable style={styles.skipBtn} onPress={handleSkip} disabled={saving}>
            <Text style={styles.skipBtnText}>Salta per ora</Text>
          </Pressable>
        </View>
      </View>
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
    padding: 24,
    justifyContent: 'space-between',
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.accent,
    letterSpacing: 1.1,
    marginTop: 12,
    marginBottom: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: THEME.textPrimary,
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: THEME.textSecondary,
    marginBottom: 24,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  errorBox: {
    backgroundColor: THEME.dangerSoft,
    borderRadius: THEME.radiusInput,
    padding: 12,
    marginTop: 16,
  },
  error: {
    color: '#FDA4AF',
    fontSize: 13,
  },
  actions: {
    gap: 10,
    marginBottom: 6,
  },
  primaryBtn: {
    backgroundColor: THEME.accent,
    borderRadius: THEME.radiusInput,
    paddingVertical: 15,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  skipBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipBtnText: {
    color: THEME.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
});
