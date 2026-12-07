import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { EventCategory } from '@explora/shared';
import { CategorySelector } from '../components/CategorySelector';
import { useAuth } from '../context/AuthContext';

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
      setFeedback('Preferenze salvate. La mappa si aggiornerà automaticamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile salvare le preferenze.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.header}>Profilo</Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Account</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Le tue preferenze</Text>
          <Text style={styles.helper}>
            Seleziona le categorie che vuoi vedere di default sulla mappa. Se non ne selezioni
            nessuna, verranno mostrati tutti gli eventi.
          </Text>

          <View style={styles.selectorWrap}>
            <CategorySelector selected={selected} onChange={setSelected} disabled={saving} />
          </View>

          {feedback ? <Text style={styles.success}>{feedback}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.saveBtn, saving && styles.disabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Salva preferenze</Text>
            )}
          </Pressable>
        </View>

        <Pressable style={styles.logoutBtn} onPress={logout} disabled={saving}>
          <Text style={styles.logoutBtnText}>Esci dall'account</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  header: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 18,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  email: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  helper: {
    fontSize: 13,
    lineHeight: 19,
    color: '#6B7280',
    marginBottom: 14,
  },
  selectorWrap: {
    marginBottom: 16,
  },
  success: {
    color: '#047857',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
  },
  error: {
    color: '#DC2626',
    fontSize: 13,
    marginBottom: 12,
  },
  saveBtn: {
    backgroundColor: '#111827',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  logoutBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutBtnText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '700',
  },
});
