import { supabase } from '../lib/supabase';
import { Profile } from '../types/user';

type ProfileRow = {
  id?: string;
  user_id?: string;
  display_name?: string | null;
  tsa_precheck_hint?: string | null;
  avatar_url?: string | null;
};

function mapProfileRow(row: ProfileRow): Profile {
  return {
    id: row.id ?? row.user_id ?? '',
    displayName: row.display_name?.trim() || 'Traveler',
    tsaPrecheckHint: row.tsa_precheck_hint ?? null,
    avatarUrl: row.avatar_url ?? null,
  };
}

export function getProfileInitials(displayName: string) {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function formatProfileDetail(profile: Profile) {
  if (profile.tsaPrecheckHint?.trim()) {
    return profile.tsaPrecheckHint.trim();
  }
  return 'PDX traveler';
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const byId = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (byId.error && byId.error.code !== 'PGRST116') {
    throw new Error(byId.error.message || 'Could not load profile.');
  }
  if (byId.data) {
    return mapProfileRow(byId.data as ProfileRow);
  }

  const byUserId = await supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle();
  if (byUserId.error) {
    throw new Error(byUserId.error.message || 'Could not load profile.');
  }

  return byUserId.data ? mapProfileRow(byUserId.data as ProfileRow) : null;
}

export async function updateProfile(
  userId: string,
  updates: Partial<Pick<Profile, 'displayName' | 'tsaPrecheckHint' | 'avatarUrl'>>,
): Promise<Profile> {
  const payload: ProfileRow = {
    display_name: updates.displayName,
    tsa_precheck_hint: updates.tsaPrecheckHint,
    avatar_url: updates.avatarUrl,
  };

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .maybeSingle();

  if (error || !data) {
    const fallback = await supabase
      .from('profiles')
      .update(payload)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    if (fallback.error || !fallback.data) {
      throw new Error(fallback.error?.message || error?.message || 'Could not update profile.');
    }

    return mapProfileRow(fallback.data as ProfileRow);
  }

  return mapProfileRow(data as ProfileRow);
}
