import React from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { CATEGORY_META, formatDistance, formatEventTimeRange } from '../utils/categories';

type Props = NativeStackScreenProps<RootStackParamList, 'EventDetail'>;

export function EventDetailScreen({ route }: Props) {
  const { event } = route.params;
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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: meta.badgeBg }]}>
          <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
        </View>
        {event.distanceMeters !== undefined ? (
          <Text style={styles.distance}>A {formatDistance(event.distanceMeters)} da te</Text>
        ) : null}
      </View>

      <Text style={styles.title}>{event.title}</Text>
      <Text style={styles.venue}>{event.venueName}</Text>
      <Text style={styles.time}>{formatEventTimeRange(event.startAt, event.endAt)}</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Descrizione</Text>
        <Text style={styles.description}>{event.description}</Text>
      </View>

      <View style={styles.mapCard}>
        <MapView
          style={styles.miniMap}
          initialRegion={{
            latitude: lat,
            longitude: lng,
            latitudeDelta: 0.008,
            longitudeDelta: 0.008,
          }}
          scrollEnabled={false}
          zoomEnabled={false}
        >
          <Marker coordinate={{ latitude: lat, longitude: lng }} pinColor={meta.color} />
        </MapView>
      </View>

      <Pressable style={styles.directionsBtn} onPress={openDirections}>
        <Text style={styles.directionsBtnText}>Apri indicazioni stradali</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  distance: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6,
  },
  venue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  time: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
  },
  section: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: '#1F2937',
  },
  mapCard: {
    height: 190,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 16,
  },
  miniMap: {
    flex: 1,
  },
  directionsBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  directionsBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
