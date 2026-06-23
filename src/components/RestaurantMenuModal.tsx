import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthModal } from './AuthModal';
import { useAuth } from '../context/AuthContext';
import {
  fetchMenuItems,
  formatMenuPrice,
  groupMenuItemsByCategory,
} from '../services/menuService';
import { isSpotSaved, saveSpot } from '../services/savedSpotsService';
import { ConcessionItem } from '../types/concession';
import { MenuCategoryGroup } from '../types/menu';
import { colors } from '../theme/colors';

type RestaurantMenuModalProps = {
  visible: boolean;
  concession: ConcessionItem | null;
  onClose: () => void;
};

export function RestaurantMenuModal({ visible, concession, onClose }: RestaurantMenuModalProps) {
  const { user } = useAuth();
  const [groups, setGroups] = useState<MenuCategoryGroup[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isAuthVisible, setIsAuthVisible] = useState(false);

  const loadMenu = useCallback(async () => {
    if (!concession) return;

    setIsLoading(true);
    setError(null);

    try {
      const items = await fetchMenuItems(concession.id, concession.name);
      setGroups(groupMenuItemsByCategory(items));
    } catch (err) {
      setGroups([]);
      setError(err instanceof Error ? err.message : 'Could not load menu.');
    } finally {
      setIsLoading(false);
    }
  }, [concession]);

  useEffect(() => {
    if (visible && concession) {
      void loadMenu();
    } else {
      setGroups([]);
      setError(null);
    }
  }, [visible, concession, loadMenu]);

  useEffect(() => {
    if (!user || !concession || !visible) {
      setIsSaved(false);
      return;
    }

    void isSpotSaved(user.id, 'concession', concession.id).then(setIsSaved);
  }, [user, concession, visible]);

  const handleSaveSpot = useCallback(async () => {
    if (!concession) return;

    if (!user) {
      setIsAuthVisible(true);
      return;
    }

    if (isSaved) return;

    setIsSaving(true);
    setSaveMessage(null);

    try {
      await saveSpot(user.id, { spotType: 'concession', spotId: concession.id });
      setIsSaved(true);
      setSaveMessage('Spot saved to your profile.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Could not save spot.');
    } finally {
      setIsSaving(false);
    }
  }, [concession, isSaved, user]);

  const totalItems = groups.reduce((sum, group) => sum + group.items.length, 0);
  const detailUrl = concession?.website ?? concession?.sourceUrl ?? 'https://www.flypdx.com/Shops-Dining';
  const locationParts = [
    concession?.locationDetail,
    concession?.preSecurity ? 'Pre-security' : concession?.postSecurity ? 'Post-security' : null,
  ].filter(Boolean);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={8} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>{concession?.name ?? 'Menu'}</Text>
            <Text style={styles.subtitle}>{concession?.categoryLabel ?? concession?.category}</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        {concession ? (
          <View style={styles.saveRow}>
            <Pressable
              style={[styles.saveSpotButton, (isSaving || isSaved) && styles.saveSpotButtonDisabled]}
              onPress={() => void handleSaveSpot()}
              disabled={isSaving || isSaved}
            >
              {isSaving ? (
                <ActivityIndicator color={colors.white} size="small" />
              ) : (
                <>
                  <Ionicons
                    name={isSaved ? 'heart' : 'heart-outline'}
                    size={16}
                    color={colors.white}
                  />
                  <Text style={styles.saveSpotButtonText}>
                    {isSaved ? 'Saved spot' : 'Save spot'}
                  </Text>
                </>
              )}
            </Pressable>
            {saveMessage ? <Text style={styles.saveMessage}>{saveMessage}</Text> : null}
          </View>
        ) : null}

        {concession ? (
          <View style={styles.metaRow}>
            <View style={styles.metaBadge}>
              <Ionicons
                name={concession.preSecurity ? 'shield-checkmark' : 'shield-outline'}
                size={12}
                color={colors.locationBadgeText}
              />
              <Text style={styles.metaBadgeText}>
                {concession.preSecurity ? 'Pre-security' : 'Post-security'}
              </Text>
            </View>
            {!isLoading && totalItems > 0 ? (
              <Text style={styles.itemCount}>{totalItems} items</Text>
            ) : null}
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.teal} />
            <Text style={styles.stateText}>Loading menu...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorTitle}>Could not load menu</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => void loadMenu()}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : groups.length === 0 ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.emptyContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.emptyIconWrap}>
              <Ionicons name="restaurant-outline" size={28} color={colors.teal} />
            </View>
            <Text style={styles.errorTitle}>Menu not available yet</Text>
            <Text style={styles.stateText}>
              Fly PDX does not have menu items for this spot yet. You can still save it and check
              details below.
            </Text>

            {locationParts.length > 0 ? (
              <View style={styles.detailCard}>
                <Text style={styles.detailCardTitle}>Location</Text>
                <Text style={styles.detailCardText}>{locationParts.join(' · ')}</Text>
              </View>
            ) : null}

            {concession?.status ? (
              <View style={styles.detailCard}>
                <Text style={styles.detailCardTitle}>Status</Text>
                <Text style={styles.detailCardText}>{concession.status}</Text>
              </View>
            ) : null}

            {concession?.tags.length ? (
              <View style={styles.detailCard}>
                <Text style={styles.detailCardTitle}>Offerings</Text>
                <View style={styles.tagRow}>
                  {concession.tags.map((tag) => (
                    <View key={tag} style={styles.tagChip}>
                      <Text style={styles.tagChipText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <Pressable
              style={styles.retryButton}
              onPress={() => {
                void Linking.openURL(detailUrl);
              }}
            >
              <Text style={styles.retryText}>View on flypdx.com</Text>
            </Pressable>
          </ScrollView>
        ) : (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {groups.map((group) => (
              <View key={group.category} style={styles.section}>
                <Text style={styles.sectionTitle}>{group.category}</Text>
                {group.items.map((item, index) => (
                  <View
                    key={item.id}
                    style={[styles.menuRow, index < group.items.length - 1 && styles.menuRowBorder]}
                  >
                    <View style={styles.menuRowContent}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      {item.description ? (
                        <Text style={styles.itemDescription}>{item.description}</Text>
                      ) : null}
                    </View>
                    <Text style={styles.itemPrice}>{formatMenuPrice(item)}</Text>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>

      <AuthModal
        visible={isAuthVisible}
        onClose={() => setIsAuthVisible(false)}
        onSuccess={() => {
          setIsAuthVisible(false);
          void handleSaveSpot();
        }}
      />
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
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    alignItems: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  saveRow: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 6,
  },
  saveSpotButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.navy,
    borderRadius: 12,
    paddingVertical: 10,
  },
  saveSpotButtonDisabled: {
    opacity: 0.75,
  },
  saveSpotButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  saveMessage: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.locationBadgeBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  metaBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.locationBadgeText,
  },
  itemCount: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  section: {
    backgroundColor: colors.white,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.teal,
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    gap: 12,
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuRowContent: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  itemDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    minWidth: 72,
    textAlign: 'right',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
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
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.teal,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
  emptyContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    alignItems: 'center',
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    marginBottom: 16,
  },
  detailCard: {
    alignSelf: 'stretch',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
  },
  detailCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  detailCardText: {
    fontSize: 15,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    backgroundColor: colors.searchBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
