import AsyncStorage from '@react-native-async-storage/async-storage';

export type NotificationPreferences = {
  flightAlerts: boolean;
  gateChanges: boolean;
  securityAlerts: boolean;
};

const DEFAULT_PREFERENCES: NotificationPreferences = {
  flightAlerts: true,
  gateChanges: true,
  securityAlerts: false,
};

function storageKey(userId: string) {
  return `fly-pdx-notification-prefs:${userId}`;
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  if (!raw) return DEFAULT_PREFERENCES;

  try {
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      flightAlerts: parsed.flightAlerts ?? DEFAULT_PREFERENCES.flightAlerts,
      gateChanges: parsed.gateChanges ?? DEFAULT_PREFERENCES.gateChanges,
      securityAlerts: parsed.securityAlerts ?? DEFAULT_PREFERENCES.securityAlerts,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function saveNotificationPreferences(
  userId: string,
  preferences: NotificationPreferences,
): Promise<void> {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(preferences));
}
