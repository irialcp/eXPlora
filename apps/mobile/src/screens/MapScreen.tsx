import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { EventDTO, NearbyEventsResponse } from '@explora/shared';
import { apiRequest } from '../config/api';
import { useAuth } from '../context/AuthContext';
import type { RootStackParamList } from '../navigation/types';
import { CATEGORY_META, formatDistance, formatEventTimeRange } from '../utils/categories';

const CATANIA_CENTER = {
  latitude: 37.5024,
  longitude: 15.087,
};

const DEFAULT_DELTA = {
  latitudeDelta: 0.035,
  longitudeDelta: 0.035,
};

type NavProp = NativeStackNavigationProp<RootStackParamList, 'MainTabs'>;

export function MapScreen() {
  const navigation = useNavigation<NavProp>();
  const { token, user } = useAuth();
  const mapRef = useRef<MapView | null>(null);
  const listRef = useRef<FlatList<EventDTO> | null>(null);

  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>(CATANIA_CENTER);
  const [locationLabel, setLocationLabel] = useState<string>('Centro Catania (predefinito)');
  const [includeAll, setIncludeAll] = useState(false);
  const [events, setEvents] = useState<EventDTO[]>([]);
  const [filteredByPrefs, setFilteredByPrefs] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const moveCameraTo = useCallback((lat: number, lng: number) => {
    const region: Region = {
      latitude: lat,
      longitude: lng,
      ...DEFAULT_DELTA,
    };
    mapRef.current?.animateToRegion(region, 450);
  }, []);

  const requestGpsLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setCoords(CATANIA_CENTER);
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
      setLocationLabel('Posizione attuale');
      moveCameraTo(next.latitude, next.longitude);
    } catch {
      setCoords(CATANIA_CENTER);
      setLocationLabel('Centro Catania (fallback)');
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

  const handleSelectMarker = (event: EventDTO, index: number) => {
    setSelectedEventId(event.id);
    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
  };

  const hasSavedPreferences = (user?.preferences.categories.length ?? 0) > 0;

  return (
    <SafeAreaView style={styles.container}>
      {/* Barra superiore controlli */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.headerTitle}>Eventi vicini</Text>
            <Text style={styles.headerSubtitle}>
              {locationLabel} · {events.length} trovati
              {filteredByPrefs ? ' (filtrati)' : ' (tutti)'}
            </Text>
          </View>

          <View style={styles.locationButtons}>
            <Pressable
              style={styles.smallPill}
              onPress={() => {
                setCoords(CATANIA_CENTER);
                setLocationLabel('Centro Catania');
                moveCameraTo(CATANIA_CENTER.latitude, CATANIA_CENTER.longitude);
              }}
            >
              <Text style={styles.smallPillText}>Catania</Text>
            </Pressable>
            <Pressable style={styles.smallPill} onPress={requestGpsLocation}>
              <Text style={styles.smallPillText}>GPS</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>
            {includeAll
              ? 'Mostra tutti gli eventi'
              : hasSavedPreferences
                ? 'Solo le mie preferenze'
                : 'Tutti (nessuna preferenza salvata)'}
          </Text>
          <View style={styles.switchWrap}>
            <Text style={styles.switchSideText}>{includeAll ? 'Tutti' : 'Preferiti'}</Text>
            <Switch
              value={includeAll}
              onValueChange={setIncludeAll}
              trackColor={{ false: '#D1D5DB', true: '#7C3AED' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
      </View>

      {/* Mappa interattiva */}
      <View style={styles.mapWrapper}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{
            latitude: coords.latitude,
            longitude: coords.longitude,
            ...DEFAULT_DELTA,
          }}
          showsUserLocation
        >
          {events.map((event, index) => {
            const [lng, lat] = event.location.coordinates;
            const meta = CATEGORY_META[event.category];
            return (
              <Marker
                key={event.id}
                coordinate={{ latitude: lat, longitude: lng }}
                pinColor={meta.color}
                title={event.title}
                description={`${meta.label} · ${event.venueName}`}
                onPress={() => handleSelectMarker(event, index)}
                onCalloutPress={() => navigation.navigate('EventDetail', { event })}
              />
            );
          })}
        </MapView>

        {loading ? (
          <View style={styles.loadingBadge}>
            <ActivityIndicator size="small" color="#111827" />
            <Text style={styles.loadingText}>Aggiorno...</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={fetchNearbyEvents}>
              <Text style={styles.retryText}>Riprova</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Lista card orizzontale in basso */}
      <View style={styles.bottomSheet}>
        {events.length === 0 && !loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nessun evento nel raggio di 5 km</Text>
            <Text style={styles.emptySubtitle}>
              Prova ad attivare "Tutti" o a centrare la mappa su Catania.
            </Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={events}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.cardList}
            onScrollToIndexFailed={() => undefined}
            renderItem={({ item }) => {
              const meta = CATEGORY_META[item.category];
              const isSelected = item.id === selectedEventId;
              return (
                <Pressable
                  style={[styles.eventCard, isSelected && styles.eventCardSelected]}
                  onPress={() => navigation.navigate('EventDetail', { event: item })}
                >
                  <View style={styles.cardTop}>
                    <View style={[styles.badge, { backgroundColor: meta.badgeBg }]}>
                      <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
                    </View>
                    {item.distanceMeters !== undefined ? (
                      <Text style={styles.distanceText}>
                        {formatDistance(item.distanceMeters)}
                      </Text>
                    ) : null}
                  </View>

                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.cardVenue} numberOfLines={1}>
                    {item.venueName}
                  </Text>
                  <Text style={styles.cardTime} numberOfLines={1}>
                    {formatEventTimeRange(item.startAt, item.endAt)}
                  </Text>
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  locationButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  smallPill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  smallPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  switchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchSideText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  loadingBadge: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  errorBanner: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: {
    color: '#991B1B',
    fontSize: 12,
    flex: 1,
    marginRight: 8,
  },
  retryText: {
    color: '#991B1B',
    fontWeight: '700',
    fontSize: 12,
  },
  bottomSheet: {
    backgroundColor: '#F9FAFB',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingVertical: 12,
  },
  cardList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  eventCard: {
    width: 260,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  eventCardSelected: {
    borderColor: '#111827',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  cardVenue: {
    fontSize: 13,
    color: '#4B5563',
    marginBottom: 4,
  },
  cardTime: {
    fontSize: 12,
    color: '#6B7280',
  },
  emptyCard: {
    marginHorizontal: 16,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6B7280',
  },
});
