import { FlightTab } from './flight';

export type Profile = {
  id: string;
  displayName: string;
  tsaPrecheckHint: string | null;
  avatarUrl: string | null;
};

export type TrackedFlight = {
  id: string;
  detailUrl: string;
  code: string;
  airlineCode: string;
  tab: FlightTab;
  scheduledAt: string;
};

export type SavedFlight = {
  id: string;
  detailUrl: string;
  flightCode: string | null;
  label: string | null;
  savedAt: string;
};

export type SavedSpot = {
  id: string;
  spotType: 'concession' | 'terminal_poi';
  spotId: string;
  savedAt: string;
  name?: string;
};

export type TerminalPoi = {
  id: string;
  name: string;
  type: string;
  concourse: string | null;
  gate: string | null;
  subtitle: string | null;
  mapX: number | null;
  mapY: number | null;
};

export type SecurityWaitTime = {
  id: string;
  checkpointName: string;
  waitMinutes: number;
  statusLabel: string | null;
  updatedAt: string;
};
