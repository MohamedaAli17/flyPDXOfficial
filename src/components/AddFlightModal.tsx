import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchPdxFlightsFromSupabase, filterFlights } from '../services/flightsService';
import { FlightItem, FlightTab } from '../types/flight';
import { colors } from '../theme/colors';

type AddFlightModalProps = {
  visible: boolean;
  onClose: () => void;
  onSelectFlight: (flight: FlightItem, tab: FlightTab) => void;
};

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

export function AddFlightModal({ visible, onClose, onSelectFlight }: AddFlightModalProps) {
  const [selectedTab, setSelectedTab] = useState<FlightTab>('Departures');
  const [flights, setFlights] = useState<FlightItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFlights = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchPdxFlightsFromSupabase(selectedTab);
      setFlights(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load flights.');
      setFlights([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedTab]);

  useEffect(() => {
    if (visible) {
      loadFlights();
    } else {
      setSearchQuery('');
    }
  }, [visible, loadFlights]);

  const displayedFlights = useMemo(
    () => filterFlights(flights, searchQuery),
    [flights, searchQuery],
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable style={styles.closeButton} onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Track a Flight</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.content}>
          <Text style={styles.subtitle}>Choose a PDX flight to show on your home screen.</Text>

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

          {isLoading ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color={colors.teal} />
              <Text style={styles.stateText}>Loading PDX flights...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerState}>
              <Text style={styles.errorTitle}>Could not load flights</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable style={styles.retryButton} onPress={loadFlights}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView style={styles.flightList} showsVerticalScrollIndicator={false}>
              {displayedFlights.length === 0 ? (
                <View style={styles.centerState}>
                  <Text style={styles.errorTitle}>No flights found</Text>
                  <Text style={styles.stateText}>
                    {searchQuery ? 'Try a different search.' : `No ${selectedTab.toLowerCase()} right now.`}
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
                    onPress={() => onSelectFlight(flight, selectedTab)}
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
                    </View>
                  </Pressable>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.white,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 16,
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
  flightRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  flightRowPressed: {
    opacity: 0.7,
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
});
