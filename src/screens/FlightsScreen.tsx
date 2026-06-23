import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthModal } from '../components/AuthModal';
import { FlightDetailModal } from '../components/FlightDetailModal';
import { useAuth } from '../context/AuthContext';
import {
  fetchFlightDetailFromSupabase,
  fetchPdxFlightsFromSupabase,
  filterFlights,
} from '../services/flightsService';
import { isFlightSaved, saveFlight } from '../services/savedFlightsService';
import { FlightDetail, FlightItem, FlightTab } from '../types/flight';
import { colors } from '../theme/colors';

function getStatusColor(statusColor: string) {
  switch (statusColor) {
    case 'green':
      return colors.green;
    case 'yellow':
      return colors.delayed;
    case 'red':
      return colors.red;
    default:
      return colors.teal;
  }
}

export function FlightsScreen() {
  const { user } = useAuth();
  const [selectedTab, setSelectedTab] = useState<FlightTab>('Departures');
  const [flights, setFlights] = useState<FlightItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFlight, setSelectedFlight] = useState<FlightItem | null>(null);
  const [flightDetail, setFlightDetail] = useState<FlightDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isFlightSavedState, setIsFlightSavedState] = useState(false);
  const [isSavingFlight, setIsSavingFlight] = useState(false);
  const [saveFlightMessage, setSaveFlightMessage] = useState<string | null>(null);
  const [isAuthVisible, setIsAuthVisible] = useState(false);
  const loadFlights = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const data = await fetchPdxFlightsFromSupabase(selectedTab, { refresh: isRefresh });
        setFlights(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load flights.');
        if (!isRefresh) {
          setFlights([]);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [selectedTab],
  );

  useEffect(() => {
    loadFlights();
  }, [loadFlights]);

  const displayedFlights = useMemo(
    () => filterFlights(flights, searchQuery),
    [flights, searchQuery],
  );

  const loadFlightDetail = useCallback(async (flight: FlightItem) => {
    setSelectedFlight(flight);
    setFlightDetail(null);
    setDetailError(null);
    setIsDetailLoading(true);

    try {
      const detail = await fetchFlightDetailFromSupabase(flight.detailUrl);
      setFlightDetail(detail);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Could not load flight details.');
    } finally {
      setIsDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !selectedFlight) {
      setIsFlightSavedState(false);
      return;
    }

    void isFlightSaved(user.id, selectedFlight.detailUrl).then(setIsFlightSavedState);
  }, [user, selectedFlight]);

  const handleSaveFlight = useCallback(async () => {
    if (!selectedFlight) return;

    if (!user) {
      setIsAuthVisible(true);
      return;
    }

    if (isFlightSavedState) return;

    setIsSavingFlight(true);
    setSaveFlightMessage(null);

    try {
      const label = flightDetail
        ? `${flightDetail.departure.code} → ${flightDetail.arrival.code}`
        : null;
      await saveFlight(user.id, selectedFlight.detailUrl, selectedFlight.code, label);
      setIsFlightSavedState(true);
      setSaveFlightMessage('Flight saved to your profile.');
    } catch (err) {
      setSaveFlightMessage(err instanceof Error ? err.message : 'Could not save flight.');
    } finally {
      setIsSavingFlight(false);
    }
  }, [flightDetail, isFlightSavedState, selectedFlight, user]);

  const closeFlightDetail = useCallback(() => {
    setSelectedFlight(null);
    setFlightDetail(null);
    setDetailError(null);
    setIsDetailLoading(false);
    setIsFlightSavedState(false);
    setSaveFlightMessage(null);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.title}>Flights</Text>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search flight or city..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>

        <View style={styles.tabToggle}>
          <Pressable
            style={[styles.tabButton, selectedTab === 'Departures' && styles.tabButtonActive]}
            onPress={() => setSelectedTab('Departures')}
          >
            <Text
              style={[styles.tabButtonText, selectedTab === 'Departures' && styles.tabButtonTextActive]}
            >
              Departures
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabButton, selectedTab === 'Arrivals' && styles.tabButtonActive]}
            onPress={() => setSelectedTab('Arrivals')}
          >
            <Text
              style={[styles.tabButtonText, selectedTab === 'Arrivals' && styles.tabButtonTextActive]}
            >
              Arrivals
            </Text>
          </Pressable>
        </View>

        {isLoading && flights.length === 0 ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.teal} />
            <Text style={styles.stateText}>Loading PDX flights...</Text>
          </View>
        ) : error && flights.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={styles.errorTitle}>Could not load flights</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => loadFlights()}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            style={styles.flightList}
            contentContainerStyle={styles.flightListContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => loadFlights(true)}
                tintColor={colors.teal}
              />
            }
          >
            {error ? (
              <Pressable style={styles.refreshErrorBanner} onPress={() => loadFlights(true)}>
                <Text style={styles.refreshErrorText}>{error}</Text>
                <Text style={styles.refreshErrorAction}>Tap to retry</Text>
              </Pressable>
            ) : null}
            {displayedFlights.length === 0 ? (
              <View style={styles.centerState}>
                <Text style={styles.errorTitle}>No flights found</Text>
                <Text style={styles.stateText}>
                  {searchQuery
                    ? 'Try a different search.'
                    : `No ${selectedTab.toLowerCase()} loaded yet. Pull to refresh to fetch live data.`}
                </Text>
              </View>
            ) : (
              displayedFlights.map((flight, index) => (
                <Pressable
                  key={flight.id}
                  style={({ pressed }) => [
                    styles.flightRow,
                    index < displayedFlights.length - 1 && styles.flightRowBorder,
                    pressed && styles.flightRowPressed,
                  ]}
                  onPress={() => loadFlightDetail(flight)}
                >
                  <View style={styles.timeColumn}>
                    <Text style={styles.flightTime}>{flight.time}</Text>
                    <Text style={styles.flightCode}>{flight.code}</Text>
                  </View>

                  <View style={styles.destinationColumn}>
                    <Text style={styles.cityName}>{flight.city}</Text>
                    <Text style={styles.airlineInfo}>
                      {flight.airline} · {flight.airportCode}
                    </Text>
                  </View>

                  <View style={styles.statusColumn}>
                    <Text style={[styles.statusText, { color: getStatusColor(flight.statusColor) }]}>
                      {flight.status}
                    </Text>
                    <Text style={styles.gateText}>{flight.gate}</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} style={styles.chevron} />
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>
        )}
      </View>

      <FlightDetailModal
        visible={selectedFlight !== null}
        flightCode={selectedFlight?.code ?? ''}
        detail={flightDetail}
        isLoading={isDetailLoading}
        error={detailError}
        onClose={closeFlightDetail}
        onRetry={() => {
          if (selectedFlight) {
            loadFlightDetail(selectedFlight);
          }
        }}
        canSaveFlight
        isFlightSaved={isFlightSavedState}
        isSavingFlight={isSavingFlight}
        saveFlightMessage={saveFlightMessage}
        onSaveFlight={() => {
          void handleSaveFlight();
        }}
      />

      <AuthModal
        visible={isAuthVisible}
        onClose={() => setIsAuthVisible(false)}
        onSuccess={() => {
          setIsAuthVisible(false);
          void handleSaveFlight();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.searchBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: 4,
  },
  tabToggle: {
    flexDirection: 'row',
    backgroundColor: colors.searchBg,
    borderRadius: 12,
    padding: 4,
    marginBottom: 8,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabButtonTextActive: {
    color: colors.textPrimary,
  },
  flightList: {
    flex: 1,
  },
  flightListContent: {
    paddingBottom: 24,
  },
  refreshErrorBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  refreshErrorText: {
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  refreshErrorAction: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.teal,
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.navy,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
  flightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  flightRowPressed: {
    opacity: 0.7,
  },
  flightRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  timeColumn: {
    width: 72,
  },
  flightTime: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  flightCode: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  destinationColumn: {
    flex: 1,
    paddingHorizontal: 8,
  },
  cityName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  airlineInfo: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  statusColumn: {
    alignItems: 'flex-end',
    minWidth: 72,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  gateText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  chevron: {
    marginTop: 4,
  },
});
