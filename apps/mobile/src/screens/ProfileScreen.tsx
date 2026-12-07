import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import type { CheckInDTO, EventCategory } from '@explora/shared';
import { CategorySelector } from '../components/CategorySelector';
import { useAuth } from '../context/AuthContext';
import { getMyCheckIns } from '../services/api';
import { CATEGORY_META } from '../utils/categories';
import { THEME } from '../utils/theme';

function formatCheckInDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ProfileScreen() {
  const { user, token, updatePreferences, logout } = useAuth();
  const [selected, setSelected] = useState<EventCategory[]>(user?.preferences.categories ?? []);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [totalPoints, setTotalPoints] = useState<number>(user?.points ?? 0);
  const [checkIns, setCheckIns] = useState<CheckInDTO[]>([]);
  const [loadingCheckIns, setLoadingCheckIns] = useState(false);

  useEffect(() => {
    setSelected(user?.preferences.categories ?? []);
    if (user?.points !== undefined) {
      setTotalPoints(user.points);
    }
  }, [user]);

  const loadCheckIns = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoadingCheckIns(true);
    try {
      const data = await getMyCheckIns(token);
      setTotalPoints(data.totalPoints);
      setCheckIns(data.checkIns);
    } catch {
      // Mantiene i dati locali se la chiamata fallisce momentaneamente
    } finally {
      setLoadingCheckIns(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      loadCheckIns();
    }, [loadCheckIns])
  );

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

        {/* Card Punti XP totali */}
        <View style={styles.xpCard}>
          <View style={styles.xpTopRow}>
            <View style={styles.xpBadge}>
              <Ionicons name="trophy" size={16} color="#FBBF24" />
              <Text style={styles.xpBadgeText}>PUNTI XP TOTALI</Text>
            </View>
            {loadingCheckIns ? <ActivityIndicator size="small" color={THEME.accent} /> : null}
          </View>

          <View style={styles.xpValueRow}>
            <Text style={styles.xpValue}>{totalPoints}</Text>
            <Text style={styles.xpUnit}>XP</Text>
          </View>

          <Text style={styles.xpSubtext}>
            {checkIns.length === 0
              ? 'Fai check-in entro 100 m da un luogo per guadagnare +50 XP (+25 bonus primo arrivato).'
              : `${checkIns.length} ${checkIns.length === 1 ? 'check-in completato' : 'check-in completati'} in città`}
          </Text>
        </View>

        {/* Account */}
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

        {/* Ultimi Check-in */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>ULTIMI CHECK-IN</Text>

          {checkIns.length === 0 ? (
            <Text style={styles.emptyCheckInsText}>
              Nessun check-in ancora. Apri un luogo sulla mappa quando sei nelle vicinanze!
            </Text>
          ) : (
            <View style={styles.checkInList}>
              {checkIns.map((item) => {
                const catMeta = item.eventCategory ? CATEGORY_META[item.eventCategory] : null;
                return (
                  <View key={item.id} style={styles.checkInRow}>
                    <View
                      style={[
                        styles.checkInIcon,
                        { backgroundColor: catMeta?.badgeBg ?? THEME.accentSoft },
                      ]}
                    >
                      <Text style={styles.checkInEmoji}>{catMeta?.emoji ?? '📍'}</Text>
                    </View>

                    <View style={styles.checkInInfo}>
                      <Text style={styles.checkInTitle} numberOfLines={1}>
                        {item.eventTitle ?? 'Luogo esplorato'}
                      </Text>
                      <Text style={styles.checkInDate}>
                        {formatCheckInDate(item.createdAt)}
                        {item.isFirstCheckIn ? ' · Primo arrivato' : ''}
                      </Text>
                    </View>

                    <View style={styles.pointsPill}>
                      <Text style={styles.pointsPillText}>+{item.pointsAwarded} XP</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Preferenze mappa */}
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
    paddingBottom: 36,
    gap: 16,
  },
  header: {
    fontSize: 30,
    fontWeight: '800',
    color: THEME.textPrimary,
    marginBottom: 4,
  },
  xpCard: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    padding: 20,
  },
  xpTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  xpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  xpBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FBBF24',
    letterSpacing: 0.9,
  },
  xpValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 8,
  },
  xpValue: {
    fontSize: 42,
    fontWeight: '800',
    color: THEME.textPrimary,
  },
  xpUnit: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.accent,
  },
  xpSubtext: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.textSecondary,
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
    marginBottom: 6,
  },
  email: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  emptyCheckInsText: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.textSecondary,
    marginTop: 4,
  },
  checkInList: {
    marginTop: 6,
    gap: 12,
  },
  checkInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkInIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInEmoji: {
    fontSize: 16,
  },
  checkInInfo: {
    flex: 1,
  },
  checkInTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.textPrimary,
    marginBottom: 2,
  },
  checkInDate: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  pointsPill: {
    backgroundColor: THEME.successSoft,
    borderRadius: THEME.radiusPill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
  },
  pointsPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6EE7B7',
  },
  helper: {
    fontSize: 14,
    lineHeight: 20,
    color: THEME.textSecondary,
    marginTop: 2,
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
