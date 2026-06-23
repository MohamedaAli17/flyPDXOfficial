import { supabase } from '../lib/supabase';
import { SecurityWaitTime } from '../types/user';

type SecurityWaitRow = {
  id: string;
  checkpoint_name?: string | null;
  name?: string | null;
  wait_minutes?: number | null;
  status_label?: string | null;
  status_text?: string | null;
  updated_at?: string | null;
};

function mapSecurityWaitRow(row: SecurityWaitRow): SecurityWaitTime {
  return {
    id: row.id,
    checkpointName: row.checkpoint_name ?? row.name ?? 'Security checkpoint',
    waitMinutes: row.wait_minutes ?? 0,
    statusLabel: row.status_label ?? row.status_text ?? null,
    updatedAt: row.updated_at ?? new Date().toISOString(),
  };
}

export async function fetchSecurityWaitTimes(): Promise<SecurityWaitTime[]> {
  const { data, error } = await supabase
    .from('security_wait_times')
    .select('id, checkpoint_name, name, wait_minutes, status_label, status_text, updated_at')
    .order('wait_minutes', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Could not load security wait times.');
  }

  return (data ?? []).map((row) => mapSecurityWaitRow(row as SecurityWaitRow));
}

export function getFeaturedSecurityWait(times: SecurityWaitTime[]) {
  if (times.length === 0) {
    return {
      checkpointName: 'South Checkpoint',
      waitMinutes: null as number | null,
      statusLabel: 'No data yet',
    };
  }

  const featured = [...times].sort((a, b) => a.waitMinutes - b.waitMinutes)[0];
  return {
    checkpointName: featured.checkpointName,
    waitMinutes: featured.waitMinutes,
    statusLabel: featured.statusLabel ?? 'Updated recently',
  };
}

export async function submitSecurityWaitUpdate(
  checkpointId: string,
  waitMinutes: number,
  statusLabel?: string,
): Promise<void> {
  const payload = {
    wait_minutes: waitMinutes,
    status_label: statusLabel ?? null,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('security_wait_times').update(payload).eq('id', checkpointId);

  if (error) {
    throw new Error(error.message || 'Could not update security wait time.');
  }
}
