import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../config/api';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../navigation/types';
import { checkInEvent } from '../services/api';
import { CATEGORY_META, formatDistance, formatEventTimeRange } from '../utils/categories';
import { THEME } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'EventDetail'>;

interface CheckInFeedback {
  type: 'success' | 'error' | 'info';
  message: string;
}

export function EventDetailScreen({ route }: Props) {
  const { event } = route.params;
  const insets = useSafeAreaInsets();
  const { token, refreshUser } = useAuth();
  const [lng, lat] = event.location.coordinates;
  const meta = CATEGORY_META[event.category];

  const [checkingIn, setCheckingIn] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const [feedback, setFeedback] = useState<CheckInFeedback | null>(null);

  const isOsmPlace = event.source === 'osm';
  const scheduleLabel = isOsmPlace
    ? (event.openingHours ?? 'Orari non indicati')
    : formatEventTimeRange(event.startAt, event.endAt);

  const openWebsite = () => {
    if (!event.website) {
      return;
    }
    const url = /^https?:\/\//i.test(event.website)
      ? event.website
      : `https://${event.website}`;
    Linking.openURL(url).catch(() => undefined);
  };

  const openDirections = () => {
    const encodedLabel = encodeURIComponent(event.venueName);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${lat},${lng}&q=${encodedLabel}`
        : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    Linking.openURL(url).catch(() => undefined);
  };

  const handleCheckIn = async () => {
    if (!token || checkingIn || checkedIn) {
      return;
    }

    setCheckingIn(true);
    setFeedback(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setFeedback({
          type: 'error',
          message:
            'Permesso posizione negato. Abilita il GPS per verificare il check-in entro 100 m.',
        });
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const result = await checkInEvent(
        event.id,
        { lat: pos.coords.latitude, lng: pos.coords.longitude },
        token
      );

      setCheckedIn(true);
      setFeedback({
        type: 'success',
        message: result.isFirstCheckIn
          ? `+${result.pointsAwarded} XP · Primo arrivato! Totale: ${result.totalPoints} XP`
          : `+${result.pointsAwarded} XP guadagnati! Totale: ${result.totalPoints} XP`,
      });
      await refreshUser().catch(() => undefined);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'ALREADY_CHECKED_IN') {
          setCheckedIn(true);
          setFeedback({
            type: 'info',
            message: 'Hai già fatto check-in per questo evento.',
          });
          return;
        }
        if (err.code === 'TOO_FAR') {
          setFeedback({
            type: 'error',
            message: err.message,
          });
          return;
        }
      }
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Impossibile completare il check-in in questo momento.',
      });
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 170 },
        ]}
      >
        {/* Header visivo */}
        <View style={styles.heroCard}>
          <View style={styles.topRow}>
            <View style={[styles.badge, { backgroundColor: meta.badgeBg }]}>
              <Text style={styles.badgeEmoji}>{meta.emoji}</Text>
              <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
            </View>

            {event.distanceMeters !== undefined ? (
              <View style={styles.distancePill}>
                <Ionicons name="walk-outline" size={13} color={THEME.textSecondary} />
                <Text style={styles.distanceText}>
                  {formatDistance(event.distanceMeters)}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.title}>{event.title}</Text>

          <View style={styles.metaList}>
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={16} color={meta.color} />
              <View style={styles.metaTextStack}>
                <Text style={styles.metaText}>{event.venueName}</Text>
                {event.address ? (
                  <Text style={styles.addressSubtext}>{event.address}</Text>
                ) : null}
              </View>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={16} color={meta.color} />
              <Text style={styles.metaText}>{scheduleLabel}</Text>
            </View>
          </View>

          {event.website ? (
            <Pressable
              style={({ pressed }) => [styles.websiteBtn, pressed && styles.pressed]}
              onPress={openWebsite}
            >
              <Ionicons name="globe-outline" size={15} color={THEME.textSecondary} />
              <Text style={styles.websiteBtnText}>Visita sito web</Text>
              <Ionicons name="open-outline" size={14} color={THEME.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Descrizione */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>L'evento</Text>
          <Text style={styles.description}>{event.description}</Text>
        </View>

        {/* Mini-mappa */}
        <View style={styles.mapSection}>
          <View style={styles.mapHeader}>
            <Text style={styles.sectionTitle}>Posizione</Text>
            <Text style={styles.coordsText}>
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </Text>
          </View>
          <View style={styles.mapCard}>
            <MapView
              style={styles.miniMap}
              userInterfaceStyle="dark"
              initialRegion={{
                latitude: lat,
                longitude: lng,
                latitudeDelta: 0.007,
                longitudeDelta: 0.007,
              }}
              scrollEnabled={false}
              zoomEnabled={false}
              pitchEnabled={false}
              rotateEnabled={false}
            >
              <Marker coordinate={{ latitude: lat, longitude: lng }} pinColor={meta.color} />
            </MapView>
          </View>
        </View>
      </ScrollView>

      {/* Barra azioni fissa in basso */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        {feedback ? (
          <View
            style={[
              styles.feedbackBox,
              feedback.type === 'success' && styles.feedbackSuccess,
              feedback.type === 'error' && styles.feedbackError,
              feedback.type === 'info' && styles.feedbackInfo,
            ]}
          >
            <Text
              style={[
                styles.feedbackText,
                feedback.type === 'success' && styles.feedbackSuccessText,
                feedback.type === 'error' && styles.feedbackErrorText,
                feedback.type === 'info' && styles.feedbackInfoText,
              ]}
            >
              {feedback.message}
            </Text>
          </View>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.checkInBtn,
            checkedIn && styles.checkInBtnCompleted,
            checkingIn && styles.btnDisabled,
            pressed && !checkedIn && styles.pressed,
          ]}
          onPress={handleCheckIn}
          disabled={checkingIn || checkedIn}
        >
          {checkingIn ? (
            <ActivityIndicator color={THEME.textPrimary} />
          ) : (
            <>
              <Ionicons
                name={checkedIn ? 'checkmark-circle' : 'location'}
                size={18}
                color={checkedIn ? '#6EE7B7' : THEME.textPrimary}
              />
              <Text
                style={[
                  styles.checkInBtnText,
                  checkedIn && styles.checkInBtnTextCompleted,
                ]}
              >
                {checkedIn ? 'Check-in completato ✓' : 'Fai Check-in · +50 XP'}
              </Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.directionsBtn, pressed && styles.pressed]}
          onPress={openDirections}
        >
          <Ionicons name="navigate" size={17} color={THEME.textPrimary} />
          <Text style={styles.directionsBtnText}>
            {Platform.OS === 'ios' ? 'Apri in Apple Maps' : 'Apri in Mappe'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    gap: 16,
  },
  heroCard: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radiusPill,
  },
  badgeEmoji: {
    fontSize: 13,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  distancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.inputBg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radiusPill,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: THEME.textPrimary,
    marginBottom: 16,
  },
  metaList: {
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  metaTextStack: {
    flex: 1,
    gap: 2,
  },
  metaText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.textSecondary,
  },
  addressSubtext: {
    fontSize: 13,
    color: THEME.textMuted,
  },
  websiteBtn: {
    marginTop: 16,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: THEME.inputBg,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: THEME.radiusPill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  websiteBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.textPrimary,
  },
  section: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
    color: THEME.textPrimary,
  },
  mapSection: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  coordsText: {
    fontSize: 11,
    color: THEME.textMuted,
    fontWeight: '600',
  },
  mapCard: {
    height: 195,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  miniMap: {
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 18,
    gap: 10,
    backgroundColor: 'rgba(11,14,20,0.96)',
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  feedbackBox: {
    borderRadius: THEME.radiusInput,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: THEME.successSoft,
    borderColor: 'rgba(16,185,129,0.35)',
  },
  feedbackError: {
    backgroundColor: THEME.dangerSoft,
    borderColor: 'rgba(244,63,94,0.35)',
  },
  feedbackInfo: {
    backgroundColor: THEME.accentSoft,
    borderColor: 'rgba(99,102,241,0.35)',
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackSuccessText: {
    color: '#6EE7B7',
  },
  feedbackErrorText: {
    color: '#FDA4AF',
  },
  feedbackInfoText: {
    color: '#C7D2FE',
  },
  checkInBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.success,
    borderRadius: THEME.radiusInput,
    paddingVertical: 14,
  },
  checkInBtnCompleted: {
    backgroundColor: THEME.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.45)',
  },
  checkInBtnText: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  checkInBtnTextCompleted: {
    color: '#6EE7B7',
  },
  directionsBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: THEME.radiusInput,
    paddingVertical: 13,
  },
  pressed: {
    opacity: 0.86,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  directionsBtnText: {
    color: THEME.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
