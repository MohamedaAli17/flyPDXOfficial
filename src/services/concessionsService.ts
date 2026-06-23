import { colors } from '../theme/colors';
import { ConcessionItem } from '../types/concession';
import { supabase } from '../lib/supabase';
import { fetchConcessionIdsWithMenus } from './menuService';

const TAG_COLORS: Record<string, string> = {
  BAR: colors.purple,
  BREAKFAST: colors.orange,
  BURGERS: colors.orange,
  'FULL SERVICE': colors.teal,
  'COUNTER SERVICE': colors.teal,
  DESSERT: colors.pink,
  'GLUTEN FREE': colors.green,
  COFFEE: colors.brown,
  DINING: colors.teal,
  SHOPPING: colors.purple,
  SERVICES: colors.navy,
};

function tagColorFor(label: string, category: string) {
  const key = label.toUpperCase();
  if (TAG_COLORS[key]) return TAG_COLORS[key];

  const categoryKey = category.toUpperCase();
  if (categoryKey === 'SHOPPING') return colors.purple;
  if (categoryKey === 'SERVICES') return colors.navy;
  return colors.teal;
}

function normalizeTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((tag) => String(tag).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return [raw.trim()];
  }
  return [];
}

function formatCategoryLabel(category: string, tags: string[]) {
  if (tags.length > 0) {
    return tags.slice(0, 3).join(' • ');
  }
  return category;
}

function formatTag(tags: string[], category: string) {
  if (tags.length > 0) {
    const first = tags[0].toUpperCase();
    return first.length > 12 ? first.slice(0, 11) : first;
  }
  return category.toUpperCase().slice(0, 10);
}

function mapConcessionRow(row: Record<string, unknown>, menuIds: Set<string>): ConcessionItem {
  const id = row.id;
  const name = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'Unnamed spot';
  const category = typeof row.category === 'string' && row.category.trim() ? row.category.trim() : 'Dining';
  const tags = normalizeTags(row.tags);
  const tag = formatTag(tags, category);
  const imageUrl = typeof row.image_url === 'string' ? row.image_url : null;
  const locationDetail = typeof row.location_detail === 'string' ? row.location_detail : null;
  const status = typeof row.status === 'string' ? row.status : null;
  const sourceUrl = typeof row.source_url === 'string' ? row.source_url : null;
  const website = typeof row.website === 'string' ? row.website : null;
  const concessionId = String(id ?? name);

  return {
    id: concessionId,
    name,
    category,
    tags,
    categoryLabel: formatCategoryLabel(category, tags),
    tag,
    tagColor: tagColorFor(tag, category),
    preSecurity: row.pre_security === true,
    postSecurity: row.post_security === true,
    locationDetail,
    status,
    sourceUrl,
    website,
    hasMenu: menuIds.has(concessionId),
    imageUrl,
  };
}

export async function fetchConcessions(): Promise<ConcessionItem[]> {
  const [menuIds, concessionsResult] = await Promise.all([
    fetchConcessionIdsWithMenus().catch(() => new Set<string>()),
    supabase
      .from('concessions')
      .select(
        'id, name, category, tags, pre_security, post_security, location_detail, status, source_url, website, image_url',
        { count: 'exact' },
      )
      .order('name', { ascending: true }),
  ]);

  const { data, error, count } = concessionsResult;

  if (error) {
    throw new Error(error.message);
  }

  if ((count ?? 0) === 0 && (data ?? []).length === 0) {
    throw new Error(
      'No concessions are visible to the app. In Supabase, run supabase/enable-public-read.sql to allow public reads.',
    );
  }

  return (data ?? []).map((row) => mapConcessionRow(row as Record<string, unknown>, menuIds));
}

export function filterConcessions(items: ConcessionItem[], filter: string) {
  if (filter === 'All') return items;
  return items.filter((item) => item.category.toLowerCase() === filter.toLowerCase());
}

export const DINE_FILTERS = ['All', 'Dining', 'Shopping', 'Services'] as const;
