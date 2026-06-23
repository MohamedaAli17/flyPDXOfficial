import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { FlightItem, FlightTab } from '../types/flight';
import { TrackedFlight } from '../types/user';

const STORAGE_KEY = 'fly-pdx-tracked-flight';

type TrackedFlightRow = {
  user_id: string;
  detail_url: string;
  flight_code: string;
  airline_code: string;
  direction: 'departure' | 'arrival';
  scheduled_at: string;
  flight_id?: string | null;
};

function directionToTab(direction: string): FlightTab {
  return direction === 'arrival' ? 'Arrivals' : 'Departures';
}

function tabToDirection(tab: FlightTab): 'departure' | 'arrival' {
  return tab === 'Arrivals' ? 'arrival' : 'departure';
}

function rowToTrackedFlight(row: TrackedFlightRow): TrackedFlight {
  return {
    id: row.flight_id ?? row.detail_url,
    detailUrl: row.detail_url,
    code: row.flight_code,
    airlineCode: row.airline_code,
    tab: directionToTab(row.direction),
    scheduledAt: row.scheduled_at,
  };
}

function trackedFlightToRow(flight: TrackedFlight, userId: string): TrackedFlightRow {
  return {
    user_id: userId,
    detail_url: flight.detailUrl,
    flight_code: flight.code,
    airline_code: flight.airlineCode,
    direction: tabToDirection(flight.tab),
    scheduled_at: flight.scheduledAt,
    flight_id: flight.id,
  };
}

async function readGuestTrackedFlight(): Promise<TrackedFlight | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as TrackedFlight;
  } catch {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

async function writeGuestTrackedFlight(flight: TrackedFlight | null): Promise<void> {
  if (!flight) {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(flight));
}

export function createTrackedFlightFromItem(
  flight: Pick<FlightItem, 'id' | 'detailUrl' | 'code' | 'scheduledAt'>,
  tab: FlightTab,
): TrackedFlight {
  const airlineCode = flight.code.split(' ')[0] ?? flight.code;

  return {
    id: flight.id,
    detailUrl: flight.detailUrl,
    code: flight.code,
    airlineCode,
    tab,
    scheduledAt: flight.scheduledAt,
  };
}

export async function getTrackedFlight(userId?: string | null): Promise<TrackedFlight | null> {
  if (userId) {
    const { data, error } = await supabase
      .from('user_tracked_flights')
      .select('user_id, detail_url, flight_code, airline_code, direction, scheduled_at, flight_id')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(error.message || 'Could not load tracked flight.');
    }

    return data ? rowToTrackedFlight(data as TrackedFlightRow) : null;
  }

  return readGuestTrackedFlight();
}

export async function setTrackedFlight(
  flight: TrackedFlight | null,
  userId?: string | null,
): Promise<void> {
  if (userId) {
    if (!flight) {
      const { error } = await supabase.from('user_tracked_flights').delete().eq('user_id', userId);
      if (error) {
        throw new Error(error.message || 'Could not clear tracked flight.');
      }
      await AsyncStorage.removeItem(STORAGE_KEY);
      return;
    }

    const { error } = await supabase
      .from('user_tracked_flights')
      .upsert(trackedFlightToRow(flight, userId), { onConflict: 'user_id' });

    if (error) {
      throw new Error(error.message || 'Could not save tracked flight.');
    }

    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }

  await writeGuestTrackedFlight(flight);
}

export async function migrateGuestTrackedFlightToSupabase(userId: string) {
  const guestFlight = await readGuestTrackedFlight();
  if (!guestFlight) return;

  const existing = await getTrackedFlight(userId);
  if (existing) {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }

  await setTrackedFlight(guestFlight, userId);
}
