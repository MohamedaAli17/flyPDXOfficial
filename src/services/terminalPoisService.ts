import { supabase } from '../lib/supabase';
import { TerminalPoi } from '../types/user';

type TerminalPoiRow = {
  id: string;
  name: string;
  type: string;
  concourse?: string | null;
  gate?: string | null;
  subtitle?: string | null;
  description?: string | null;
  map_x?: number | null;
  map_y?: number | null;
};

function mapTerminalPoiRow(row: TerminalPoiRow): TerminalPoi {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    concourse: row.concourse ?? null,
    gate: row.gate ?? null,
    subtitle: row.subtitle ?? row.description ?? null,
    mapX: row.map_x ?? null,
    mapY: row.map_y ?? null,
  };
}

export const MAP_FILTERS = ['Gates', 'Food', 'Restrooms', 'Shops'] as const;
export type MapFilter = (typeof MAP_FILTERS)[number];

const FILTER_TYPE_MAP: Record<MapFilter, string[]> = {
  Gates: ['gate'],
  Food: ['food', 'dining', 'coffee', 'restaurant'],
  Restrooms: ['restroom', 'restrooms', 'bathroom'],
  Shops: ['shop', 'shopping', 'retail'],
};

export function filterPoisByType(pois: TerminalPoi[], filter: MapFilter) {
  const allowed = FILTER_TYPE_MAP[filter];
  return pois.filter((poi) => allowed.includes(poi.type.toLowerCase()));
}

export function filterPoisBySearch(pois: TerminalPoi[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return pois;

  return pois.filter((poi) => {
    const haystack = [poi.name, poi.type, poi.concourse, poi.gate, poi.subtitle]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalized);
  });
}

export async function fetchTerminalPois(): Promise<TerminalPoi[]> {
  const { data, error } = await supabase
    .from('terminal_pois')
    .select('id, name, type, concourse, gate, subtitle, description, map_x, map_y')
    .order('name', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Could not load terminal map data.');
  }

  return (data ?? []).map((row) => mapTerminalPoiRow(row as TerminalPoiRow));
}

export function getNearbyPois(pois: TerminalPoi[], gateLabel?: string | null, limit = 3) {
  if (!gateLabel) {
    return pois.filter((poi) => poi.type !== 'gate').slice(0, limit);
  }

  const normalizedGate = gateLabel.replace(/^gate\s*/i, '').trim().toUpperCase();
  const concourse = normalizedGate.charAt(0);

  return pois
    .filter((poi) => poi.type !== 'gate')
    .filter((poi) => !poi.concourse || poi.concourse.toUpperCase() === concourse)
    .slice(0, limit);
}

export function formatPoiSubtitle(poi: TerminalPoi) {
  const parts = [poi.subtitle, poi.concourse ? `Concourse ${poi.concourse}` : null, poi.gate ? `Gate ${poi.gate}` : null]
    .filter(Boolean)
    .map(String);

  return parts.length > 0 ? parts.join(' · ') : 'PDX terminal';
}

export function getPoiIcon(poi: TerminalPoi) {
  switch (poi.type.toLowerCase()) {
    case 'restroom':
    case 'restrooms':
    case 'bathroom':
      return { icon: 'WC', iconType: 'text' as const, iconBg: '#E0F2FE' };
    case 'food':
    case 'dining':
    case 'coffee':
    case 'restaurant':
      return { icon: '☕', iconType: 'emoji' as const, iconBg: '#FFEDD5' };
    case 'shop':
    case 'shopping':
    case 'retail':
      return { icon: '🛍', iconType: 'emoji' as const, iconBg: '#F3E8FF' };
    case 'lounge':
      return { icon: '★', iconType: 'emoji' as const, iconBg: '#EDE9FE' };
    default:
      return { icon: '•', iconType: 'text' as const, iconBg: '#ECFEFF' };
  }
}
