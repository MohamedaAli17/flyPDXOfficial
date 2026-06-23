import { supabase } from '../lib/supabase';
import { MenuCategoryGroup, MenuItem } from '../types/menu';

type MenuItemRow = {
  id: string;
  concession_id: string;
  category?: string | null;
  name: string;
  description?: string | null;
  price_usd?: number | null;
  price_display?: string | null;
  is_available?: boolean | null;
};

const MENU_ITEM_COLUMNS =
  'id, concession_id, category, name, description, price_usd, price_display, is_available';

function mapMenuItemRow(row: MenuItemRow): MenuItem {
  return {
    id: row.id,
    concessionId: row.concession_id,
    category: row.category?.trim() || 'Menu',
    name: row.name,
    description: row.description ?? null,
    priceUsd: row.price_usd ?? null,
    priceDisplay: row.price_display ?? null,
    isAvailable: row.is_available !== false,
  };
}

function isUnavailableFilter(row: MenuItemRow) {
  return row.is_available !== false;
}

export function formatMenuPrice(item: MenuItem) {
  if (item.priceUsd != null) {
    return `$${item.priceUsd.toFixed(2)}`;
  }
  if (item.priceDisplay?.trim()) {
    return item.priceDisplay.trim();
  }
  return '—';
}

export function groupMenuItemsByCategory(items: MenuItem[]): MenuCategoryGroup[] {
  const groups = new Map<string, MenuItem[]>();

  for (const item of items) {
    const existing = groups.get(item.category) ?? [];
    existing.push(item);
    groups.set(item.category, existing);
  }

  return [...groups.entries()]
    .map(([category, categoryItems]) => ({
      category,
      items: categoryItems,
    }))
    .sort((a, b) => a.category.localeCompare(b.category));
}

async function queryMenuItems(filter: { column: 'concession_id' | 'concession_name'; value: string }) {
  const query = supabase
    .from('menu_items')
    .select(MENU_ITEM_COLUMNS)
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  const { data, error } =
    filter.column === 'concession_id'
      ? await query.eq('concession_id', filter.value)
      : await query.ilike('concession_name', filter.value);

  if (error) {
    throw new Error(error.message || 'Could not load menu.');
  }

  return (data ?? []).filter(isUnavailableFilter).map((row) => mapMenuItemRow(row as MenuItemRow));
}

export async function fetchMenuItems(
  concessionId: string,
  concessionName?: string | null,
): Promise<MenuItem[]> {
  const byId = await queryMenuItems({ column: 'concession_id', value: concessionId });
  if (byId.length > 0) {
    return byId;
  }

  if (concessionName?.trim()) {
    return queryMenuItems({ column: 'concession_name', value: concessionName.trim() });
  }

  return [];
}

export async function fetchConcessionIdsWithMenus(): Promise<Set<string>> {
  const { data, error } = await supabase.from('menu_items').select('concession_id');

  if (error) {
    throw new Error(error.message || 'Could not load menu availability.');
  }

  return new Set(
    (data ?? [])
      .map((row) => (row as { concession_id?: string | null }).concession_id)
      .filter((id): id is string => Boolean(id)),
  );
}
