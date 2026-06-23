import { supabase } from '../lib/supabase';
import {
  fetchFlightDetail,
  fetchPdxFlightsEnriched,
} from './flightStatsService';
import { FlightDetail, FlightItem, FlightTab } from '../types/flight';

type PdxFlightRow = {
  id: string;
  flight_code: string;
  airline_name: string;
  city: string;
  airport_code: string;
  display_time: string;
  scheduled_at: string;
  status: string;
  status_color: string;
  gate: string;
  detail_url: string;
  operated_by?: string | null;
  direction: 'departure' | 'arrival';
};

type FetchFlightsOptions = {
  refresh?: boolean;
};

function getPdxToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
}

function rowToFlightItem(row: PdxFlightRow): FlightItem {
  return {
    id: row.id,
    time: row.display_time || '—',
    code: row.flight_code,
    airline: row.airline_name,
    city: row.city,
    airportCode: row.airport_code,
    status: row.status || '—',
    statusColor: row.status_color || 'green',
    gate: row.gate || '—',
    scheduledAt: row.scheduled_at,
    detailUrl: row.detail_url,
  };
}

async function readFlightsFromSupabase(tab: FlightTab): Promise<FlightItem[]> {
  const direction = tab === 'Departures' ? 'departure' : 'arrival';
  const today = getPdxToday();

  const { data, error } = await supabase
    .from('pdx_flights')
    .select(
      'id, flight_code, airline_name, city, airport_code, display_time, scheduled_at, status, status_color, gate, detail_url, operated_by, direction',
    )
    .eq('direction', direction)
    .eq('flight_date', today)
    .order('scheduled_at', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Could not load flights from Supabase.');
  }

  return (data ?? []).map((row) => rowToFlightItem(row as PdxFlightRow));
}

function refreshFlightsInBackground(tab: FlightTab) {
  fetchPdxFlightsEnriched(tab).catch(() => undefined);
}

export async function fetchPdxFlightsFromSupabase(
  tab: FlightTab,
  options: FetchFlightsOptions = {},
): Promise<FlightItem[]> {
  const { refresh = false } = options;

  if (!refresh) {
    try {
      const cached = await readFlightsFromSupabase(tab);
      if (cached.length > 0) {
        refreshFlightsInBackground(tab);
        return cached;
      }
    } catch {
      // Supabase unavailable — fall through to live fetch.
    }
  }

  try {
    return await fetchPdxFlightsEnriched(tab);
  } catch (liveError) {
    try {
      const cached = await readFlightsFromSupabase(tab);
      if (cached.length > 0) {
        return cached;
      }
    } catch {
      // No cache fallback available.
    }

    throw liveError instanceof Error ? liveError : new Error('Could not load flights.');
  }
}

export async function fetchFlightDetailFromSupabase(detailUrl: string): Promise<FlightDetail> {
  const { data, error } = await supabase
    .from('pdx_flight_details')
    .select('detail_json')
    .eq('detail_url', detailUrl)
    .maybeSingle();

  if (error) {
    console.error('fetchFlightDetailFromSupabase read error:', error);
  }

  if (data?.detail_json) {
    return data.detail_json as FlightDetail;
  }

  return fetchFlightDetail(detailUrl);
}

export function filterFlights(flights: FlightItem[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return flights;

  return flights.filter((flight) => {
    const haystack = `${flight.code} ${flight.city} ${flight.airline} ${flight.airportCode}`.toLowerCase();
    return haystack.includes(normalized);
  });
}
