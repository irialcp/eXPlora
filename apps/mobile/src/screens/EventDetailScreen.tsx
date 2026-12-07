import React from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import type { RootStackParamList } from '../navigation/types';
import { CATEGORY_META, formatDistance, formatEventTimeRange } from '../utils/categories';
import { THEME } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'EventDetail'>;

export function EventDetailScreen({ route }: Props) {
  const { event } = route.params;
  const insets = useSafeAreaInsets();
  const [lng, lat] = event.location.coordinates;
  const meta = CATEGORY_META[event.category];

  const openDirections = () => {
    const encodedLabel = encodeURIComponent(event.venueName);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${lat},${lng}&q=${encodedLabel}`
        : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 88 },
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
              <Text style={styles.metaText}>{event.venueName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={16} color={meta.color} />
              <Text style={styles.metaText}>
                {formatEventTimeRange(event.startAt, event.endAt)}
              </Text>
            </View>
          </View>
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

      {/* Bottone primario fisso in basso */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Pressable
          style={({ pressed }) => [styles.directionsBtn, pressed && styles.pressed]}
          onPress={openDirections}
        >
          <Ionicons name="navigate" size={18} color={THEME.textPrimary} />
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
    alignItems: 'center',
    gap: 10,
  },
  metaText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.textSecondary,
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
    backgroundColor: 'rgba(11,14,20,0.95)',
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  directionsBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.accent,
    borderRadius: THEME.radiusInput,
    paddingVertical: 15,
  },
  pressed: {
    opacity: 0.88,
  },
  directionsBtnText: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
