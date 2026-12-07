import React, { useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import type { EventCategory } from '@explora/shared';
import { CategorySelector } from '../components/CategorySelector';
import { useAuth } from '../context/AuthContext';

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
          <Text style={styles.kicker}>Benvenuto su eXPlora</Text>
          <Text style={styles.title}>Cosa ti va di scoprire?</Text>
          <Text style={styles.description}>
            Scegli le categorie che preferisci per filtrare gli eventi sulla mappa. Potrai sempre
            modificarle dal profilo o vedere tutti gli eventi.
          </Text>

          <View style={styles.selectorWrap}>
            <CategorySelector selected={selected} onChange={setSelected} disabled={saving} />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        <View style={styles.actions}>
          <Pressable
            style={[styles.primaryBtn, saving && styles.disabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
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
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  kicker: {
    fontSize: 13,
    fontWeight: '700',
    color: '#7C3AED',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 16,
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 10,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: '#6B7280',
    marginBottom: 24,
  },
  selectorWrap: {
    marginTop: 8,
  },
  error: {
    color: '#DC2626',
    fontSize: 13,
    marginTop: 16,
  },
  actions: {
    gap: 10,
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  skipBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipBtnText: {
    color: '#6B7280',
    fontSize: 15,
    fontWeight: '600',
  },
});
