import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthModal } from '../components/AuthModal';
import { FlightDetailModal } from '../components/FlightDetailModal';
import { ProfileSheet } from '../components/ProfileSheet';
import { SecurityWaitPanel } from '../components/SecurityWaitPanel';
import { useAuth } from '../context/AuthContext';
import { ProfilePanel, RootTabParamList } from '../navigation/TabNavigator';
import { fetchFlightDetailFromSupabase } from '../services/flightsService';
import {
  fetchProfile,
  formatProfileDetail,
  getProfileInitials,
  updateProfile,
} from '../services/profileService';
import { fetchSecurityWaitTimes } from '../services/securityWaitService';
import { deleteSavedFlight, fetchSavedFlights, countSavedFlights } from '../services/savedFlightsService';
import {
  countSavedSpots,
  deleteSavedSpot,
  fetchSavedSpotsWithDetails,
  SavedSpotWithDetails,
} from '../services/savedSpotsService';
import { getTrackedFlight } from '../services/trackedFlightService';
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from '../services/userPreferencesService';
import { FlightDetail } from '../types/flight';
import { Profile, SavedFlight, SecurityWaitTime, TrackedFlight } from '../types/user';
import { colors } from '../theme/colors';

type QuickAccessKey = ProfilePanel;

const quickAccessItems: Array<{
  key: QuickAccessKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  bgColor: string;
  customLabel?: string;
  requiresAuth?: boolean;
}> = [
  {
    key: 'boardingPass',
    label: 'Boarding pass',
    icon: 'airplane' as const,
    iconColor: colors.teal,
    bgColor: colors.tealLight,
  },
  {
    key: 'security',
    label: 'Security wait times',
    icon: 'shield-checkmark' as const,
    iconColor: colors.purple,
    bgColor: colors.purpleLight,
  },
  {
    key: 'parking',
    label: 'Parking & reservations',
    icon: 'ellipse',
    iconColor: colors.pink,
    bgColor: colors.pinkLight,
    customLabel: 'P',
  },
  {
    key: 'savedFlights',
    label: 'Saved flights',
    icon: 'star' as const,
    iconColor: colors.orange,
    bgColor: colors.orangeLight,
    requiresAuth: true,
  },
  {
    key: 'settings',
    label: 'Settings & notifications',
    icon: 'settings-outline' as const,
    iconColor: colors.textMuted,
    bgColor: '#F1F5F9',
    requiresAuth: true,
  },
];

const PDX_PARKING_URL = 'https://flypdx.com/Parking';

const PARKING_OPTIONS = [
  {
    name: 'Short-Term Garage',
    detail: 'Shortest walk to terminal · skybridges & tunnels',
    price: '$4/hr · $30/day',
  },
  {
    name: 'Long-Term Garage',
    detail: 'Walk to terminal via North & South tunnels',
    price: '$4/hr · $24/day',
  },
  {
    name: 'Economy Parking',
    detail: 'Free shuttle to terminal · 7–9 min ride',
    price: '$4/hr · $15/day',
  },
  {
    name: 'Valet Parking',
    detail: 'Drop-off next to ticket counter · always open',
    price: '$10/hr · $45/day',
  },
  {
    name: 'Cell Phone Waiting Area',
    detail: 'Free waiting · 30 min limit',
    price: 'Free',
  },
];

function formatSavedDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function ProfileScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const route = useRoute<RouteProp<RootTabParamList, 'Profile'>>();
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [savedFlightsCount, setSavedFlightsCount] = useState(0);
  const [savedSpotsCount, setSavedSpotsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthVisible, setIsAuthVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<QuickAccessKey | null>(null);
  const [panelLoading, setPanelLoading] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);

  const [trackedFlight, setTrackedFlight] = useState<TrackedFlight | null>(null);
  const [boardingDetail, setBoardingDetail] = useState<FlightDetail | null>(null);
  const [savedFlights, setSavedFlights] = useState<SavedFlight[]>([]);
  const [savedSpots, setSavedSpots] = useState<SavedSpotWithDetails[]>([]);
  const [savedTab, setSavedTab] = useState<'flights' | 'spots'>('flights');
  const [selectedSavedDetailUrl, setSelectedSavedDetailUrl] = useState<string | null>(null);
  const [selectedSavedFlightCode, setSelectedSavedFlightCode] = useState('');
  const [savedFlightDetail, setSavedFlightDetail] = useState<FlightDetail | null>(null);
  const [isSavedDetailLoading, setIsSavedDetailLoading] = useState(false);
  const [savedDetailError, setSavedDetailError] = useState<string | null>(null);

  const [settingsName, setSettingsName] = useState('');
  const [settingsTsaHint, setSettingsTsaHint] = useState('');
  const [flightAlerts, setFlightAlerts] = useState(true);
  const [gateChanges, setGateChanges] = useState(true);
  const [securityAlerts, setSecurityAlerts] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [securityWaits, setSecurityWaits] = useState<SecurityWaitTime[]>([]);
  const [tripsThisYear, setTripsThisYear] = useState(0);

  const loadProfileData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      if (!user) {
        setProfile(null);
        setSavedFlightsCount(0);
        setSavedSpotsCount(0);
        setTripsThisYear(0);
        return;
      }

      const [nextProfile, flightsCount, spotsCount, tracked] = await Promise.all([
        fetchProfile(user.id),
        countSavedFlights(user.id),
        countSavedSpots(user.id),
        getTrackedFlight(user.id).catch(() => null),
      ]);

      setProfile(nextProfile);
      setSavedFlightsCount(flightsCount);
      setSavedSpotsCount(spotsCount);
      setTripsThisYear(tracked ? 1 : 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load profile.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const loadPanelData = useCallback(
    async (panel: QuickAccessKey) => {
      setPanelLoading(true);
      setPanelError(null);

      try {
        if (panel === 'boardingPass') {
          const tracked = await getTrackedFlight(user?.id);
          setTrackedFlight(tracked);
          if (tracked) {
            const detail = await fetchFlightDetailFromSupabase(tracked.detailUrl);
            setBoardingDetail(detail);
          } else {
            setBoardingDetail(null);
          }
        }

        if (panel === 'savedFlights' && user) {
          const [flights, spots] = await Promise.all([
            fetchSavedFlights(user.id),
            fetchSavedSpotsWithDetails(user.id),
          ]);
          setSavedFlights(flights);
          setSavedSpots(spots);
        }

        if (panel === 'security') {
          const waits = await fetchSecurityWaitTimes();
          setSecurityWaits(waits);
        }

        if (panel === 'settings' && user) {
          if (profile) {
            setSettingsName(profile.displayName);
            setSettingsTsaHint(profile.tsaPrecheckHint ?? '');
          }
          const prefs = await getNotificationPreferences(user.id);
          setFlightAlerts(prefs.flightAlerts);
          setGateChanges(prefs.gateChanges);
          setSecurityAlerts(prefs.securityAlerts);
          setSettingsMessage(null);
        }
      } catch (err) {
        setPanelError(err instanceof Error ? err.message : 'Could not load this section.');
      } finally {
        setPanelLoading(false);
      }
    },
    [profile, user],
  );

  useFocusEffect(
    useCallback(() => {
      void loadProfileData();
    }, [loadProfileData]),
  );

  useEffect(() => {
    if (activePanel) {
      void loadPanelData(activePanel);
    }
  }, [activePanel, loadPanelData]);

  useEffect(() => {
    const openPanel = route.params?.openPanel;
    if (!openPanel) return;

    if (openPanel === 'security' || user) {
      setActivePanel(openPanel);
    } else {
      setIsAuthVisible(true);
    }

    navigation.setParams({ openPanel: undefined });
  }, [navigation, route.params?.openPanel, user]);

  const openQuickAccess = (item: (typeof quickAccessItems)[number]) => {
    if (item.requiresAuth && !user) {
      setIsAuthVisible(true);
      return;
    }

    setActivePanel(item.key);
  };

  const closePanel = () => {
    setActivePanel(null);
    setPanelError(null);
  };

  const openSavedFlightDetail = async (flight: SavedFlight) => {
    setSelectedSavedDetailUrl(flight.detailUrl);
    setSelectedSavedFlightCode(flight.flightCode ?? 'Flight');
    setSavedFlightDetail(null);
    setSavedDetailError(null);
    setIsSavedDetailLoading(true);

    try {
      const detail = await fetchFlightDetailFromSupabase(flight.detailUrl);
      setSavedFlightDetail(detail);
    } catch (err) {
      setSavedDetailError(err instanceof Error ? err.message : 'Could not load flight details.');
    } finally {
      setIsSavedDetailLoading(false);
    }
  };

  const handleRemoveSavedFlight = async (savedFlightId: string) => {
    if (!user) return;

    await deleteSavedFlight(user.id, savedFlightId);
    setSavedFlights((current) => current.filter((flight) => flight.id !== savedFlightId));
    setSavedFlightsCount((count) => Math.max(0, count - 1));
  };

  const handleRemoveSavedSpot = async (savedSpotId: string) => {
    if (!user) return;

    await deleteSavedSpot(user.id, savedSpotId);
    setSavedSpots((current) => current.filter((spot) => spot.id !== savedSpotId));
    setSavedSpotsCount((count) => Math.max(0, count - 1));
  };

  const handleSaveSettings = async () => {
    if (!user) return;

    setIsSavingSettings(true);
    setSettingsMessage(null);

    try {
      const updated = await updateProfile(user.id, {
        displayName: settingsName.trim() || 'Traveler',
        tsaPrecheckHint: settingsTsaHint.trim() || null,
      });
      setProfile(updated);
      await saveNotificationPreferences(user.id, {
        flightAlerts,
        gateChanges,
        securityAlerts,
      });
      setSettingsMessage('Profile and notification preferences updated.');
      await loadProfileData();
    } catch (err) {
      setSettingsMessage(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const stats = [
    { value: String(tripsThisYear), label: 'Trips this year', color: colors.teal },
    { value: String(savedFlightsCount), label: 'Saved flights', color: colors.pink },
    { value: String(savedSpotsCount), label: 'Saved spots', color: colors.purple },
  ];

  const displayName = profile?.displayName ?? 'Guest traveler';
  const profileDetail = profile ? formatProfileDetail(profile) : 'Sign in to sync your PDX profile';
  const initials = profile ? getProfileInitials(profile.displayName) : '?';

  const isDeparture = trackedFlight?.tab === 'Departures';
  const pdxSide = boardingDetail ? (isDeparture ? boardingDetail.departure : boardingDetail.arrival) : null;
  const otherSide = boardingDetail ? (isDeparture ? boardingDetail.arrival : boardingDetail.departure) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Profile</Text>

        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={colors.teal} />
          </View>
        ) : (
          <>
            <Pressable
              style={styles.userCard}
              onPress={() => {
                if (!user) {
                  setIsAuthVisible(true);
                } else {
                  setActivePanel('settings');
                }
              }}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{displayName}</Text>
                <Text style={styles.userDetail}>{profileDetail}</Text>
              </View>
              {!user ? (
                <Text style={styles.signInHint}>Sign in</Text>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              )}
            </Pressable>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.statsRow}>
              {stats.map((stat, index) => (
                <Pressable
                  key={stat.label}
                  style={styles.statCard}
                  onPress={() => {
                    if (index === 1) openQuickAccess(quickAccessItems[3]);
                    if (index === 2) {
                      if (!user) {
                        setIsAuthVisible(true);
                        return;
                      }
                      setSavedTab('spots');
                      setActivePanel('savedFlights');
                    }
                  }}
                >
                  <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Quick access</Text>

            <View style={styles.menuCard}>
              {quickAccessItems.map((item, index) => (
                <Pressable
                  key={item.key}
                  style={({ pressed }) => [
                    styles.menuItem,
                    index < quickAccessItems.length - 1 && styles.menuItemBorder,
                    pressed && styles.menuItemPressed,
                  ]}
                  onPress={() => openQuickAccess(item)}
                >
                  <View style={[styles.menuIconWrap, { backgroundColor: item.bgColor }]}>
                    {item.customLabel ? (
                      <Text style={[styles.menuCustomIcon, { color: item.iconColor }]}>
                        {item.customLabel}
                      </Text>
                    ) : (
                      <Ionicons name={item.icon} size={18} color={item.iconColor} />
                    )}
                  </View>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>

            {user ? (
              <Pressable
                onPress={() => {
                  void signOut();
                }}
              >
                <Text style={styles.signOut}>Sign out</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => setIsAuthVisible(true)}>
                <Text style={styles.signInButton}>Sign in or create account</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      <ProfileSheet
        visible={activePanel === 'boardingPass'}
        title="Boarding pass"
        onClose={closePanel}
      >
        {panelLoading ? (
          <ActivityIndicator color={colors.teal} style={styles.panelLoader} />
        ) : !trackedFlight || !boardingDetail ? (
          <View style={styles.emptyPanel}>
            <Text style={styles.emptyPanelTitle}>No flight tracked</Text>
            <Text style={styles.emptyPanelText}>
              Track a PDX flight on Home to see your boarding pass here.
            </Text>
            <Pressable
              style={styles.panelButton}
              onPress={() => {
                closePanel();
                navigation.navigate('Home');
              }}
            >
              <Text style={styles.panelButtonText}>Go to Home</Text>
            </Pressable>
          </View>
        ) : (
          <LinearGradient
            colors={[colors.cardGradientStart, colors.cardGradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.boardingPass}
          >
            <Text style={styles.boardingAirline}>{boardingDetail.airline}</Text>
            <Text style={styles.boardingCode}>{trackedFlight.code}</Text>
            <View style={styles.boardingRouteRow}>
              <View>
                <Text style={styles.boardingAirport}>{isDeparture ? pdxSide?.code : otherSide?.code}</Text>
                <Text style={styles.boardingCity}>{isDeparture ? pdxSide?.city : otherSide?.city}</Text>
              </View>
              <Ionicons name="airplane" size={18} color={colors.white} />
              <View style={styles.boardingRouteRight}>
                <Text style={styles.boardingAirport}>{isDeparture ? otherSide?.code : pdxSide?.code}</Text>
                <Text style={styles.boardingCity}>{isDeparture ? otherSide?.city : pdxSide?.city}</Text>
              </View>
            </View>
            <View style={styles.boardingDetailsRow}>
              <View style={styles.boardingDetailBlock}>
                <Text style={styles.boardingDetailLabel}>GATE</Text>
                <Text style={styles.boardingDetailValue}>{pdxSide?.gate ?? '—'}</Text>
              </View>
              <View style={styles.boardingDetailBlock}>
                <Text style={styles.boardingDetailLabel}>{isDeparture ? 'BOARDS' : 'ARRIVES'}</Text>
                <Text style={styles.boardingDetailValue}>{pdxSide?.scheduledTime ?? '—'}</Text>
              </View>
              <View style={styles.boardingDetailBlock}>
                <Text style={styles.boardingDetailLabel}>STATUS</Text>
                <Text style={styles.boardingDetailValue}>{boardingDetail.status}</Text>
              </View>
            </View>
            <View style={styles.barcodeBlock}>
              {Array.from({ length: 28 }).map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.barcodeLine,
                    { height: 18 + (index % 5) * 4, opacity: index % 3 === 0 ? 1 : 0.65 },
                  ]}
                />
              ))}
            </View>
            <Text style={styles.boardingFooter}>Show at gate · PDX mobile boarding pass</Text>
          </LinearGradient>
        )}
      </ProfileSheet>

      <ProfileSheet
        visible={activePanel === 'security'}
        title="Security wait times"
        onClose={closePanel}
      >
        {panelLoading ? (
          <ActivityIndicator color={colors.teal} style={styles.panelLoader} />
        ) : (
          <SecurityWaitPanel
            waits={securityWaits}
            isLoading={false}
            error={panelError}
            onRetry={() => {
              void loadPanelData('security');
            }}
          />
        )}
      </ProfileSheet>

      <ProfileSheet visible={activePanel === 'parking'} title="Parking & reservations" onClose={closePanel}>
        <Text style={styles.panelIntro}>
          Parking is first-come, first-served. See live lot availability and full details on flypdx.com.
        </Text>
        {PARKING_OPTIONS.map((option, index) => (
          <View
            key={option.name}
            style={[styles.listRow, index < PARKING_OPTIONS.length - 1 && styles.listRowBorder]}
          >
            <View style={styles.listRowContent}>
              <Text style={styles.listRowTitle}>{option.name}</Text>
              <Text style={styles.listRowSub}>{option.detail}</Text>
            </View>
            <Text style={styles.parkingPrice}>{option.price}</Text>
          </View>
        ))}
        <Pressable
          style={styles.panelButton}
          onPress={() => {
            void Linking.openURL(PDX_PARKING_URL);
          }}
        >
          <Text style={styles.panelButtonText}>View parking at flypdx.com</Text>
        </Pressable>
      </ProfileSheet>

      <ProfileSheet
        visible={activePanel === 'savedFlights'}
        title="Saved flights & spots"
        onClose={closePanel}
      >
        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabPill, savedTab === 'flights' && styles.tabPillActive]}
            onPress={() => setSavedTab('flights')}
          >
            <Text style={[styles.tabText, savedTab === 'flights' && styles.tabTextActive]}>Flights</Text>
          </Pressable>
          <Pressable
            style={[styles.tabPill, savedTab === 'spots' && styles.tabPillActive]}
            onPress={() => setSavedTab('spots')}
          >
            <Text style={[styles.tabText, savedTab === 'spots' && styles.tabTextActive]}>Spots</Text>
          </Pressable>
        </View>

        {panelLoading ? (
          <ActivityIndicator color={colors.teal} style={styles.panelLoader} />
        ) : panelError ? (
          <Text style={styles.panelError}>{panelError}</Text>
        ) : savedTab === 'flights' ? (
          savedFlights.length === 0 ? (
            <View style={styles.emptyPanel}>
              <Text style={styles.emptyPanelText}>No saved flights yet. Save one from a flight detail screen.</Text>
              <Pressable
                style={styles.panelButton}
                onPress={() => {
                  closePanel();
                  navigation.navigate('Flights');
                }}
              >
                <Text style={styles.panelButtonText}>Browse flights</Text>
              </Pressable>
            </View>
          ) : (
            savedFlights.map((flight, index) => (
              <View
                key={flight.id}
                style={[styles.listRow, index < savedFlights.length - 1 && styles.listRowBorder]}
              >
                <Pressable style={styles.listRowContent} onPress={() => void openSavedFlightDetail(flight)}>
                  <Text style={styles.listRowTitle}>{flight.flightCode ?? flight.label ?? 'Saved flight'}</Text>
                  <Text style={styles.listRowSub}>Saved {formatSavedDate(flight.savedAt)}</Text>
                </Pressable>
                <Pressable onPress={() => void handleRemoveSavedFlight(flight.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={colors.red} />
                </Pressable>
              </View>
            ))
          )
        ) : savedSpots.length === 0 ? (
          <View style={styles.emptyPanel}>
            <Text style={styles.emptyPanelText}>No saved spots yet. Save concessions or map locations as you explore.</Text>
            <Pressable
              style={styles.panelButton}
              onPress={() => {
                closePanel();
                navigation.navigate('Dine');
              }}
            >
              <Text style={styles.panelButtonText}>Explore Dine</Text>
            </Pressable>
          </View>
        ) : (
          savedSpots.map((spot, index) => (
            <View
              key={spot.id}
              style={[styles.listRow, index < savedSpots.length - 1 && styles.listRowBorder]}
            >
              <View style={styles.listRowContent}>
                <Text style={styles.listRowTitle}>{spot.name}</Text>
                <Text style={styles.listRowSub}>
                  {spot.subtitle} · Saved {formatSavedDate(spot.savedAt)}
                </Text>
              </View>
              <Pressable onPress={() => void handleRemoveSavedSpot(spot.id)} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.red} />
              </Pressable>
            </View>
          ))
        )}
      </ProfileSheet>

      <ProfileSheet
        visible={activePanel === 'settings'}
        title="Settings & notifications"
        onClose={closePanel}
        keyboardAware
      >
        <Text style={styles.settingsSectionLabel}>Profile</Text>
        <TextInput
          style={styles.input}
          placeholder="Display name"
          placeholderTextColor={colors.textMuted}
          value={settingsName}
          onChangeText={setSettingsName}
        />
        <TextInput
          style={styles.input}
          placeholder="Known Traveler / TSA PreCheck hint"
          placeholderTextColor={colors.textMuted}
          value={settingsTsaHint}
          onChangeText={setSettingsTsaHint}
        />

        <Text style={styles.settingsSectionLabel}>Notifications</Text>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Flight status alerts</Text>
          <Switch value={flightAlerts} onValueChange={setFlightAlerts} trackColor={{ true: colors.teal }} />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Gate change alerts</Text>
          <Switch value={gateChanges} onValueChange={setGateChanges} trackColor={{ true: colors.teal }} />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Security wait updates</Text>
          <Switch value={securityAlerts} onValueChange={setSecurityAlerts} trackColor={{ true: colors.teal }} />
        </View>

        {settingsMessage ? <Text style={styles.settingsMessage}>{settingsMessage}</Text> : null}

        <Pressable
          style={[styles.panelButton, isSavingSettings && styles.panelButtonDisabled]}
          onPress={() => void handleSaveSettings()}
          disabled={isSavingSettings}
        >
          {isSavingSettings ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.panelButtonText}>Save changes</Text>
          )}
        </Pressable>
      </ProfileSheet>

      <FlightDetailModal
        visible={selectedSavedDetailUrl !== null}
        flightCode={selectedSavedFlightCode}
        detail={savedFlightDetail}
        isLoading={isSavedDetailLoading}
        error={savedDetailError}
        onClose={() => {
          setSelectedSavedDetailUrl(null);
          setSavedFlightDetail(null);
          setSavedDetailError(null);
        }}
        onRetry={() => {
          const flight = savedFlights.find((item) => item.detailUrl === selectedSavedDetailUrl);
          if (flight) void openSavedFlightDetail(flight);
        }}
      />

      <AuthModal
        visible={isAuthVisible}
        onClose={() => setIsAuthVisible(false)}
        onSuccess={() => {
          void loadProfileData();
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
    paddingBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 8,
    marginBottom: 20,
    letterSpacing: -0.5,
  },
  loadingState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  userDetail: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  signInHint: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.teal,
  },
  errorText: {
    color: colors.red,
    fontSize: 13,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 10,
  },
  menuCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuItemPressed: {
    backgroundColor: colors.background,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  menuCustomIcon: {
    fontSize: 16,
    fontWeight: '700',
  },
  signOut: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.red,
    textAlign: 'center',
    marginTop: 20,
  },
  signInButton: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.teal,
    textAlign: 'center',
    marginTop: 20,
  },
  panelLoader: {
    paddingVertical: 24,
  },
  panelError: {
    color: colors.red,
    fontSize: 14,
  },
  panelIntro: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  emptyPanel: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  emptyPanelTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  emptyPanelText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  panelButton: {
    backgroundColor: colors.teal,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginTop: 8,
  },
  panelButtonDisabled: {
    opacity: 0.7,
  },
  panelButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  boardingPass: {
    borderRadius: 18,
    padding: 18,
  },
  boardingAirline: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginBottom: 4,
  },
  boardingCode: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.white,
    marginBottom: 16,
  },
  boardingRouteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  boardingRouteRight: {
    alignItems: 'flex-end',
  },
  boardingAirport: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.white,
  },
  boardingCity: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
  },
  boardingDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  boardingDetailBlock: {
    flex: 1,
  },
  boardingDetailLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 2,
  },
  boardingDetailValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  barcodeBlock: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingVertical: 12,
    marginBottom: 10,
  },
  barcodeLine: {
    width: 3,
    backgroundColor: colors.white,
    borderRadius: 1,
  },
  boardingFooter: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  listRowContent: {
    flex: 1,
    paddingRight: 12,
  },
  listRowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  listRowSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  comingSoonPanel: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  comingSoonIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.purpleLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  comingSoonTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  comingSoonText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  parkingPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.teal,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.background,
  },
  tabPillActive: {
    backgroundColor: colors.teal,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.white,
  },
  settingsSectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 8,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 10,
    backgroundColor: colors.background,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingLabel: {
    fontSize: 15,
    color: colors.textPrimary,
    flex: 1,
    paddingRight: 12,
  },
  settingsMessage: {
    fontSize: 13,
    color: colors.teal,
    marginTop: 8,
    marginBottom: 4,
  },
});
