import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RestaurantMenuModal } from '../components/RestaurantMenuModal';
import {
  DINE_FILTERS,
  fetchConcessions,
  filterConcessions,
} from '../services/concessionsService';
import { ConcessionItem } from '../types/concession';
import { colors } from '../theme/colors';

export function DineScreen() {
  const [items, setItems] = useState<ConcessionItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<(typeof DINE_FILTERS)[number]>('All');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedConcession, setSelectedConcession] = useState<ConcessionItem | null>(null);
  const [isMenuVisible, setIsMenuVisible] = useState(false);

  const loadConcessions = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const data = await fetchConcessions();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load concessions.');
      setItems([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadConcessions();
  }, [loadConcessions]);

  const displayedItems = useMemo(
    () => filterConcessions(items, selectedFilter),
    [items, selectedFilter],
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadConcessions(true)}
            tintColor={colors.teal}
          />
        }
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {DINE_FILTERS.map((filter) => {
            const isActive = selectedFilter === filter;
            return (
              <Pressable
                key={filter}
                onPress={() => setSelectedFilter(filter)}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {filter}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.teal} />
            <Text style={styles.stateText}>Loading spots...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorTitle}>Could not load dining spots</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => loadConcessions()}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : displayedItems.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={styles.errorTitle}>No spots found</Text>
            <Text style={styles.stateText}>
              {selectedFilter === 'All'
                ? 'No concessions are visible yet. Run supabase/enable-public-read.sql in Supabase, then pull to refresh.'
                : `No ${selectedFilter.toLowerCase()} spots match this filter.`}
            </Text>
          </View>
        ) : (
          displayedItems.map((item) => (
            <Pressable
              key={item.id}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              onPress={() => {
                setSelectedConcession(item);
                setIsMenuVisible(true);
              }}
            >
              <View style={[styles.cardImage, { backgroundColor: item.tagColor }]}>
                <Text style={styles.cardTag}>{item.tag}</Text>
              </View>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardCategory}>{item.categoryLabel}</Text>
                <View style={styles.cardMeta}>
                  <View style={styles.locationBadge}>
                    <Ionicons
                      name={item.preSecurity ? 'shield-checkmark' : 'shield-outline'}
                      size={12}
                      color={colors.locationBadgeText}
                    />
                    <Text style={styles.locationText}>
                      {item.preSecurity ? 'Pre-security' : 'Post-security'}
                    </Text>
                  </View>
                  <Text style={styles.viewMenuText}>
                    {item.hasMenu ? 'View menu' : 'View details'}
                  </Text>
                </View>
              </View>
              <View style={styles.cardChevron}>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      <RestaurantMenuModal
        visible={isMenuVisible}
        concession={selectedConcession}
        onClose={() => {
          setIsMenuVisible(false);
          setSelectedConcession(null);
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
    paddingTop: 12,
    paddingBottom: 24,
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
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: colors.white,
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
  card: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    minHeight: 110,
    alignItems: 'center',
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardImage: {
    width: 100,
    justifyContent: 'flex-end',
    padding: 10,
  },
  cardTag: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.5,
  },
  cardContent: {
    flex: 1,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 8,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  cardCategory: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.locationBadgeBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 3,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.locationBadgeText,
  },
  viewMenuText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.teal,
  },
  cardChevron: {
    paddingRight: 14,
  },
});
