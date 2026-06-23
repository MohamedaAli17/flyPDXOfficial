import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddFlightModal } from '../components/AddFlightModal';
import { AuthModal } from '../components/AuthModal';
import { FlightDetailModal } from '../components/FlightDetailModal';
import { useAuth } from '../context/AuthContext';
import { RootTabParamList } from '../navigation/TabNavigator';
import { fetchConcessions } from '../services/concessionsService';
import { fetchFlightDetailFromSupabase } from '../services/flightsService';
import {
  fetchProfile,
  getProfileInitials,
} from '../services/profileService';
import {
  fetchSecurityWaitTimes,
  getFeaturedSecurityWait,
} from '../services/securityWaitService';
import { fetchPdxWeather } from '../services/weatherService';
import {
  createTrackedFlightFromItem,
  getTrackedFlight,
  setTrackedFlight,
} from '../services/trackedFlightService';
import { isFlightSaved, saveFlight } from '../services/savedFlightsService';
import { ConcessionItem } from '../types/concession';
import { FlightDetail, FlightItem, FlightTab } from '../types/flight';
import { Profile, TrackedFlight } from '../types/user';
import { colors } from '../theme/colors';

const PDX_PARKING_URL = 'https://flypdx.com/Parking';

const quickActions: Array<{
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  bgColor: string;
  customLabel?: string;
}> = [
  { label: 'Map', icon: 'location' as const, iconColor: colors.teal, bgColor: colors.tealLight },
  { label: 'Security', icon: 'shield-checkmark' as const, iconColor: colors.purple, bgColor: colors.purpleLight },
  { label: 'Parking', icon: 'ellipse', iconColor: colors.pink, bgColor: colors.pinkLight, customLabel: 'P' },
  { label: 'Dine', icon: 'cafe' as const, iconColor: colors.orange, bgColor: colors.orangeLight },
];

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

function getStatusBadgeStyle(statusColor: string) {
  const color = getStatusColor(statusColor);
  return {
    backgroundColor: `${color}20`,
    dotColor: color,
    textColor: statusColor === 'green' ? colors.greenDark : color,
  };
}

function formatCity(airport: { city: string; state?: string }) {
  return airport.state ? `${airport.city}, ${airport.state}` : airport.city;
}

function formatShortTime(time?: string) {
  if (!time) return '—';
  return time.replace(/\s(PDT|PST)\b/, '').trim();
}

function getCountdownLabel(scheduledAt: string, tab: FlightTab) {
  const diffMs = new Date(scheduledAt).getTime() - Date.now();
  const prefix = tab === 'Departures' ? 'Boards' : 'Arrives';

  if (diffMs <= 0) {
    return tab === 'Departures' ? 'Boarding now' : 'Arriving now';
  }

  const minutes = Math.round(diffMs / 60000);
  if (minutes < 60) {
    return `${prefix} in ${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${prefix} in ${hours}h ${remainingMinutes}m`;
}

function getHomeStatusLabel(detail: FlightDetail) {
  if (detail.statusDescription && /delay/i.test(detail.statusDescription)) {
    return detail.statusDescription;
  }
  if (detail.status === 'Scheduled') {
    return 'On time';
  }
  return detail.status;
}

function getPdxGreeting(date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      hour: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .find((part) => part.type === 'hour')?.value ?? '0',
  );

  if (hour >= 5 && hour < 12) return 'Good morning,';
  if (hour >= 12 && hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

export function HomeScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [trackedFlight, setTrackedFlightState] = useState<TrackedFlight | null>(null);
  const [flightDetail, setFlightDetail] = useState<FlightDetail | null>(null);
  const [featuredSpots, setFeaturedSpots] = useState<ConcessionItem[]>([]);
  const [securityWaitLabel, setSecurityWaitLabel] = useState('—');
  const [securityCheckpoint, setSecurityCheckpoint] = useState('Loading...');
  const [securityStatus, setSecurityStatus] = useState('Checking wait times');
  const [weatherLabel, setWeatherLabel] = useState('—');
  const [weatherSubtitle, setWeatherSubtitle] = useState('Loading weather...');
  const [isCardLoading, setIsCardLoading] = useState(true);
  const [cardError, setCardError] = useState<string | null>(null);
  const [isAddFlightVisible, setIsAddFlightVisible] = useState(false);
  const [isDetailVisible, setIsDetailVisible] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isFlightSavedState, setIsFlightSavedState] = useState(false);
  const [isSavingFlight, setIsSavingFlight] = useState(false);
  const [saveFlightMessage, setSaveFlightMessage] = useState<string | null>(null);
  const [isAuthVisible, setIsAuthVisible] = useState(false);

  const loadHomeData = useCallback(async () => {
    setIsCardLoading(true);
    setCardError(null);

    try {
      if (user) {
        const nextProfile = await fetchProfile(user.id);
        setProfile(nextProfile);
      } else {
        setProfile(null);
      }

      const saved = await getTrackedFlight(user?.id);
      setTrackedFlightState(saved);

      if (!saved) {
        setFlightDetail(null);
      } else {
        const detail = await fetchFlightDetailFromSupabase(saved.detailUrl);
        setFlightDetail(detail);
      }

      const [securityTimes, concessions, weather] = await Promise.all([
        fetchSecurityWaitTimes().catch(() => []),
        fetchConcessions().catch(() => []),
        fetchPdxWeather().catch(() => ({
          tempF: 0,
          feelsLikeF: 0,
          condition: 'Unavailable',
          label: '—',
          subtitle: 'Weather unavailable',
        })),
      ]);

      const featured = getFeaturedSecurityWait(securityTimes);
      setSecurityWaitLabel(featured.waitMinutes == null ? '—' : `${featured.waitMinutes} min`);
      setSecurityCheckpoint(featured.checkpointName);
      setSecurityStatus(featured.statusLabel ?? 'Updated recently');
      setWeatherLabel(weather.label);
      setWeatherSubtitle(weather.subtitle);
      setFeaturedSpots(concessions.slice(0, 3));
    } catch (err) {
      setCardError(err instanceof Error ? err.message : 'Could not load tracked flight.');
      setFlightDetail(null);
    } finally {
      setIsCardLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadHomeData();
    }, [loadHomeData]),
  );

  const handleSelectFlight = useCallback(async (flight: FlightItem, tab: FlightTab) => {
    const nextTracked = createTrackedFlightFromItem(flight, tab);
    await setTrackedFlight(nextTracked, user?.id);
    setTrackedFlightState(nextTracked);
    setIsAddFlightVisible(false);
    await loadHomeData();
  }, [loadHomeData, user?.id]);

  const openFlightDetail = useCallback(async () => {
    if (!trackedFlight) return;

    setIsDetailVisible(true);
    setDetailError(null);
    setIsDetailLoading(true);

    try {
      const detail = await fetchFlightDetailFromSupabase(trackedFlight.detailUrl);
      setFlightDetail(detail);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Could not load flight details.');
    } finally {
      setIsDetailLoading(false);
    }
  }, [trackedFlight]);

  useEffect(() => {
    if (!user || !trackedFlight || !isDetailVisible) {
      if (!isDetailVisible) {
        setIsFlightSavedState(false);
      }
      return;
    }

    void isFlightSaved(user.id, trackedFlight.detailUrl).then(setIsFlightSavedState);
  }, [user, trackedFlight, isDetailVisible]);

  const handleSaveFlight = useCallback(async () => {
    if (!trackedFlight) return;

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
      await saveFlight(user.id, trackedFlight.detailUrl, trackedFlight.code, label);
      setIsFlightSavedState(true);
      setSaveFlightMessage('Flight saved to your profile.');
    } catch (err) {
      setSaveFlightMessage(err instanceof Error ? err.message : 'Could not save flight.');
    } finally {
      setIsSavingFlight(false);
    }
  }, [flightDetail, isFlightSavedState, trackedFlight, user]);

  const handleQuickAction = useCallback(
    (label: string) => {
      switch (label) {
        case 'Map':
          navigation.navigate('Map');
          break;
        case 'Security':
          navigation.navigate('Profile', { openPanel: 'security' });
          break;
        case 'Parking':
          void Linking.openURL(PDX_PARKING_URL);
          break;
        case 'Dine':
          navigation.navigate('Dine');
          break;
      }
    },
    [navigation],
  );

  const statusBadge = flightDetail ? getStatusBadgeStyle(flightDetail.statusColor) : null;
  const isDeparture = trackedFlight?.tab === 'Departures';
  const pdxSide = flightDetail ? (isDeparture ? flightDetail.departure : flightDetail.arrival) : null;
  const otherSide = flightDetail ? (isDeparture ? flightDetail.arrival : flightDetail.departure) : null;
  const greetingLine = getPdxGreeting();
  const greetingName = profile?.displayName?.split(' ')[0] ?? 'Traveler';
  const profileInitials = profile ? getProfileInitials(profile.displayName) : greetingName.slice(0, 2).toUpperCase();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.greetingBlock}>
            <Text style={styles.goodMorning}>{greetingLine}</Text>
            <Text style={styles.greetingName}>{greetingName} 👋</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{profileInitials}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            if (trackedFlight && flightDetail) {
              void openFlightDetail();
            } else {
              setIsAddFlightVisible(true);
            }
          }}
        >
          <LinearGradient
            colors={[colors.cardGradientStart, colors.cardGradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.flightCard}
          >
            {isCardLoading ? (
              <View style={styles.cardLoadingState}>
                <ActivityIndicator size="small" color={colors.white} />
                <Text style={styles.cardLoadingText}>Loading your flight...</Text>
              </View>
            ) : !trackedFlight || !flightDetail ? (
              <>
                <View style={styles.flightCardHeader}>
                  <View style={styles.airlineRow}>
                    <View style={styles.airlineBadge}>
                      <Ionicons name="airplane" size={12} color={colors.white} />
                    </View>
                    <Text style={styles.flightCode}>Track a flight</Text>
                  </View>
                </View>

                <View style={styles.emptyRouteBlock}>
                  <Text style={styles.emptyTitle}>No flight tracked yet</Text>
                  <Text style={styles.emptySubtitle}>
                    Add a PDX departure or arrival to see gate, status, and boarding info here.
                  </Text>
                </View>

                <View style={styles.detailsRow}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>GATE</Text>
                    <Text style={styles.detailValue}>—</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>BOARDS</Text>
                    <Text style={styles.detailValue}>—</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>SEAT</Text>
                    <Text style={styles.detailValue}>—</Text>
                  </View>
                </View>

                <View style={styles.flightCardFooter}>
                  <Text style={styles.boardsInText}>Tap to add a flight</Text>
                  <View style={styles.boardingPassRow}>
                    <Text style={styles.boardingPassText}>Add flight</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.white} />
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={styles.flightCardHeader}>
                  <View style={styles.airlineRow}>
                    <View style={styles.airlineBadge}>
                      <Text style={styles.airlineBadgeText}>{trackedFlight.airlineCode}</Text>
                    </View>
                    <Text style={styles.flightCode}>{trackedFlight.code}</Text>
                  </View>
                  {statusBadge ? (
                    <View style={[styles.onTimeBadge, { backgroundColor: statusBadge.backgroundColor }]}>
                      <View style={[styles.onTimeDot, { backgroundColor: statusBadge.dotColor }]} />
                      <Text style={[styles.onTimeText, { color: statusBadge.textColor }]}>
                        {getHomeStatusLabel(flightDetail)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.routeRow}>
                  <View style={styles.airportBlock}>
                    <Text style={styles.airportCode}>{isDeparture ? pdxSide?.code : otherSide?.code}</Text>
                    <Text style={styles.cityName}>
                      {isDeparture
                        ? formatCity(flightDetail.departure)
                        : otherSide
                          ? formatCity(otherSide)
                          : '—'}
                    </Text>
                  </View>

                  <View style={styles.routeMiddle}>
                    <View style={styles.routeLine} />
                    <View style={styles.planeCircle}>
                      <Ionicons name="airplane" size={14} color={colors.white} />
                    </View>
                    <View style={styles.routeLine} />
                  </View>

                  <View style={[styles.airportBlock, styles.airportBlockRight]}>
                    <Text style={styles.airportCode}>{isDeparture ? otherSide?.code : pdxSide?.code}</Text>
                    <Text style={styles.cityName}>
                      {isDeparture
                        ? otherSide
                          ? formatCity(otherSide)
                          : '—'
                        : formatCity(flightDetail.arrival)}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailsRow}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>GATE</Text>
                    <Text style={styles.detailValue}>{pdxSide?.gate ?? '—'}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>{isDeparture ? 'BOARDS' : 'ARRIVES'}</Text>
                    <Text style={styles.detailValue}>{formatShortTime(pdxSide?.scheduledTime)}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>SEAT</Text>
                    <Text style={styles.detailValue}>—</Text>
                  </View>
                </View>

                <View style={styles.flightCardFooter}>
                  <Text style={styles.boardsInText}>
                    {getCountdownLabel(trackedFlight.scheduledAt, trackedFlight.tab)}
                  </Text>
                  <Pressable
                    style={styles.boardingPassRow}
                    onPress={() => setIsAddFlightVisible(true)}
                  >
                    <Text style={styles.boardingPassText}>Change flight</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.white} />
                  </Pressable>
                </View>
              </>
            )}

            {cardError ? <Text style={styles.cardErrorText}>{cardError}</Text> : null}
          </LinearGradient>
        </Pressable>

        <View style={styles.quickActionsRow}>
          {quickActions.map((action) => (
            <Pressable
              key={action.label}
              style={styles.quickActionCard}
              onPress={() => handleQuickAction(action.label)}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: action.bgColor }]}>
                {action.customLabel ? (
                  <Text style={[styles.quickActionCustomIcon, { color: action.iconColor }]}>
                    {action.customLabel}
                  </Text>
                ) : (
                  <Ionicons name={action.icon} size={22} color={action.iconColor} />
                )}
              </View>
              <Text style={styles.quickActionLabel}>{action.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.statusRow}>
          <View style={styles.statusCard}>
            <Text style={styles.statusCardLabel}>Security wait</Text>
            <Text style={styles.securityWaitValue}>{securityWaitLabel}</Text>
            <Text style={styles.statusCardSub}>{securityCheckpoint}</Text>
            <Text style={styles.statusCardMeta}>{securityStatus}</Text>
          </View>
          <View style={styles.statusCard}>
            <Text style={styles.statusCardLabel}>Portland · now</Text>
            <Text style={styles.weatherValue}>{weatherLabel}</Text>
            <Text style={styles.statusCardSub}>{weatherSubtitle}</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Find your plate</Text>
          <Pressable onPress={() => navigation.navigate('Dine')}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.plateCardsRow}
        >
          {featuredSpots.length === 0 ? (
            <View style={styles.plateCard}>
              <View style={[styles.plateImage, { backgroundColor: colors.tealLight }]}>
                <View style={[styles.plateTag, { backgroundColor: colors.teal }]}>
                  <Text style={styles.plateTagText}>DINE</Text>
                </View>
              </View>
              <Text style={styles.plateName}>Explore concessions</Text>
              <Text style={styles.plateLocation}>Open the Dine tab to browse PDX spots</Text>
            </View>
          ) : (
            featuredSpots.map((item) => (
              <View key={item.id} style={styles.plateCard}>
                <View style={[styles.plateImage, { backgroundColor: item.tagColor }]}>
                  <View style={[styles.plateTag, { backgroundColor: colors.navy }]}>
                    <Text style={styles.plateTagText}>{item.tag}</Text>
                  </View>
                </View>
                <Text style={styles.plateName}>{item.name}</Text>
                <Text style={styles.plateLocation}>{item.categoryLabel}</Text>
              </View>
            ))
          )}
        </ScrollView>
      </ScrollView>

      <AddFlightModal
        visible={isAddFlightVisible}
        onClose={() => setIsAddFlightVisible(false)}
        onSelectFlight={(flight, tab) => {
          void handleSelectFlight(flight, tab);
        }}
      />

      <FlightDetailModal
        visible={isDetailVisible}
        flightCode={trackedFlight?.code ?? ''}
        detail={flightDetail}
        isLoading={isDetailLoading}
        error={detailError}
        onClose={() => {
          setIsDetailVisible(false);
          setSaveFlightMessage(null);
        }}
        onRetry={() => {
          void openFlightDetail();
        }}
        canSaveFlight={Boolean(trackedFlight)}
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
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  greetingBlock: {
    flex: 1,
  },
  goodMorning: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  greetingName: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  flightCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  cardLoadingState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  cardLoadingText: {
    fontSize: 14,
    color: colors.white,
  },
  cardErrorText: {
    marginTop: 12,
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  flightCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  airlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  airlineBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  airlineBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },
  flightCode: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
  onTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  onTimeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  onTimeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.greenDark,
  },
  emptyRouteBlock: {
    alignItems: 'center',
    paddingVertical: 18,
    marginBottom: 18,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  airportBlock: {
    flex: 1,
  },
  airportBlockRight: {
    alignItems: 'flex-end',
  },
  airportCode: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: -0.5,
  },
  cityName: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  routeMiddle: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 80,
    paddingHorizontal: 4,
  },
  routeLine: {
    flex: 1,
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  planeCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  flightCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.15)',
    marginHorizontal: -18,
    marginBottom: -18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  boardsInText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.white,
  },
  boardingPassRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  boardingPassText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.white,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  quickActionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickActionCustomIcon: {
    fontSize: 18,
    fontWeight: '700',
  },
  quickActionLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  statusCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  statusCardLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  securityWaitValue: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.green,
    marginBottom: 2,
  },
  weatherValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  statusCardSub: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  statusCardMeta: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.teal,
  },
  plateCardsRow: {
    gap: 12,
    paddingRight: 4,
  },
  plateCard: {
    width: 160,
    backgroundColor: colors.white,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  plateImage: {
    height: 90,
    justifyContent: 'flex-end',
    padding: 8,
  },
  plateTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  plateTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.white,
  },
  plateName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  plateLocation: {
    fontSize: 12,
    color: colors.textSecondary,
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 2,
  },
});
