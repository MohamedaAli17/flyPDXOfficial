import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlightAirportDetail, FlightDetail, FlightScheduleDay } from '../types/flight';
import { colors } from '../theme/colors';

type FlightDetailModalProps = {
  visible: boolean;
  flightCode: string;
  detail: FlightDetail | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
  canSaveFlight?: boolean;
  isFlightSaved?: boolean;
  isSavingFlight?: boolean;
  saveFlightMessage?: string | null;
  onSaveFlight?: () => void;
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

function formatLocation(airport: FlightAirportDetail) {
  return [airport.city, airport.state, airport.country].filter(Boolean).join(', ');
}

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  if (value === undefined || value === null || value === '' || value === 'N/A') return null;

  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function AlertBadge({
  label,
  tone,
}: {
  label: string;
  tone: 'warning' | 'danger';
}) {
  const backgroundColor = tone === 'danger' ? `${colors.red}20` : `${colors.delayed}20`;
  const textColor = tone === 'danger' ? colors.red : colors.delayed;

  return (
    <View style={[styles.alertBadge, { backgroundColor }]}>
      <Text style={[styles.alertBadgeText, { color: textColor }]}>{label}</Text>
    </View>
  );
}

function AirportSection({
  title,
  airport,
}: {
  title: string;
  airport: FlightAirportDetail;
}) {
  return (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.airportHeader}>
        <View style={styles.airportCodeBadge}>
          <Text style={styles.airportCodeText}>{airport.code}</Text>
        </View>
        <View style={styles.airportMeta}>
          <Text style={styles.airportCity}>{airport.city}</Text>
          <Text style={styles.airportName}>{airport.name}</Text>
          <Text style={styles.airportLocation}>{formatLocation(airport)}</Text>
        </View>
      </View>

      <View style={styles.timeGrid}>
        <View style={styles.timeBlock}>
          <Text style={styles.timeLabel}>Scheduled</Text>
          <Text style={styles.timeValue}>{airport.scheduledTime}</Text>
          <Text style={styles.dateValue}>{airport.dateLabel}</Text>
        </View>
        {airport.actualTime ? (
          <View style={styles.timeBlock}>
            <Text style={styles.timeLabel}>{airport.actualLabel ?? 'Actual'}</Text>
            <Text style={[styles.timeValue, styles.actualTimeValue]}>{airport.actualTime}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.detailsGrid}>
        <InfoRow label="Terminal" value={airport.terminal ?? 'N/A'} />
        <InfoRow label="Gate" value={airport.gate ?? 'N/A'} />
        <InfoRow label="Baggage" value={airport.baggage} />
      </View>
    </View>
  );
}

function ScheduleDaySection({ day }: { day: FlightScheduleDay }) {
  return (
    <View style={styles.scheduleDayBlock}>
      <Text style={styles.scheduleDayTitle}>
        {day.dayLabel} · {day.dateLabel}
      </Text>
      {day.flights.map((leg, index) => (
        <View
          key={`${day.dateLabel}-${leg.departureCode}-${leg.arrivalCode}-${index}`}
          style={[styles.scheduleLegRow, index < day.flights.length - 1 && styles.scheduleLegBorder]}
        >
          <View style={styles.scheduleLegColumn}>
            <Text style={styles.scheduleLegTime}>{leg.departureTime}</Text>
            <Text style={styles.scheduleLegRoute}>
              {leg.departureCode} · {leg.departureCity}
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />
          <View style={[styles.scheduleLegColumn, styles.scheduleLegColumnEnd]}>
            <Text style={[styles.scheduleLegTime, styles.scheduleLegTimeEnd]}>{leg.arrivalTime}</Text>
            <Text style={[styles.scheduleLegRoute, styles.scheduleLegRouteEnd]}>
              {leg.arrivalCode} · {leg.arrivalCity}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function FlightDetailModal({
  visible,
  flightCode,
  detail,
  isLoading,
  error,
  onClose,
  onRetry,
  canSaveFlight = false,
  isFlightSaved = false,
  isSavingFlight = false,
  saveFlightMessage = null,
  onSaveFlight,
}: FlightDetailModalProps) {
  const statusColor = detail ? getStatusColor(detail.statusColor) : colors.teal;
  const hasDelayDetails =
    detail?.delay?.departureMinutes !== undefined || detail?.delay?.arrivalMinutes !== undefined;
  const hasTrackingDetails =
    detail?.trackingMessage ||
    detail?.tailNumber ||
    detail?.callsign ||
    detail?.altitudeFt !== undefined ||
    detail?.speedMph !== undefined;
  const hasTimeline = detail?.tookOff || detail?.landing;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable style={styles.closeButton} onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Flight Details</Text>
          {canSaveFlight && detail && !isLoading && !error ? (
            <Pressable
              style={styles.saveButton}
              onPress={onSaveFlight}
              disabled={isSavingFlight || isFlightSaved}
              hitSlop={12}
            >
              {isSavingFlight ? (
                <ActivityIndicator size="small" color={colors.teal} />
              ) : (
                <Ionicons
                  name={isFlightSaved ? 'bookmark' : 'bookmark-outline'}
                  size={22}
                  color={isFlightSaved ? colors.teal : colors.textPrimary}
                />
              )}
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.teal} />
            <Text style={styles.stateText}>Loading {flightCode}...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorTitle}>Could not load flight</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={onRetry}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : detail ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heroCard}>
              <Text style={styles.flightCode}>{detail.flightCode}</Text>
              <Text style={styles.airlineName}>{detail.airline}</Text>
              {detail.operatedBy ? <Text style={styles.operatedBy}>{detail.operatedBy}</Text> : null}

              <View style={styles.statusRow}>
                <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                  <Text style={[styles.statusText, { color: statusColor }]}>{detail.status}</Text>
                </View>
                {detail.statusDescription ? (
                  <Text style={styles.statusDescription}>{detail.statusDescription}</Text>
                ) : null}
              </View>

              <View style={styles.alertRow}>
                {detail.canceled ? <AlertBadge label="Canceled" tone="danger" /> : null}
                {detail.diverted ? <AlertBadge label="Diverted" tone="warning" /> : null}
                {detail.finalStatus && detail.finalStatus !== detail.status ? (
                  <AlertBadge label={detail.finalStatus} tone="warning" />
                ) : null}
              </View>

              <View style={styles.routeRow}>
                <View style={styles.routePoint}>
                  <Text style={styles.routeCode}>{detail.departure.code}</Text>
                  <Text style={styles.routeCity}>{detail.departure.city}</Text>
                </View>
                <View style={styles.routeArrow}>
                  <Ionicons name="airplane" size={18} color={colors.teal} />
                </View>
                <View style={[styles.routePoint, styles.routePointEnd]}>
                  <Text style={styles.routeCode}>{detail.arrival.code}</Text>
                  <Text style={styles.routeCity}>{detail.arrival.city}</Text>
                </View>
              </View>

              {detail.phase ? <Text style={styles.phaseText}>{detail.phase}</Text> : null}
              {detail.trackingMessage ? (
                <Text style={styles.trackingMessage}>{detail.trackingMessage}</Text>
              ) : null}
            </View>

            {hasDelayDetails ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Delay Details</Text>
                <InfoRow label="Departure delay" value={
                  detail.delay?.departureMinutes !== undefined
                    ? `${detail.delay.departureMinutes} min`
                    : undefined
                } />
                <InfoRow label="Arrival delay" value={
                  detail.delay?.arrivalMinutes !== undefined
                    ? `${detail.delay.arrivalMinutes} min`
                    : undefined
                } />
              </View>
            ) : null}

            {hasTimeline ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Flight Timeline</Text>
                <InfoRow label="Took off" value={detail.tookOff} />
                <InfoRow label="Landed" value={detail.landing} />
                <InfoRow label="Total duration" value={detail.flightDuration} />
              </View>
            ) : null}

            <AirportSection title="Departure" airport={detail.departure} />
            <AirportSection title="Arrival" airport={detail.arrival} />

            {hasTrackingDetails ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Tracking</Text>
                <InfoRow label="Tail number" value={detail.tailNumber} />
                <InfoRow label="Callsign" value={detail.callsign} />
                <InfoRow
                  label="Altitude"
                  value={detail.altitudeFt !== undefined ? `${detail.altitudeFt.toLocaleString()} ft` : undefined}
                />
                <InfoRow
                  label="Speed"
                  value={detail.speedMph !== undefined ? `${detail.speedMph} mph` : undefined}
                />
                <InfoRow label="Tracking" value={detail.isTracking ? 'Live' : 'Ended'} />
              </View>
            ) : null}

            {(detail.equipmentCode || detail.flightDuration) && !hasTimeline ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Additional Details</Text>
                {detail.equipmentCode ? (
                  <InfoRow
                    label="Aircraft"
                    value={`${detail.equipmentCode}${detail.equipmentName ? ` · ${detail.equipmentName}` : ''}`}
                  />
                ) : null}
                <InfoRow label="Duration" value={detail.flightDuration} />
              </View>
            ) : null}

            {(detail.equipmentCode || detail.equipmentName) && hasTimeline ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Aircraft</Text>
                <InfoRow
                  label="Equipment"
                  value={`${detail.equipmentCode ?? ''}${detail.equipmentName ? ` · ${detail.equipmentName}` : ''}`.trim()}
                />
              </View>
            ) : null}

            {detail.codeshares.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Also Marketed As</Text>
                {detail.codeshares.map((share) => (
                  <View key={`${share.code}-${share.flightNumber}`} style={styles.codeshareRow}>
                    <Text style={styles.codeshareAirline}>{share.airline}</Text>
                    <Text style={styles.codeshareFlight}>
                      {share.code} {share.flightNumber}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {detail.scheduleDays.length > 0 ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Past & Upcoming Flights</Text>
                {detail.scheduleDays.map((day) => (
                  <ScheduleDaySection key={`${day.dayLabel}-${day.dateLabel}`} day={day} />
                ))}
              </View>
            ) : null}

            {detail.lastUpdated ? <Text style={styles.footerNote}>{detail.lastUpdated}</Text> : null}

            {canSaveFlight ? (
              <View style={styles.saveSection}>
                <Pressable
                  style={[
                    styles.saveFlightButton,
                    (isSavingFlight || isFlightSaved) && styles.saveFlightButtonDisabled,
                  ]}
                  onPress={onSaveFlight}
                  disabled={isSavingFlight || isFlightSaved}
                >
                  {isSavingFlight ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <>
                      <Ionicons
                        name={isFlightSaved ? 'bookmark' : 'bookmark-outline'}
                        size={18}
                        color={colors.white}
                      />
                      <Text style={styles.saveFlightButtonText}>
                        {isFlightSaved ? 'Saved to profile' : 'Save flight'}
                      </Text>
                    </>
                  )}
                </Pressable>
                {saveFlightMessage ? (
                  <Text style={styles.saveFlightMessage}>{saveFlightMessage}</Text>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        ) : null}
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
  saveButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveSection: {
    gap: 8,
  },
  saveFlightButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.navy,
    borderRadius: 14,
    paddingVertical: 14,
  },
  saveFlightButtonDisabled: {
    opacity: 0.7,
  },
  saveFlightButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  saveFlightMessage: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
    gap: 16,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  stateText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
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
  heroCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
  },
  flightCode: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  airlineName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 4,
  },
  operatedBy: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 6,
  },
  statusRow: {
    marginTop: 16,
    gap: 6,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
  },
  statusDescription: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.delayed,
  },
  alertRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  alertBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  alertBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  routePoint: {
    flex: 1,
  },
  routePointEnd: {
    alignItems: 'flex-end',
  },
  routeCode: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  routeCity: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  routeArrow: {
    width: 40,
    alignItems: 'center',
  },
  phaseText: {
    marginTop: 16,
    fontSize: 13,
    color: colors.textMuted,
  },
  trackingMessage: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '600',
    color: colors.teal,
  },
  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  airportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  airportCodeBadge: {
    backgroundColor: colors.searchBg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  airportCodeText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  airportMeta: {
    flex: 1,
  },
  airportCity: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  airportName: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  airportLocation: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  timeGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  timeBlock: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: 14,
  },
  timeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  timeValue: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 6,
  },
  actualTimeValue: {
    color: colors.teal,
  },
  dateValue: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  detailsGrid: {
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  infoLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
    marginLeft: 16,
  },
  codeshareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  codeshareAirline: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  codeshareFlight: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  scheduleDayBlock: {
    marginBottom: 16,
  },
  scheduleDayTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  scheduleLegRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  scheduleLegBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scheduleLegColumn: {
    flex: 1,
  },
  scheduleLegColumnEnd: {
    alignItems: 'flex-end',
  },
  scheduleLegTime: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scheduleLegTimeEnd: {
    textAlign: 'right',
  },
  scheduleLegRoute: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  scheduleLegRouteEnd: {
    textAlign: 'right',
  },
  footerNote: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
});
