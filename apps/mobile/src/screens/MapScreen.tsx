import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import type { EventDTO, NearbyEventsResponse } from '@explora/shared';
import { apiRequest } from '../config/api';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../navigation/types';
import {
  CATEGORY_META,
  formatDistance,
  formatEventStartShort,
} from '../utils/categories';
import { THEME } from '../utils/theme';

const CATANIA_CENTER = {
  latitude: 37.5024,
  longitude: 15.087,
};

const CITY_DELTA = {
  latitudeDelta: 0.032,
  longitudeDelta: 0.032,
};

const FOCUS_DELTA = {
  latitudeDelta: 0.014,
  longitudeDelta: 0.014,
};

const CARD_SPACING = 12;
const CAROUSEL_HORIZONTAL_PADDING = 16;

type NavProp = NativeStackNavigationProp<RootStackParamList, 'MainTabs'>;

export function MapScreen() {
  const navigation = useNavigation<NavProp>();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { token, user } = useAuth();

  const mapRef = useRef<MapView | null>(null);
  const listRef = useRef<FlatList<EventDTO> | null>(null);

  const cardWidth = Math.min(screenWidth - 52, 316);
  const snapInterval = cardWidth + CARD_SPACING;

  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>(CATANIA_CENTER);
  const [locationMode, setLocationMode] = useState<'catania' | 'gps'>('catania');
  const [locationLabel, setLocationLabel] = useState<string>('Centro Catania');
  const [includeAll, setIncludeAll] = useState(false);
  const [events, setEvents] = useState<EventDTO[]>([]);
  const [filteredByPrefs, setFilteredByPrefs] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const moveCameraTo = useCallback((lat: number, lng: number, focused = false) => {
    const delta = focused ? FOCUS_DELTA : CITY_DELTA;
    const region: Region = {
      latitude: lat,
      longitude: lng,
      ...delta,
    };
    mapRef.current?.animateToRegion(region, 380);
  }, []);

  const requestGpsLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setCoords(CATANIA_CENTER);
        setLocationMode('catania');
        setLocationLabel('Centro Catania (GPS negato)');
        moveCameraTo(CATANIA_CENTER.latitude, CATANIA_CENTER.longitude);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setCoords(next);
      setLocationMode('gps');
      setLocationLabel('Mia posizione');
      moveCameraTo(next.latitude, next.longitude);
    } catch {
      setCoords(CATANIA_CENTER);
      setLocationMode('catania');
      setLocationLabel('Centro Catania');
    }
  }, [moveCameraTo]);

  useEffect(() => {
    requestGpsLocation();
  }, [requestGpsLocation]);

  const fetchNearbyEvents = useCallback(async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({
        lat: String(coords.latitude),
        lng: String(coords.longitude),
        radiusMeters: '5000',
        includeAll: String(includeAll),
      });

      const data = await apiRequest<NearbyEventsResponse>(`/events/nearby?${query.toString()}`, {
        token,
      });
      setEvents(data.events);
      setFilteredByPrefs(data.meta.filteredByPreferences);
      setSelectedEventId((prev) =>
        data.events.some((ev) => ev.id === prev) ? prev : data.events[0]?.id ?? null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento eventi.');
    } finally {
      setLoading(false);
    }
  }, [coords.latitude, coords.longitude, includeAll, token]);

  useFocusEffect(
    useCallback(() => {
      fetchNearbyEvents();
    }, [fetchNearbyEvents])
  );

  const focusEventOnMap = useCallback(
    (event: EventDTO) => {
      const [lng, lat] = event.location.coordinates;
      setSelectedEventId(event.id);
      moveCameraTo(lat, lng, true);
    },
    [moveCameraTo]
  );

  const handleSelectMarker = (event: EventDTO, index: number) => {
    focusEventOnMap(event);
    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0 });
  };

  const handleCardPress = (event: EventDTO, index: number) => {
    if (selectedEventId === event.id) {
      navigation.navigate('EventDetail', { event });
      return;
    }
    focusEventOnMap(event);
    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0 });
  };

  const handleCarouselScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (events.length === 0) {
      return;
    }
    const offsetX = e.nativeEvent.contentOffset.x;
    const rawIndex = Math.round(offsetX / snapInterval);
    const clampedIndex = Math.max(0, Math.min(events.length - 1, rawIndex));
    const targetEvent = events[clampedIndex];
    if (targetEvent && targetEvent.id !== selectedEventId) {
      focusEventOnMap(targetEvent);
    }
  };

  const hasSavedPreferences = (user?.preferences.categories.length ?? 0) > 0;

  return (
    <View style={styles.container}>
      {/* Mappa protagonista a tutto schermo */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle="dark"
        initialRegion={{
          latitude: coords.latitude,
          longitude: coords.longitude,
          ...CITY_DELTA,
        }}
        showsUserLocation
        showsCompass={false}
      >
        {events.map((event, index) => {
          const [lng, lat] = event.location.coordinates;
          const meta = CATEGORY_META[event.category];
          const isSelected = event.id === selectedEventId;

          return (
            <Marker
              key={event.id}
              coordinate={{ latitude: lat, longitude: lng }}
              pinColor={meta.color}
              zIndex={isSelected ? 10 : 1}
              title={event.title}
              description={`${meta.label} · ${
                event.source === 'osm' && event.address ? event.address : event.venueName
              }`}
              onPress={() => handleSelectMarker(event, index)}
              onCalloutPress={() => navigation.navigate('EventDetail', { event })}
            />
          );
        })}
      </MapView>

      {/* Barra floating superiore */}
      <View style={[styles.topOverlay, { top: insets.top + 8 }]}>
        <View style={styles.topCard}>
          <View style={styles.topHeaderRow}>
            <View style={styles.titleBlock}>
              <Text style={styles.locationTitle} numberOfLines={1}>
                {locationLabel}
              </Text>
              <Text style={styles.countSubtitle}>
                {events.length} {events.length === 1 ? 'evento' : 'eventi'} ·{' '}
                {filteredByPrefs ? 'filtrati per te' : 'tutti'}
              </Text>
            </View>

            <View style={styles.quickAreaRow}>
              <Pressable
                style={[
                  styles.areaChip,
                  locationMode === 'catania' && styles.areaChipActive,
                ]}
                onPress={() => {
                  setCoords(CATANIA_CENTER);
                  setLocationMode('catania');
                  setLocationLabel('Centro Catania');
                  moveCameraTo(CATANIA_CENTER.latitude, CATANIA_CENTER.longitude);
                }}
              >
                <Text
                  style={[
                    styles.areaChipText,
                    locationMode === 'catania' && styles.areaChipTextActive,
                  ]}
                >
                  Catania
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.areaChip,
                  locationMode === 'gps' && styles.areaChipActive,
                ]}
                onPress={requestGpsLocation}
              >
                <Ionicons
                  name="navigate"
                  size={12}
                  color={locationMode === 'gps' ? THEME.textPrimary : THEME.textSecondary}
                />
                <Text
                  style={[
                    styles.areaChipText,
                    locationMode === 'gps' && styles.areaChipTextActive,
                  ]}
                >
                  Mia pos.
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.filterRow}>
            <Pressable
              style={[styles.filterPill, !includeAll && styles.filterPillActive]}
              onPress={() => setIncludeAll(false)}
            >
              <Text style={[styles.filterText, !includeAll && styles.filterTextActive]}>
                Per te
              </Text>
            </Pressable>

            <Pressable
              style={[styles.filterPill, includeAll && styles.filterPillActive]}
              onPress={() => setIncludeAll(true)}
            >
              <Text style={[styles.filterText, includeAll && styles.filterTextActive]}>
                Tutti
              </Text>
            </Pressable>

            {!includeAll && !hasSavedPreferences ? (
              <Text style={styles.hintText} numberOfLines={1}>
                Nessuna preferenza salvata
              </Text>
            ) : null}
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingPill}>
            <ActivityIndicator size="small" color={THEME.accent} />
            <Text style={styles.loadingText}>Cerco eventi vicini...</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText} numberOfLines={2}>
              {error}
            </Text>
            <Pressable style={styles.retryBtn} onPress={fetchNearbyEvents}>
              <Text style={styles.retryText}>Riprova</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Carosello floating inferiore sopra la tab bar */}
      <View style={styles.bottomOverlay}>
        {events.length === 0 && !loading ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="compass-outline" size={24} color={THEME.accent} />
            </View>
            <View style={styles.emptyTextWrap}>
              <Text style={styles.emptyTitle}>Nessun evento nel raggio di 5 km</Text>
              <Text style={styles.emptySubtitle}>
                {!includeAll && hasSavedPreferences
                  ? 'Prova ad attivare "Tutti" oppure spostati su Catania.'
                  : 'Prova a centrare la mappa su Catania per esplorare gli eventi.'}
              </Text>
            </View>
            {!includeAll && hasSavedPreferences ? (
              <Pressable style={styles.emptyBtn} onPress={() => setIncludeAll(true)}>
                <Text style={styles.emptyBtnText}>Mostra tutti</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={events}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.carouselContent}
            ItemSeparatorComponent={() => <View style={{ width: CARD_SPACING }} />}
            snapToInterval={snapInterval}
            snapToAlignment="start"
            decelerationRate="fast"
            onMomentumScrollEnd={handleCarouselScrollEnd}
            getItemLayout={(_, index) => ({
              length: snapInterval,
              offset: snapInterval * index,
              index,
            })}
            onScrollToIndexFailed={() => undefined}
            renderItem={({ item, index }) => {
              const meta = CATEGORY_META[item.category];
              const isSelected = item.id === selectedEventId;

              return (
                <Pressable
                  style={[
                    styles.eventCard,
                    { width: cardWidth },
                    isSelected && {
                      borderColor: meta.color,
                      backgroundColor: THEME.surfaceElevated,
                    },
                  ]}
                  onPress={() => handleCardPress(item, index)}
                >
                  <View style={styles.cardTopRow}>
                    <View style={[styles.categoryBadge, { backgroundColor: meta.badgeBg }]}>
                      <Text style={styles.categoryEmoji}>{meta.emoji}</Text>
                      <Text style={[styles.categoryLabel, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>

                    {item.distanceMeters !== undefined ? (
                      <View style={styles.distancePill}>
                        <Text style={styles.distanceText}>
                          {formatDistance(item.distanceMeters)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardVenue} numberOfLines={1}>
                    {item.source === 'osm' ? (item.address ?? 'Catania') : item.venueName}
                  </Text>

                  <View style={styles.cardFooterRow}>
                    <Text style={styles.cardTime} numberOfLines={1}>
                      {item.source === 'osm'
                        ? (item.openingHours ?? 'Orari non indicati')
                        : formatEventStartShort(item.startAt)}
                    </Text>
                    <Pressable
                      style={[styles.detailCta, { backgroundColor: meta.badgeBg }]}
                      onPress={() => navigation.navigate('EventDetail', { event: item })}
                    >
                      <Text style={[styles.detailCtaText, { color: meta.color }]}>
                        Dettagli
                      </Text>
                      <Ionicons name="chevron-forward" size={13} color={meta.color} />
                    </Pressable>
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  topOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    gap: 8,
  },
  topCard: {
    backgroundColor: 'rgba(21,26,36,0.93)',
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  titleBlock: {
    flex: 1,
  },
  locationTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.textPrimary,
  },
  countSubtitle: {
    fontSize: 12,
    color: THEME.textSecondary,
    marginTop: 2,
  },
  quickAreaRow: {
    flexDirection: 'row',
    gap: 6,
  },
  areaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.inputBg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  areaChipActive: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accent,
  },
  areaChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  areaChipTextActive: {
    color: THEME.textPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.inputBg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  filterPillActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  filterTextActive: {
    color: THEME.textPrimary,
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    color: THEME.textMuted,
    textAlign: 'right',
  },
  loadingPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(21,26,36,0.95)',
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radiusPill,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textPrimary,
  },
  errorBanner: {
    backgroundColor: 'rgba(69,10,20,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.4)',
    borderRadius: THEME.radiusInput,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#FDA4AF',
  },
  retryBtn: {
    backgroundColor: 'rgba(244,63,94,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radiusPill,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  bottomOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 14,
  },
  carouselContent: {
    paddingHorizontal: CAROUSEL_HORIZONTAL_PADDING,
  },
  eventCard: {
    backgroundColor: 'rgba(21,26,36,0.96)',
    borderRadius: THEME.radiusCard,
    borderWidth: 1.5,
    borderColor: THEME.borderStrong,
    padding: 15,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radiusPill,
  },
  categoryEmoji: {
    fontSize: 12,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  distancePill: {
    backgroundColor: THEME.inputBg,
    borderRadius: THEME.radiusPill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.textPrimary,
    marginBottom: 4,
  },
  cardVenue: {
    fontSize: 13,
    fontWeight: '500',
    color: THEME.textSecondary,
    marginBottom: 12,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTime: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  detailCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radiusPill,
  },
  detailCtaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    marginHorizontal: 16,
    backgroundColor: 'rgba(21,26,36,0.96)',
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: THEME.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTextWrap: {
    flex: 1,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.textPrimary,
    marginBottom: 3,
  },
  emptySubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.textSecondary,
  },
  emptyBtn: {
    backgroundColor: THEME.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radiusPill,
  },
  emptyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
});
