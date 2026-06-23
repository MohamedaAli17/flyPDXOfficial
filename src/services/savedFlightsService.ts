import { supabase } from '../lib/supabase';
import { SavedFlight } from '../types/user';

type SavedFlightRow = {
  id: string;
  detail_url: string;
  flight_code?: string | null;
  label?: string | null;
  created_at?: string | null;
  saved_at?: string | null;
};

function mapSavedFlightRow(row: SavedFlightRow): SavedFlight {
  return {
    id: row.id,
    detailUrl: row.detail_url,
    flightCode: row.flight_code ?? null,
    label: row.label ?? null,
    savedAt: row.saved_at ?? row.created_at ?? new Date().toISOString(),
  };
}

export async function fetchSavedFlights(userId: string): Promise<SavedFlight[]> {
  const { data, error } = await supabase
    .from('saved_flights')
    .select('id, detail_url, flight_code, label, created_at, saved_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Could not load saved flights.');
  }

  return (data ?? []).map((row) => mapSavedFlightRow(row as SavedFlightRow));
}

export async function saveFlight(
  userId: string,
  detailUrl: string,
  flightCode?: string | null,
  label?: string | null
): Promise<void> {
  const { error } = await supabase.from('saved_flights').upsert(
    {
      user_id: userId,
      detail_url: detailUrl,
      flight_code: flightCode ?? null,
      label: label ?? null,
    },
    { onConflict: 'user_id,detail_url' }
  );

  if (error) {
    throw new Error(error.message || 'Could not save flight.');
  }
}

export async function deleteSavedFlight(userId: string, savedFlightId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_flights')
    .delete()
    .eq('user_id', userId)
    .eq('id', savedFlightId);

  if (error) {
    throw new Error(error.message || 'Could not remove saved flight.');
  }
}

export async function isFlightSaved(userId: string, detailUrl: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('saved_flights')
    .select('id')
    .eq('user_id', userId)
    .eq('detail_url', detailUrl)
    .maybeSingle();

  if (error) {
    return false;
  }

  return Boolean(data);
}

export async function countSavedFlights(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('saved_flights')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message || 'Could not count saved flights.');
  }

  return count ?? 0;
}
