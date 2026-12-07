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
import { useTheme } from '../context/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import { checkInEvent } from '../services/api';
import { formatDistance, formatEventTimeRange, getCategoryMeta } from '../utils/categories';

type Props = NativeStackScreenProps<RootStackParamList, 'EventDetail'>;

interface CheckInFeedback {
  type: 'success' | 'error' | 'info';
  message: string;
}

export function EventDetailScreen({ route }: Props) {
  const { event } = route.params;
  const insets = useSafeAreaInsets();
  const { token, refreshUser } = useAuth();
  const { theme, mode } = useTheme();
  const [lng, lat] = event.location.coordinates;
  const meta = getCategoryMeta(event.category, mode);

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

  const checkInBtnTextColor = mode === 'night' ? '#0B0D10' : '#FFFFFF';

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.canvas }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 170 },
        ]}
      >
        {/* Header visivo */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.card,
            },
            theme.shadows.card,
          ]}
        >
          <View style={styles.topRow}>
            <View
              style={[
                styles.badge,
                { backgroundColor: meta.badgeBg, borderRadius: theme.radii.pill },
              ]}
            >
              <Text style={styles.badgeEmoji}>{meta.emoji}</Text>
              <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
            </View>

            {event.distanceMeters !== undefined ? (
              <View
                style={[
                  styles.distancePill,
                  {
                    backgroundColor: theme.colors.inputBg,
                    borderColor: theme.colors.border,
                    borderRadius: theme.radii.pill,
                  },
                ]}
              >
                <Ionicons name="walk-outline" size={13} color={theme.colors.textSecondary} />
                <Text style={[styles.distanceText, { color: theme.colors.textSecondary }]}>
                  {formatDistance(event.distanceMeters)}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.title, { color: theme.colors.textPrimary }]}>{event.title}</Text>

          <View style={styles.metaList}>
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={16} color={meta.color} />
              <View style={styles.metaTextStack}>
                <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                  {event.venueName}
                </Text>
                {event.address ? (
                  <Text style={[styles.addressSubtext, { color: theme.colors.textMuted }]}>
                    {event.address}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={16} color={meta.color} />
              <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                {scheduleLabel}
              </Text>
            </View>
          </View>

          {event.website ? (
            <Pressable
              style={({ pressed }) => [
                styles.websiteBtn,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.pill,
                },
                pressed && styles.pressed,
              ]}
              onPress={openWebsite}
            >
              <Ionicons name="globe-outline" size={15} color={theme.colors.textSecondary} />
              <Text style={[styles.websiteBtnText, { color: theme.colors.textPrimary }]}>
                Visita sito web
              </Text>
              <Ionicons name="open-outline" size={14} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Descrizione */}
        <View
          style={[
            styles.section,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.card,
            },
            theme.shadows.card,
          ]}
        >
          <Text style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>L'evento</Text>
          <Text style={[styles.description, { color: theme.colors.textPrimary }]}>
            {event.description}
          </Text>
        </View>

        {/* Mini-mappa */}
        <View
          style={[
            styles.mapSection,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.card,
            },
            theme.shadows.card,
          ]}
        >
          <View style={styles.mapHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Posizione</Text>
            <Text style={[styles.coordsText, { color: theme.colors.textMuted }]}>
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </Text>
          </View>
          <View style={[styles.mapCard, { borderColor: theme.colors.border }]}>
            <MapView
              style={styles.miniMap}
              mapType={theme.map.appleMapType}
              userInterfaceStyle={theme.map.userInterfaceStyle}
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
          {
            paddingBottom: Math.max(insets.bottom, 16),
            backgroundColor: theme.colors.overlaySurface,
            borderTopColor: theme.colors.border,
          },
        ]}
      >
        {feedback ? (
          <View
            style={[
              styles.feedbackBox,
              { borderRadius: theme.radii.input },
              feedback.type === 'success' && {
                backgroundColor: theme.colors.accentCheckinSoft,
                borderColor: theme.colors.accentCheckin,
              },
              feedback.type === 'error' && {
                backgroundColor: theme.colors.dangerSoft,
                borderColor: theme.colors.danger,
              },
              feedback.type === 'info' && {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.feedbackText,
                feedback.type === 'success' && { color: theme.colors.accentCheckinText },
                feedback.type === 'error' && { color: theme.colors.dangerText },
                feedback.type === 'info' && { color: theme.colors.textPrimary },
              ]}
            >
              {feedback.message}
            </Text>
          </View>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.checkInBtn,
            {
              backgroundColor: checkedIn
                ? theme.colors.accentCheckinSoft
                : theme.colors.accentCheckin,
              borderColor: theme.colors.accentCheckin,
              borderWidth: checkedIn ? 1 : 0,
              borderRadius: theme.radii.input,
            },
            checkingIn && styles.btnDisabled,
            pressed && !checkedIn && styles.pressed,
          ]}
          onPress={handleCheckIn}
          disabled={checkingIn || checkedIn}
        >
          {checkingIn ? (
            <ActivityIndicator color={checkInBtnTextColor} />
          ) : (
            <>
              <Ionicons
                name={checkedIn ? 'checkmark-circle' : 'location'}
                size={18}
                color={checkedIn ? theme.colors.accentCheckinText : checkInBtnTextColor}
              />
              <Text
                style={[
                  styles.checkInBtnText,
                  { color: checkedIn ? theme.colors.accentCheckinText : checkInBtnTextColor },
                ]}
              >
                {checkedIn ? 'Check-in completato ✓' : 'Fai Check-in · +50 XP'}
              </Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.directionsBtn,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.input,
            },
            pressed && styles.pressed,
          ]}
          onPress={openDirections}
        >
          <Ionicons name="navigate" size={17} color={theme.colors.textPrimary} />
          <Text style={[styles.directionsBtnText, { color: theme.colors.textPrimary }]}>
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
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    gap: 16,
  },
  heroCard: {
    borderWidth: 1,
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
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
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
  },
  addressSubtext: {
    fontSize: 13,
  },
  websiteBtn: {
    marginTop: 16,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  websiteBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    borderWidth: 1,
    padding: 18,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
  },
  mapSection: {
    borderWidth: 1,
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
    fontWeight: '600',
  },
  mapCard: {
    height: 195,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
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
    borderTopWidth: 1,
  },
  feedbackBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  checkInBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  checkInBtnText: {
    fontSize: 16,
    fontWeight: '800',
  },
  directionsBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingVertical: 13,
  },
  pressed: {
    opacity: 0.86,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  directionsBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
