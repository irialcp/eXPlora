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
import { useTheme } from '../context/ThemeContext';
import { getMyCheckIns } from '../services/api';
import { getCategoryMeta } from '../utils/categories';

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
  const { theme, mode, toggleMode } = useTheme();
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
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.canvas }]} edges={['top']}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={[styles.header, { color: theme.colors.textPrimary }]}>Profilo</Text>
          <Pressable
            onPress={toggleMode}
            style={[
              styles.themePill,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: theme.radii.pill,
              },
              theme.shadows.card,
            ]}
          >
            <Text style={styles.themeEmoji}>{mode === 'day' ? '☀️' : '🌙'}</Text>
            <Text style={[styles.themeLabel, { color: theme.colors.textSecondary }]}>
              {mode === 'day' ? 'Giorno' : 'Notte'}
            </Text>
          </Pressable>
        </View>

        {/* Card Punti XP totali */}
        <View
          style={[
            styles.xpCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.borderFocus,
              borderRadius: theme.radii.card,
            },
            theme.shadows.card,
          ]}
        >
          <View style={styles.xpTopRow}>
            <View style={styles.xpBadge}>
              <Ionicons name="trophy" size={16} color={theme.colors.accentLive} />
              <Text style={[styles.xpBadgeText, { color: theme.colors.accentLive }]}>
                PUNTI XP TOTALI
              </Text>
            </View>
            {loadingCheckIns ? (
              <ActivityIndicator size="small" color={theme.colors.accentLive} />
            ) : null}
          </View>

          <View style={styles.xpValueRow}>
            <Text style={[styles.xpValue, { color: theme.colors.textPrimary }]}>{totalPoints}</Text>
            <Text style={[styles.xpUnit, { color: theme.colors.accentLive }]}>XP</Text>
          </View>

          <Text style={[styles.xpSubtext, { color: theme.colors.textSecondary }]}>
            {checkIns.length === 0
              ? 'Fai check-in entro 100 m da un luogo per guadagnare +50 XP (+25 bonus primo arrivato).'
              : `${checkIns.length} ${checkIns.length === 1 ? 'check-in completato' : 'check-in completati'} in città`}
          </Text>
        </View>

        {/* Account */}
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
          <View style={styles.accountRow}>
            <View
              style={[
                styles.avatar,
                { backgroundColor: theme.colors.surfaceElevated },
              ]}
            >
              <Ionicons name="person" size={20} color={theme.colors.accentLive} />
            </View>
            <View style={styles.accountTextWrap}>
              <Text style={[styles.cardLabel, { color: theme.colors.textMuted }]}>
                ACCOUNT ATTIVO
              </Text>
              <Text
                style={[styles.email, { color: theme.colors.textPrimary }]}
                numberOfLines={1}
              >
                {user?.email}
              </Text>
            </View>
          </View>
        </View>

        {/* Ultimi Check-in */}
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
          <Text style={[styles.cardLabel, { color: theme.colors.textMuted }]}>ULTIMI CHECK-IN</Text>

          {checkIns.length === 0 ? (
            <Text style={[styles.emptyCheckInsText, { color: theme.colors.textSecondary }]}>
              Nessun check-in ancora. Apri un luogo sulla mappa quando sei nelle vicinanze!
            </Text>
          ) : (
            <View style={styles.checkInList}>
              {checkIns.map((item) => {
                const catMeta = item.eventCategory
                  ? getCategoryMeta(item.eventCategory, mode)
                  : null;
                return (
                  <View key={item.id} style={styles.checkInRow}>
                    <View
                      style={[
                        styles.checkInIcon,
                        {
                          backgroundColor: catMeta?.badgeBg ?? theme.colors.surfaceElevated,
                        },
                      ]}
                    >
                      <Text style={styles.checkInEmoji}>{catMeta?.emoji ?? '📍'}</Text>
                    </View>

                    <View style={styles.checkInInfo}>
                      <Text
                        style={[styles.checkInTitle, { color: theme.colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {item.eventTitle ?? 'Luogo esplorato'}
                      </Text>
                      <Text style={[styles.checkInDate, { color: theme.colors.textMuted }]}>
                        {formatCheckInDate(item.createdAt)}
                        {item.isFirstCheckIn ? ' · Primo arrivato' : ''}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.pointsPill,
                        {
                          backgroundColor: theme.colors.accentCheckinSoft,
                          borderColor: theme.colors.accentCheckin,
                          borderRadius: theme.radii.pill,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pointsPillText,
                          { color: theme.colors.accentCheckinText },
                        ]}
                      >
                        +{item.pointsAwarded} XP
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Preferenze mappa */}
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
          <Text style={[styles.cardLabel, { color: theme.colors.textMuted }]}>PREFERENZE MAPPA</Text>
          <Text style={[styles.helper, { color: theme.colors.textSecondary }]}>
            Attiva le categorie che preferisci vedere quando il filtro "Per te" è attivo. Senza
            selezioni vedrai tutti gli eventi in zona.
          </Text>

          <View style={styles.selectorWrap}>
            <CategorySelector selected={selected} onChange={setSelected} disabled={saving} />
          </View>

          {feedback ? (
            <View
              style={[
                styles.successBox,
                {
                  backgroundColor: theme.colors.accentCheckinSoft,
                  borderRadius: theme.radii.input,
                },
              ]}
            >
              <Text style={[styles.success, { color: theme.colors.accentCheckinText }]}>
                {feedback}
              </Text>
            </View>
          ) : null}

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
              styles.saveBtn,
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
              <Text style={[styles.saveBtnText, { color: theme.colors.accentLiveText }]}>
                Salva preferenze
              </Text>
            )}
          </Pressable>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.logoutBtn,
            {
              backgroundColor: theme.colors.dangerSoft,
              borderColor: theme.colors.danger,
              borderRadius: theme.radii.card,
            },
            pressed && styles.pressed,
          ]}
          onPress={logout}
          disabled={saving}
        >
          <Ionicons name="log-out-outline" size={18} color={theme.colors.dangerText} />
          <Text style={[styles.logoutBtnText, { color: theme.colors.dangerText }]}>
            Esci dall'account
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 36,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  header: {
    fontSize: 30,
    fontWeight: '800',
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  themeEmoji: {
    fontSize: 13,
  },
  themeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  xpCard: {
    borderWidth: 1.5,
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
  },
  xpUnit: {
    fontSize: 18,
    fontWeight: '800',
  },
  xpSubtext: {
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    borderWidth: 1,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountTextWrap: {
    flex: 1,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  email: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyCheckInsText: {
    fontSize: 13,
    lineHeight: 19,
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
    marginBottom: 2,
  },
  checkInDate: {
    fontSize: 12,
  },
  pointsPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  pointsPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  helper: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
    marginBottom: 16,
  },
  selectorWrap: {
    marginBottom: 16,
  },
  successBox: {
    padding: 12,
    marginBottom: 12,
  },
  success: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    padding: 12,
    marginBottom: 12,
  },
  error: {
    fontSize: 13,
  },
  saveBtn: {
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
    fontSize: 15,
    fontWeight: '800',
  },
  logoutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingVertical: 15,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
