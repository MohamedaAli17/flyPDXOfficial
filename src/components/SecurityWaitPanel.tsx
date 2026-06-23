import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SecurityWaitTime } from '../types/user';
import { colors } from '../theme/colors';

type SecurityWaitPanelProps = {
  waits: SecurityWaitTime[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
};

function formatSecurityUpdated(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.round(diffMs / 60000));
  if (minutes < 60) return `Updated ${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return `Updated ${hours}h ago`;
}

export function SecurityWaitPanel({ waits, isLoading, error, onRetry }: SecurityWaitPanelProps) {
  if (isLoading) {
    return <ActivityIndicator color={colors.teal} style={styles.loader} />;
  }

  if (error) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={onRetry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (waits.length === 0) {
    return <Text style={styles.emptyText}>No checkpoint data available yet.</Text>;
  }

  return (
    <>
      {waits.map((checkpoint, index) => (
        <View
          key={checkpoint.id}
          style={[styles.listRow, index < waits.length - 1 && styles.listRowBorder]}
        >
          <View style={styles.listRowContent}>
            <Text style={styles.listRowTitle}>{checkpoint.checkpointName}</Text>
            <Text style={styles.listRowSub}>
              {checkpoint.statusLabel ?? 'Crowdsourced estimate'} ·{' '}
              {formatSecurityUpdated(checkpoint.updatedAt)}
            </Text>
          </View>
          <Text style={styles.waitMinutes}>{checkpoint.waitMinutes} min</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  loader: {
    paddingVertical: 24,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    color: colors.red,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.teal,
  },
  retryText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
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
  waitMinutes: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.green,
  },
});
