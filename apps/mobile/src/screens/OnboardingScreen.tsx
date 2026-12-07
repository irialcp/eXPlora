import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { EventCategory } from '@explora/shared';
import { CategorySelector } from '../components/CategorySelector';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function OnboardingScreen() {
  const { updatePreferences } = useAuth();
  const { theme } = useTheme();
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
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.canvas }]}>
      <View style={styles.container}>
        <View>
          <Text style={[styles.kicker, { color: theme.colors.accentLive }]}>
            BENVENUTO SU EXPLORA
          </Text>
          <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
            Cosa ti va di scoprire?
          </Text>
          <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
            Seleziona una o più categorie per filtrare la mappa secondo i tuoi gusti. Puoi sempre
            cambiare idea dal tuo profilo o attivare "Tutti".
          </Text>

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
            <Text style={[styles.cardTitle, { color: theme.colors.textMuted }]}>
              CATEGORIE DISPONIBILI
            </Text>
            <CategorySelector selected={selected} onChange={setSelected} disabled={saving} />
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
        </View>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: theme.colors.accentLive,
                borderRadius: theme.radii.input,
              },
              saving && styles.disabled,
              pressed && styles.pressed,
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={theme.colors.accentLiveText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: theme.colors.accentLiveText }]}>
                {selected.length > 0 ? 'Salva preferenze' : 'Continua senza filtri'}
              </Text>
            )}
          </Pressable>

          <Pressable style={styles.skipBtn} onPress={handleSkip} disabled={saving}>
            <Text style={[styles.skipBtnText, { color: theme.colors.textSecondary }]}>
              Salta per ora
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 12,
    marginBottom: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },
  card: {
    borderWidth: 1,
    padding: 18,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  errorBox: {
    padding: 12,
    marginTop: 16,
  },
  error: {
    fontSize: 13,
  },
  actions: {
    gap: 10,
    marginBottom: 6,
  },
  primaryBtn: {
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
    fontSize: 16,
    fontWeight: '800',
  },
  skipBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
