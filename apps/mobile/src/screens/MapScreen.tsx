import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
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
import {
  EVENT_CATEGORIES,
  type EventCategory,
  type EventDTO,
  type NearbyEventsResponse,
} from '@explora/shared';
import { apiRequest } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { RootStackParamList } from '../navigation/types';
import {
  formatDistance,
  formatEventStartShort,
  getCategoryMeta,
} from '../utils/categories';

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
  const { theme, mode, toggleMode } = useTheme();

  const mapRef = useRef<MapView | null>(null);
  const listRef = useRef<FlatList<EventDTO> | null>(null);

  const cardWidth = Math.min(screenWidth - 52, 316);
  const snapInterval = cardWidth + CARD_SPACING;

  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>(CATANIA_CENTER);
  const [locationMode, setLocationMode] = useState<'catania' | 'gps'>('catania');
  const [includeAll, setIncludeAll] = useState(false);
  const [categoryShortcut, setCategoryShortcut] = useState<EventCategory | null>(null);
  const [events, setEvents] = useState<EventDTO[]>([]);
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
      moveCameraTo(next.latitude, next.longitude);
    } catch {
      setCoords(CATANIA_CENTER);
      setLocationMode('catania');
    }
  }, [moveCameraTo]);

  useEffect(() => {
    requestGpsLocation();
  }, [requestGpsLocation]);

  const effectiveIncludeAll = includeAll || categoryShortcut !== null;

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
        includeAll: String(effectiveIncludeAll),
      });

      const data = await apiRequest<NearbyEventsResponse>(`/events/nearby?${query.toString()}`, {
        token,
      });
      setEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel caricamento eventi.');
    } finally {
      setLoading(false);
    }
  }, [coords.latitude, coords.longitude, effectiveIncludeAll, token]);

  useFocusEffect(
    useCallback(() => {
      fetchNearbyEvents();
    }, [fetchNearbyEvents])
  );

  const visibleEvents = useMemo(() => {
    if (!categoryShortcut) {
      return events;
    }
    return events.filter((ev) => ev.category === categoryShortcut);
  }, [categoryShortcut, events]);

  useEffect(() => {
    setSelectedEventId((prev) =>
      visibleEvents.some((ev) => ev.id === prev) ? prev : visibleEvents[0]?.id ?? null
    );
  }, [visibleEvents]);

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
    if (visibleEvents.length === 0) {
      return;
    }
    const offsetX = e.nativeEvent.contentOffset.x;
    const rawIndex = Math.round(offsetX / snapInterval);
    const clampedIndex = Math.max(0, Math.min(visibleEvents.length - 1, rawIndex));
    const targetEvent = visibleEvents[clampedIndex];
    if (targetEvent && targetEvent.id !== selectedEventId) {
      focusEventOnMap(targetEvent);
    }
  };

  const handleToggleLocationPill = () => {
    if (locationMode === 'gps') {
      setCoords(CATANIA_CENTER);
      setLocationMode('catania');
      moveCameraTo(CATANIA_CENTER.latitude, CATANIA_CENTER.longitude);
    } else {
      requestGpsLocation();
    }
  };

  const isForYouActive = !includeAll && categoryShortcut === null;
  const isAllActive = includeAll && categoryShortcut === null;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.canvas }]}>
      {/* Mappa protagonista a tutto schermo */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        mapType={theme.map.appleMapType}
        userInterfaceStyle={theme.map.userInterfaceStyle}
        initialRegion={{
          latitude: coords.latitude,
          longitude: coords.longitude,
          ...CITY_DELTA,
        }}
        showsUserLocation
        showsCompass={false}
      >
        {visibleEvents.map((event, index) => {
          const [lng, lat] = event.location.coordinates;
          const meta = getCategoryMeta(event.category, mode);
          const isSelected = event.id === selectedEventId;

          return (
            <Marker
              key={event.id}
              coordinate={{ latitude: lat, longitude: lng }}
              pinColor={isSelected ? theme.colors.borderFocus : meta.color}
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

      {/* FASCIA ALTA: sola barra compatta di contesto (Località + XP + Toggle Giorno/Notte) */}
      <View style={[styles.topOverlay, { top: insets.top + 8 }]}>
        <View style={styles.topContextRow}>
          <Pressable
            onPress={handleToggleLocationPill}
            style={[
              styles.contextPill,
              {
                backgroundColor: theme.colors.overlaySurface,
                borderColor: theme.colors.border,
                borderRadius: theme.radii.pill,
              },
              theme.shadows.floating,
            ]}
          >
            <Ionicons
              name={locationMode === 'gps' ? 'navigate' : 'location'}
              size={14}
              color={theme.colors.accentLive}
            />
            <Text style={[styles.contextPillText, { color: theme.colors.textPrimary }]}>
              {locationMode === 'gps' ? 'Mia pos.' : 'Catania'}
            </Text>
            <Text style={[styles.contextCountText, { color: theme.colors.textSecondary }]}>
              · {visibleEvents.length}
            </Text>
          </Pressable>

          <View style={styles.topRightGroup}>
            <View
              style={[
                styles.xpPill,
                {
                  backgroundColor: theme.colors.overlaySurface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.pill,
                },
                theme.shadows.floating,
              ]}
            >
              <Ionicons name="trophy" size={13} color={theme.colors.accentLive} />
              <Text style={[styles.xpPillText, { color: theme.colors.textPrimary }]}>
                {user?.points ?? 0} XP
              </Text>
            </View>

            <Pressable
              onPress={toggleMode}
              accessibilityLabel="Cambia tema giorno o notte"
              style={[
                styles.modeToggleBtn,
                {
                  backgroundColor: theme.colors.overlaySurface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.pill,
                },
                theme.shadows.floating,
              ]}
            >
              <Text style={styles.modeToggleEmoji}>{mode === 'day' ? '☀️' : '🌙'}</Text>
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View
            style={[
              styles.loadingPill,
              {
                backgroundColor: theme.colors.overlaySurface,
                borderColor: theme.colors.border,
                borderRadius: theme.radii.pill,
              },
              theme.shadows.floating,
            ]}
          >
            <ActivityIndicator size="small" color={theme.colors.accentLive} />
            <Text style={[styles.loadingText, { color: theme.colors.textPrimary }]}>
              Aggiorno...
            </Text>
          </View>
        ) : null}

        {error ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.danger,
                borderRadius: theme.radii.input,
              },
              theme.shadows.floating,
            ]}
          >
            <Text
              style={[styles.errorText, { color: theme.colors.dangerText }]}
              numberOfLines={2}
            >
              {error}
            </Text>
            <Pressable
              style={[
                styles.retryBtn,
                {
                  backgroundColor: theme.colors.dangerSoft,
                  borderRadius: theme.radii.pill,
                },
              ]}
              onPress={fetchNearbyEvents}
            >
              <Text style={[styles.retryText, { color: theme.colors.dangerText }]}>Riprova</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* ZONA POLLICE (in basso, sopra la tab bar): filtri + GPS + carosello */}
      <View style={styles.bottomOverlay}>
        <View style={styles.thumbControlsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollContent}
            style={styles.filterScroll}
          >
            <Pressable
              style={[
                styles.thumbChip,
                {
                  backgroundColor: isForYouActive
                    ? theme.colors.accentLive
                    : theme.colors.overlaySurface,
                  borderColor: isForYouActive ? theme.colors.accentLive : theme.colors.border,
                  borderRadius: theme.radii.pill,
                },
                theme.shadows.floating,
              ]}
              onPress={() => {
                setCategoryShortcut(null);
                setIncludeAll(false);
              }}
            >
              <Text
                style={[
                  styles.thumbChipText,
                  {
                    color: isForYouActive
                      ? theme.colors.accentLiveText
                      : theme.colors.textPrimary,
                  },
                ]}
              >
                Per te
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.thumbChip,
                {
                  backgroundColor: isAllActive
                    ? theme.colors.accentLive
                    : theme.colors.overlaySurface,
                  borderColor: isAllActive ? theme.colors.accentLive : theme.colors.border,
                  borderRadius: theme.radii.pill,
                },
                theme.shadows.floating,
              ]}
              onPress={() => {
                setCategoryShortcut(null);
                setIncludeAll(true);
              }}
            >
              <Text
                style={[
                  styles.thumbChipText,
                  {
                    color: isAllActive
                      ? theme.colors.accentLiveText
                      : theme.colors.textPrimary,
                  },
                ]}
              >
                Tutti
              </Text>
            </Pressable>

            {EVENT_CATEGORIES.map((cat) => {
              const meta = getCategoryMeta(cat, mode);
              const active = categoryShortcut === cat;
              return (
                <Pressable
                  key={cat}
                  style={[
                    styles.thumbChip,
                    {
                      backgroundColor: active ? meta.color : theme.colors.overlaySurface,
                      borderColor: active ? meta.color : theme.colors.border,
                      borderRadius: theme.radii.pill,
                    },
                    theme.shadows.floating,
                  ]}
                  onPress={() => {
                    setCategoryShortcut((prev) => (prev === cat ? null : cat));
                  }}
                >
                  <Text style={styles.thumbChipEmoji}>{meta.emoji}</Text>
                  <Text
                    style={[
                      styles.thumbChipText,
                      {
                        color: active
                          ? mode === 'night'
                            ? '#0B0D10'
                            : '#FFFFFF'
                          : theme.colors.textPrimary,
                      },
                    ]}
                  >
                    {meta.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={requestGpsLocation}
            accessibilityLabel="Ricentra sulla mia posizione GPS"
            style={[
              styles.gpsFab,
              {
                backgroundColor: theme.colors.overlaySurface,
                borderColor:
                  locationMode === 'gps' ? theme.colors.accentLive : theme.colors.border,
                borderRadius: theme.radii.pill,
              },
              theme.shadows.floating,
            ]}
          >
            <Ionicons
              name="locate"
              size={20}
              color={
                locationMode === 'gps' ? theme.colors.accentLive : theme.colors.textPrimary
              }
            />
          </Pressable>
        </View>

        {visibleEvents.length === 0 && !loading ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.colors.overlaySurface,
                borderColor: theme.colors.border,
                borderRadius: theme.radii.card,
              },
              theme.shadows.floating,
            ]}
          >
            <View
              style={[
                styles.emptyIconWrap,
                { backgroundColor: theme.colors.surfaceElevated },
              ]}
            >
              <Ionicons name="compass-outline" size={22} color={theme.colors.accentLive} />
            </View>
            <View style={styles.emptyTextWrap}>
              <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
                Nessun luogo nel raggio di 5 km
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}>
                Prova "Tutti" o ricentra la mappa su Catania.
              </Text>
            </View>
            <Pressable
              style={[
                styles.emptyBtn,
                {
                  backgroundColor: theme.colors.accentLive,
                  borderRadius: theme.radii.pill,
                },
              ]}
              onPress={() => {
                setCategoryShortcut(null);
                setIncludeAll(true);
                setCoords(CATANIA_CENTER);
                setLocationMode('catania');
                moveCameraTo(CATANIA_CENTER.latitude, CATANIA_CENTER.longitude);
              }}
            >
              <Text style={[styles.emptyBtnText, { color: theme.colors.accentLiveText }]}>
                Catania
              </Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={visibleEvents}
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
              const meta = getCategoryMeta(item.category, mode);
              const isSelected = item.id === selectedEventId;
              const isDay = mode === 'day';

              return (
                <Pressable
                  style={[
                    styles.eventCard,
                    {
                      width: cardWidth,
                      height: theme.density.carouselCardHeight,
                      backgroundColor: isSelected
                        ? isDay
                          ? theme.colors.surface
                          : theme.colors.surfaceElevated
                        : theme.colors.overlaySurface,
                      borderColor: isSelected ? theme.colors.borderFocus : theme.colors.border,
                      borderWidth: isSelected ? 1.5 : 1,
                      borderRadius: theme.radii.card,
                    },
                    theme.shadows.floating,
                  ]}
                  onPress={() => handleCardPress(item, index)}
                >
                  <View style={styles.cardTopRow}>
                    <View
                      style={[
                        styles.categoryBadge,
                        {
                          backgroundColor: meta.badgeBg,
                          borderRadius: theme.radii.pill,
                        },
                      ]}
                    >
                      <Text style={styles.categoryEmoji}>{meta.emoji}</Text>
                      <Text style={[styles.categoryLabel, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>

                    {item.distanceMeters !== undefined ? (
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
                        <Text style={[styles.distanceText, { color: theme.colors.textSecondary }]}>
                          {formatDistance(item.distanceMeters)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text
                    style={[styles.cardTitle, { color: theme.colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>

                  <Text
                    style={[styles.cardVenue, { color: theme.colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.source === 'osm' ? (item.address ?? 'Catania') : item.venueName}
                  </Text>

                  {theme.density.cardDescriptionLines > 0 ? (
                    <Text
                      style={[styles.cardDescription, { color: theme.colors.textMuted }]}
                      numberOfLines={theme.density.cardDescriptionLines}
                    >
                      {item.description}
                    </Text>
                  ) : null}

                  <View style={styles.cardFooterRow}>
                    <Text
                      style={[styles.cardTime, { color: theme.colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {item.source === 'osm'
                        ? (item.openingHours ?? 'Orari non indicati')
                        : formatEventStartShort(item.startAt)}
                    </Text>

                    <Pressable
                      style={[
                        styles.detailCta,
                        {
                          backgroundColor: meta.badgeBg,
                          borderRadius: theme.radii.pill,
                        },
                      ]}
                      onPress={() => navigation.navigate('EventDetail', { event: item })}
                    >
                      <Text style={[styles.detailCtaText, { color: meta.color }]}>Dettagli</Text>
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
  },
  topOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    gap: 8,
  },
  topContextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderWidth: 1,
  },
  contextPillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  contextCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  topRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
  },
  xpPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  modeToggleBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modeToggleEmoji: {
    fontSize: 16,
  },
  loadingPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bottomOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    gap: 10,
  },
  thumbControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
    gap: 8,
  },
  filterScroll: {
    flex: 1,
  },
  filterScrollContent: {
    paddingLeft: 16,
    paddingRight: 4,
    gap: 8,
    alignItems: 'center',
  },
  thumbChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderWidth: 1,
  },
  thumbChipEmoji: {
    fontSize: 12,
  },
  thumbChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  gpsFab: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  carouselContent: {
    paddingHorizontal: CAROUSEL_HORIZONTAL_PADDING,
  },
  eventCard: {
    padding: 13,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  categoryEmoji: {
    fontSize: 11,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  distancePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardVenue: {
    fontSize: 12,
    fontWeight: '500',
  },
  cardDescription: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  cardTime: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  detailCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  detailCtaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    marginHorizontal: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTextWrap: {
    flex: 1,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  emptySubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  emptyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  emptyBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
