import { supabase } from '../lib/supabase';
import { SavedSpot } from '../types/user';

export type SavedSpotWithDetails = SavedSpot & {
  name: string;
  subtitle: string;
};

type SavedSpotRow = {
  id: string;
  spot_type: 'concession' | 'terminal_poi';
  spot_id: string;
  created_at?: string | null;
  saved_at?: string | null;
};

function mapSavedSpotRow(row: SavedSpotRow): SavedSpot {
  return {
    id: row.id,
    spotType: row.spot_type,
    spotId: row.spot_id,
    savedAt: row.saved_at ?? row.created_at ?? new Date().toISOString(),
  };
}

export async function fetchSavedSpots(userId: string): Promise<SavedSpot[]> {
  const { data, error } = await supabase
    .from('saved_spots')
    .select('id, spot_type, spot_id, created_at, saved_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Could not load saved spots.');
  }

  return (data ?? []).map((row) => mapSavedSpotRow(row as SavedSpotRow));
}

export async function saveSpot(
  userId: string,
  input: { spotType: 'concession' | 'terminal_poi'; spotId: string },
): Promise<SavedSpot> {
  const payload = {
    user_id: userId,
    spot_type: input.spotType,
    spot_id: input.spotId,
  };

  const { data, error } = await supabase
    .from('saved_spots')
    .insert(payload)
    .select('id, spot_type, spot_id, created_at, saved_at')
    .single();

  if (error) {
    throw new Error(error.message || 'Could not save spot.');
  }

  return mapSavedSpotRow(data as SavedSpotRow);
}

export async function deleteSavedSpot(userId: string, savedSpotId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_spots')
    .delete()
    .eq('user_id', userId)
    .eq('id', savedSpotId);

  if (error) {
    throw new Error(error.message || 'Could not remove saved spot.');
  }
}

export async function fetchSavedSpotsWithDetails(userId: string): Promise<SavedSpotWithDetails[]> {
  const spots = await fetchSavedSpots(userId);
  if (spots.length === 0) return [];

  const concessionIds = spots.filter((s) => s.spotType === 'concession').map((s) => s.spotId);
  const poiIds = spots.filter((s) => s.spotType === 'terminal_poi').map((s) => s.spotId);

  const [concessionsResult, poisResult] = await Promise.all([
    concessionIds.length > 0
      ? supabase.from('concessions').select('id, name, category').in('id', concessionIds)
      : Promise.resolve({ data: [], error: null }),
    poiIds.length > 0
      ? supabase.from('terminal_pois').select('id, name, concourse, gate').in('id', poiIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const concessionMap = new Map(
    (concessionsResult.data ?? []).map((row) => [
      String((row as { id: string }).id),
      row as { id: string; name: string; category?: string },
    ]),
  );
  const poiMap = new Map(
    (poisResult.data ?? []).map((row) => [
      String((row as { id: string }).id),
      row as { id: string; name: string; concourse?: string | null; gate?: string | null },
    ]),
  );

  return spots.map((spot) => {
    if (spot.spotType === 'concession') {
      const concession = concessionMap.get(spot.spotId);
      return {
        ...spot,
        name: concession?.name ?? 'Saved spot',
        subtitle: concession?.category ?? 'Concession',
      };
    }

    const poi = poiMap.get(spot.spotId);
    const location = [poi?.concourse ? `Concourse ${poi.concourse}` : null, poi?.gate ? `Gate ${poi.gate}` : null]
      .filter(Boolean)
      .join(' · ');

    return {
      ...spot,
      name: poi?.name ?? 'Saved place',
      subtitle: location || 'Terminal POI',
    };
  });
}

export async function isSpotSaved(
  userId: string,
  spotType: 'concession' | 'terminal_poi',
  spotId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('saved_spots')
    .select('id')
    .eq('user_id', userId)
    .eq('spot_type', spotType)
    .eq('spot_id', spotId)
    .maybeSingle();

  if (error) {
    return false;
  }

  return Boolean(data);
}

export async function countSavedSpots(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('saved_spots')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message || 'Could not count saved spots.');
  }

  return count ?? 0;
}
