import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  fetchTerminalPois,
  filterPoisBySearch,
  filterPoisByType,
  formatPoiSubtitle,
  getNearbyPois,
  getPoiIcon,
  MAP_FILTERS,
  MapFilter,
} from '../services/terminalPoisService';
import { getTrackedFlight } from '../services/trackedFlightService';
import { TerminalPoi } from '../types/user';
import { colors } from '../theme/colors';

export function MapScreen() {
  const { user } = useAuth();
  const [pois, setPois] = useState<TerminalPoi[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<MapFilter>('Gates');
  const [searchQuery, setSearchQuery] = useState('');
  const [trackedGate, setTrackedGate] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMapData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [nextPois, tracked] = await Promise.all([
        fetchTerminalPois(),
        getTrackedFlight(user?.id).catch(() => null),
      ]);

      setPois(nextPois);
      setTrackedGate(tracked?.code ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load terminal map.');
      setPois([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadMapData();
  }, [loadMapData]);

  const filteredPois = useMemo(() => {
    const byType = filterPoisByType(pois, selectedFilter);
    return filterPoisBySearch(byType, searchQuery);
  }, [pois, selectedFilter, searchQuery]);

  const nearbyPois = useMemo(() => getNearbyPois(pois, trackedGate), [pois, trackedGate]);
  const gatePois = useMemo(() => pois.filter((poi) => poi.type.toLowerCase() === 'gate'), [pois]);
  const highlightedGate = gatePois.find((poi) =>
    trackedGate ? poi.gate?.toUpperCase() === trackedGate.split(' ').pop()?.replace(/^D/i, 'D') : false,
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>terminal map</Text>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Find a gate, shop, or restroom..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {MAP_FILTERS.map((filter) => (
            <Pressable
              key={filter}
              style={[styles.filterPill, selectedFilter === filter && styles.filterPillActive]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text style={[styles.filterText, selectedFilter === filter && styles.filterTextActive]}>
                {filter}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={colors.teal} />
          </View>
        ) : error ? (
          <Pressable style={styles.errorBanner} onPress={() => void loadMapData()}>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.errorAction}>Tap to retry</Text>
          </Pressable>
        ) : (
          <>
            <View style={styles.mapContainer}>
              <View style={styles.mapGrid}>
                {Array.from({ length: 12 }).map((_, row) =>
                  Array.from({ length: 8 }).map((__, col) => (
                    <View key={`${row}-${col}`} style={styles.gridCell} />
                  )),
                )}
              </View>

              <View style={styles.mapContent}>
                {filteredPois.map((poi) => {
                  if (poi.mapX == null || poi.mapY == null) return null;

                  const isGate = poi.type.toLowerCase() === 'gate';
                  const isTrackedGate = highlightedGate?.id === poi.id;

                  return (
                    <View
                      key={poi.id}
                      style={[
                        isGate ? styles.gateBox : styles.poiMarker,
                        isTrackedGate && styles.yourGateBox,
                        {
                          left: `${poi.mapX}%`,
                          top: `${poi.mapY}%`,
                        },
                      ]}
                    >
                      {isGate ? (
                        <>
                          <Text style={[styles.gateLetter, isTrackedGate && styles.yourGateLetter]}>
                            {poi.gate?.replace(/^([A-Z]).*/, '$1') ?? poi.name.slice(0, 1)}
                          </Text>
                          {isTrackedGate ? <Text style={styles.yourGateLabel}>your gate</Text> : null}
                        </>
                      ) : (
                        <Text style={styles.poiMarkerText}>{getPoiIcon(poi).icon.slice(0, 1)}</Text>
                      )}
                    </View>
                  );
                })}

                {filteredPois.length === 0 ? (
                  <View style={styles.emptyMapState}>
                    <Text style={styles.emptyMapText}>No {selectedFilter.toLowerCase()} on the map yet</Text>
                  </View>
                ) : null}

                <View style={styles.youMarker}>
                  <View style={styles.youDot} />
                  <Text style={styles.youLabel}>You</Text>
                </View>
              </View>
            </View>

            <Text style={styles.sectionTitle}>
              {trackedGate ? `On the way to ${trackedGate}` : 'Explore the terminal'}
            </Text>

            {nearbyPois.length === 0 ? (
              <View style={styles.listCard}>
                <View style={[styles.listIconWrap, { backgroundColor: colors.tealLight }]}>
                  <Text style={styles.listIconEmoji}>📍</Text>
                </View>
                <View style={styles.listContent}>
                  <Text style={styles.listTitle}>Terminal points of interest</Text>
                  <Text style={styles.listSubtitle}>Seed terminal_pois in Supabase to populate this list</Text>
                </View>
              </View>
            ) : (
              nearbyPois.map((item) => {
                const icon = getPoiIcon(item);
                return (
                  <View key={item.id} style={styles.listCard}>
                    <View style={[styles.listIconWrap, { backgroundColor: icon.iconBg }]}>
                      {icon.iconType === 'text' ? (
                        <Text style={styles.wcText}>{icon.icon}</Text>
                      ) : (
                        <Text style={styles.listIconEmoji}>{icon.icon}</Text>
                      )}
                    </View>
                    <View style={styles.listContent}>
                      <Text style={styles.listTitle}>{item.name}</Text>
                      <Text style={styles.listSubtitle}>{formatPoiSubtitle(item)}</Text>
                    </View>
                    <Text style={styles.listTime}>nearby</Text>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 8,
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.searchBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    padding: 0,
  },
  filtersRow: {
    gap: 10,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: colors.white,
  },
  loadingState: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  errorText: {
    color: colors.red,
    fontSize: 14,
    marginBottom: 4,
  },
  errorAction: {
    color: colors.teal,
    fontSize: 13,
    fontWeight: '600',
  },
  mapContainer: {
    height: 220,
    borderRadius: 20,
    backgroundColor: colors.mapBg,
    overflow: 'hidden',
    marginBottom: 20,
  },
  mapGrid: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    flexWrap: 'wrap',
    opacity: 0.5,
  },
  gridCell: {
    width: '12.5%',
    height: '16.66%',
    borderWidth: 0.5,
    borderColor: colors.mapGrid,
  },
  mapContent: {
    flex: 1,
    position: 'relative',
  },
  gateBox: {
    position: 'absolute',
    backgroundColor: colors.white,
    borderRadius: 10,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
    transform: [{ translateX: -22 }, { translateY: -22 }],
  },
  poiMarker: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateX: -11 }, { translateY: -11 }],
  },
  poiMarkerText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.teal,
  },
  gateLetter: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.teal,
  },
  yourGateBox: {
    backgroundColor: colors.teal,
    minWidth: 72,
    minHeight: 72,
    borderRadius: 12,
    transform: [{ translateX: -36 }, { translateY: -36 }],
  },
  yourGateLetter: {
    color: colors.white,
  },
  yourGateLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: colors.white,
    marginTop: -2,
  },
  emptyMapState: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMapText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  youMarker: {
    position: 'absolute',
    bottom: 24,
    left: 28,
    alignItems: 'center',
  },
  youDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.pink,
    borderWidth: 2,
    borderColor: colors.white,
  },
  youLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.pink,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  listIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  wcText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.teal,
  },
  listIconEmoji: {
    fontSize: 18,
  },
  listContent: {
    flex: 1,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  listSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  listTime: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
