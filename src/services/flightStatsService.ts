import { FlightDetail, FlightItem, FlightTab } from '../types/flight';
import { supabase } from '../lib/supabase';

const API_BASE = 'https://www.flightstats.com/v2/api-next/flight-tracker';
const PDX = 'PDX';
const FLIGHTSTATS_HEADERS = {
  Accept: 'application/json,text/html,*/*',
  'Accept-Language': 'en-US,en;q=0.9',
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const MIN_REQUEST_GAP_MS = 750;
const ENRICHMENT_LIMIT = 20;

let lastFlightStatsRequestAt = 0;
let requestChain: Promise<unknown> = Promise.resolve();
let listLoadInProgress = false;

function queueFlightStatsRequest<T>(task: () => Promise<T>, gapMs = MIN_REQUEST_GAP_MS): Promise<T> {
  const run = async () => {
    const now = Date.now();
    const waitMs = Math.max(0, gapMs - (now - lastFlightStatsRequestAt));
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    lastFlightStatsRequestAt = Date.now();
    return task();
  };

  const result = requestChain.then(run, run) as Promise<T>;
  requestChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function rateLimitedFetch(url: string, init: RequestInit = {}, gapMs = MIN_REQUEST_GAP_MS) {
  return queueFlightStatsRequest(() => fetch(url, init), gapMs);
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const trimmed = text.trim();

  if (trimmed.startsWith('<')) {
    throw new Error('FlightStats returned an unexpected response. Please try again.');
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Could not parse flights from FlightStats.');
  }
}

async function fetchJsonWithRetry<T>(url: string, init: RequestInit, retries = 4): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await rateLimitedFetch(url, init, MIN_REQUEST_GAP_MS + attempt * 200);
      const body = await parseJsonResponse<T>(response);

      if (!response.ok) {
        const message =
          typeof body === 'object' &&
          body !== null &&
          'error' in body &&
          typeof (body as { error?: { message?: string } }).error?.message === 'string'
            ? (body as { error: { message: string } }).error.message
            : 'Could not load flights from FlightStats.';
        throw new Error(message);
      }

      return body;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Could not load flights from FlightStats.');
      if (attempt < retries) {
        await sleep(900 * (attempt + 1));
      }
    }
  }

  throw lastError ?? new Error('Could not load flights from FlightStats.');
}

type FlightStatsFlight = {
  sortTime: string;
  departureTime?: { timeAMPM?: string; time24?: string };
  arrivalTime?: { timeAMPM?: string; time24?: string };
  carrier?: { fs?: string; name?: string; flightNumber?: string };
  operatedBy?: string | null;
  url?: string;
  airport?: { fs?: string; city?: string };
  isCodeshare?: boolean;
};

type FlightStatsResponse = {
  data?: {
    flights?: FlightStatsFlight[];
  };
  error?: {
    message?: string;
    code?: number;
  };
};

function getPdxToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
}

function tabToDirection(tab: FlightTab): 'departure' | 'arrival' {
  return tab === 'Departures' ? 'departure' : 'arrival';
}

function buildSupabaseFlightId(flight: FlightItem, direction: 'departure' | 'arrival') {
  return `${direction}-${flight.code}-${flight.scheduledAt}`;
}

function flightItemToSupabaseRow(flight: FlightItem, direction: 'departure' | 'arrival') {
  return {
    id: buildSupabaseFlightId(flight, direction),
    airport: PDX,
    direction,
    flight_code: flight.code,
    airline_code: flight.code.split(' ')[0] ?? flight.code,
    airline_name: flight.airline,
    city: flight.city,
    airport_code: flight.airportCode,
    display_time: flight.time,
    scheduled_at: flight.scheduledAt,
    status: flight.status,
    status_color: flight.statusColor,
    gate: flight.gate,
    detail_url: flight.detailUrl,
    operated_by: null,
    flight_date: getPdxToday(),
    synced_at: new Date().toISOString(),
  };
}

let supabaseWritesDisabled = false;
let loggedSupabaseWriteHelp = false;

function logSupabaseWriteError(context: string, error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: string }).code) : '';

  if (code === '42501') {
    supabaseWritesDisabled = true;
    if (!loggedSupabaseWriteHelp) {
      loggedSupabaseWriteHelp = true;
      console.error(
        '[pdx_flights] Supabase RLS blocked writes. Run supabase/enable-flight-writes.sql in the Supabase SQL Editor, then reload the app.',
      );
    }
    return;
  }

  console.error(`[pdx_flights] ${context}`, error);
}

export function writeFlightsToSupabase(flights: FlightItem[], direction: 'departure' | 'arrival') {
  if (flights.length === 0 || supabaseWritesDisabled) return;

  const rows = flights.map((flight) => flightItemToSupabaseRow(flight, direction));

  void supabase
    .from('pdx_flights')
    .upsert(rows, { onConflict: 'id' })
    .then(({ error }) => {
      if (error) logSupabaseWriteError('batch upsert failed', error);
    });
}

function writeFlightItemToSupabase(flight: FlightItem, direction: 'departure' | 'arrival') {
  if (supabaseWritesDisabled) return;
  void supabase
    .from('pdx_flights')
    .upsert(flightItemToSupabaseRow(flight, direction), { onConflict: 'id' })
    .then(({ error }) => {
      if (error) logSupabaseWriteError('single upsert failed', error);
    });
}

export function writeFlightDetailToSupabase(detailUrl: string, detail: FlightDetail) {
  if (supabaseWritesDisabled) return;
  void supabase
    .from('pdx_flight_details')
    .upsert(
      {
        detail_url: detailUrl,
        detail_json: detail,
        synced_at: new Date().toISOString(),
      },
      { onConflict: 'detail_url' },
    )
    .then(({ error }) => {
      if (error) logSupabaseWriteError('detail upsert failed', error);
    });
}

function writeEnrichedListItemToSupabase(
  flight: FlightItem,
  fields: Pick<FlightItem, 'status' | 'gate' | 'statusColor'>,
  tab: FlightTab,
) {
  writeFlightItemToSupabase({ ...flight, ...fields }, tabToDirection(tab));
}

function getPdxDateParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);

  return { year, month, day };
}

function formatDisplayTime(timeAMPM?: string) {
  if (!timeAMPM) return '—';
  return timeAMPM.toLowerCase().replace('am', 'a').replace('pm', 'p').replace(' ', '');
}

function formatFlightCode(flight: FlightStatsFlight) {
  const code = flight.carrier?.fs ?? '';
  const number = flight.carrier?.flightNumber ?? '';
  if (code && number) return `${code} ${number}`;
  return number || code || '—';
}

function mapFlight(flight: FlightStatsFlight, tab: FlightTab): FlightItem {
  const isDeparture = tab === 'Departures';
  const endpointTime = isDeparture ? flight.departureTime : flight.arrivalTime;
  const detailUrl = flight.url ?? '';

  return {
    id: detailUrl || `${formatFlightCode(flight)}-${flight.sortTime}`,
    time: formatDisplayTime(endpointTime?.timeAMPM),
    code: formatFlightCode(flight),
    city: flight.airport?.city ?? flight.airport?.fs ?? 'Unknown',
    airline: flight.carrier?.name ?? flight.carrier?.fs ?? 'Unknown airline',
    airportCode: flight.airport?.fs ?? '—',
    status: '—',
    statusColor: 'green',
    gate: '—',
    scheduledAt: flight.sortTime,
    detailUrl,
  };
}

export function mapDetailToListFields(
  detail: FlightDetail,
  tab: FlightTab,
): Pick<FlightItem, 'status' | 'gate' | 'statusColor'> {
  const airport = tab === 'Departures' ? detail.departure : detail.arrival;
  const gate = airport.gate ? `Gate ${airport.gate}` : 'Gate —';

  let status = detail.status;
  if (detail.statusDescription && /delay/i.test(detail.statusDescription)) {
    status = detail.statusDescription;
  } else if (status === 'Scheduled') {
    status = 'On time';
  }

  return {
    status,
    gate,
    statusColor: detail.statusColor,
  };
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    const error = new Error('Aborted');
    error.name = 'AbortError';
    throw error;
  }
}

const listFieldCache = new Map<string, Pick<FlightItem, 'status' | 'gate' | 'statusColor'>>();
const detailCache = new Map<string, FlightDetail>();

function applyCachedListFields(flights: FlightItem[]) {
  return flights.map((flight) => {
    if (!flight.detailUrl) return flight;

    const cached = listFieldCache.get(flight.detailUrl);
    return cached ? { ...flight, ...cached } : flight;
  });
}

function getFlightsToEnrich(flights: FlightItem[], limit = ENRICHMENT_LIMIT) {
  const now = Date.now();

  return [...flights]
    .filter((flight) => flight.detailUrl && !listFieldCache.has(flight.detailUrl))
    .sort(
      (a, b) =>
        Math.abs(new Date(a.scheduledAt).getTime() - now) -
        Math.abs(new Date(b.scheduledAt).getTime() - now),
    )
    .slice(0, limit);
}

async function fetchFlightListFields(detailUrl: string, tab: FlightTab, signal?: AbortSignal) {
  throwIfAborted(signal);

  const cached = listFieldCache.get(detailUrl);
  if (cached) return cached;

  while (listLoadInProgress) {
    throwIfAborted(signal);
    await sleep(250);
  }

  const detail = await fetchFlightDetail(detailUrl, signal);
  const fields = mapDetailToListFields(detail, tab);
  listFieldCache.set(detailUrl, fields);
  return fields;
}

export async function enrichFlightItems(
  flights: FlightItem[],
  tab: FlightTab,
  options: {
    signal?: AbortSignal;
    onItemEnriched?: (id: string, fields: Pick<FlightItem, 'status' | 'gate' | 'statusColor'>) => void;
    concurrency?: number;
  } = {},
) {
  const { signal, onItemEnriched, concurrency = 1 } = options;
  const queue = getFlightsToEnrich(flights);

  async function worker() {
    while (queue.length > 0) {
      if (signal?.aborted || listLoadInProgress) return;

      const flight = queue.shift();
      if (!flight) return;

      try {
        const fields = await fetchFlightListFields(flight.detailUrl, tab, signal);
        if (signal?.aborted) return;
        writeEnrichedListItemToSupabase(flight, fields, tab);
        onItemEnriched?.(flight.id, fields);
      } catch {
        // Keep placeholder values when a detail request fails.
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
}

export function waitForFlightStatsQueue() {
  return requestChain;
}

type FlightStatsAirportTimes = {
  scheduled?: {
    time?: string;
    ampm?: string;
    timezone?: string;
  };
  estimatedActual?: {
    title?: string;
    time?: string;
    ampm?: string;
    timezone?: string;
  };
};

type FlightStatsDetailAirport = {
  fs?: string;
  name?: string;
  city?: string;
  state?: string;
  country?: string;
  gate?: string | null;
  terminal?: string | null;
  baggage?: string | null;
  times?: FlightStatsAirportTimes;
  date?: string;
};

type FlightStatsDetailFlight = {
  flightId?: number;
  operatedBy?: string | null;
  isTracking?: boolean;
  flightNote?: {
    phase?: string;
    message?: string;
    canceled?: boolean;
    tracking?: boolean;
    landed?: boolean;
  };
  schedule?: {
    tookOff?: string;
    landing?: string;
  };
  status?: {
    status?: string;
    statusDescription?: string;
    color?: string;
    lastUpdatedText?: string;
    finalStatus?: string;
    diverted?: boolean;
    delay?: {
      departure?: { minutes?: number };
      arrival?: { minutes?: number };
    };
  };
  resultHeader?: {
    carrier?: { fs?: string; name?: string };
    flightNumber?: string;
  };
  departureAirport?: FlightStatsDetailAirport;
  arrivalAirport?: FlightStatsDetailAirport;
  additionalFlightInfo?: {
    equipment?: {
      iata?: string;
      name?: string;
    };
    flightDuration?: string;
  };
  codeshares?: Array<{
    fs?: string;
    name?: string;
    flightNumber?: string;
  }>;
  positional?: {
    flexTrack?: {
      tailNumber?: string;
      callsign?: string;
      positions?: Array<{
        altitudeFt?: number;
        speedMph?: number;
      }>;
    };
  };
};

type FlightStatsScheduleDay = {
  date1?: string;
  date2?: string;
  day?: string;
  flights?: Array<{
    departureAirport?: { fs?: string; city?: string };
    arrivalAirport?: { fs?: string; city?: string };
    departureTime?: string;
    departureTimeAmPm?: string;
    departureTimezone?: string;
    arrivalTime?: string;
    arrivalTimeAmPm?: string;
    arrivalTimezone?: string;
  }>;
};

type FlightTrackerPayload = {
  flight?: FlightStatsDetailFlight;
  otherDays?: FlightStatsScheduleDay[];
};

function formatAirportTime(times?: FlightStatsAirportTimes, useActual = false) {
  const slot = useActual ? times?.estimatedActual : times?.scheduled;
  if (!slot?.time) return undefined;

  const ampm = slot.ampm ? ` ${slot.ampm}` : '';
  const timezone = slot.timezone ? ` ${slot.timezone}` : '';
  return `${slot.time}${ampm}${timezone}`.trim();
}

function formatDateLabel(date?: string) {
  if (!date) return '—';

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Los_Angeles',
  });
}

function formatScheduleTimestamp(value?: string) {
  if (!value) return undefined;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Los_Angeles',
    timeZoneName: 'short',
  });
}

function formatScheduleLegTime(time?: string, ampm?: string, timezone?: string) {
  if (!time) return '—';
  const suffix = [ampm, timezone].filter(Boolean).join(' ');
  return suffix ? `${time} ${suffix}` : time;
}

function mapScheduleDays(days?: FlightStatsScheduleDay[]) {
  return (
    days?.map((day) => ({
      dateLabel: day.date1 ?? day.date2 ?? '—',
      dayLabel: day.day ?? '—',
      flights:
        day.flights?.map((leg) => ({
          departureCode: leg.departureAirport?.fs ?? '—',
          departureCity: leg.departureAirport?.city ?? 'Unknown',
          departureTime: formatScheduleLegTime(
            leg.departureTime,
            leg.departureTimeAmPm,
            leg.departureTimezone,
          ),
          arrivalCode: leg.arrivalAirport?.fs ?? '—',
          arrivalCity: leg.arrivalAirport?.city ?? 'Unknown',
          arrivalTime: formatScheduleLegTime(leg.arrivalTime, leg.arrivalTimeAmPm, leg.arrivalTimezone),
        })) ?? [],
    })) ?? []
  );
}

function mapAirportDetail(airport?: FlightStatsDetailAirport) {
  return {
    code: airport?.fs ?? '—',
    name: airport?.name ?? 'Unknown airport',
    city: airport?.city ?? 'Unknown',
    state: airport?.state,
    country: airport?.country,
    gate: airport?.gate,
    terminal: airport?.terminal,
    baggage: airport?.baggage,
    scheduledTime: formatAirportTime(airport?.times) ?? '—',
    actualTime: formatAirportTime(airport?.times, true),
    actualLabel: airport?.times?.estimatedActual?.title,
    dateLabel: formatDateLabel(airport?.date),
  };
}

function parseNextDataFromHtml(html: string) {
  const marker = '__NEXT_DATA__ = ';
  const start = html.indexOf(marker);
  if (start === -1) {
    throw new Error('FlightStats returned an unexpected response. Please try again.');
  }

  const chunk = html.slice(start + marker.length);
  const end = chunk.indexOf(';__NEXT_LOADED_PAGES__');
  if (end === -1) {
    throw new Error('FlightStats returned an unexpected response. Please try again.');
  }

  return JSON.parse(chunk.slice(0, end)) as {
    props?: {
      initialState?: {
        flightTracker?: FlightTrackerPayload & {
          route?: { flights?: FlightStatsFlight[] };
        };
      };
    };
  };
}

function parseFlightTrackerFromHtml(html: string): FlightTrackerPayload {
  const payload = parseNextDataFromHtml(html);
  const tracker = payload.props?.initialState?.flightTracker;

  if (!tracker?.flight) {
    throw new Error('FlightStats returned an unexpected response. Please try again.');
  }

  return {
    flight: tracker.flight,
    otherDays: tracker.otherDays,
  };
}

async function fetchFlightsFromHtmlBoard(tab: FlightTab): Promise<FlightStatsFlight[]> {
  const board = tab === 'Departures' ? 'departures' : 'arrivals';
  const url = `https://www.flightstats.com/v2/flight-tracker/${board}/PDX`;

  const response = await rateLimitedFetch(
    url,
    {
      headers: {
        ...FLIGHTSTATS_HEADERS,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Referer: 'https://www.flightstats.com/v2/flight-tracker/departures/PDX',
      },
    },
    MIN_REQUEST_GAP_MS,
  );

  const html = await response.text();
  if (html.trim().startsWith('<') && !html.includes('__NEXT_DATA__')) {
    throw new Error('FlightStats returned an unexpected response. Please try again.');
  }

  const payload = parseNextDataFromHtml(html);
  const flights = payload.props?.initialState?.flightTracker?.route?.flights ?? [];

  if (flights.length === 0) {
    throw new Error('No flights returned for PDX today.');
  }

  return flights;
}

async function fetchFlightStatsList(tab: FlightTab): Promise<FlightStatsFlight[]> {
  try {
    const morning = await fetchFlightStatsChunk(tab, 0);
    const evening = await fetchFlightStatsChunk(tab, 12);
    return [...morning, ...evening];
  } catch {
    return fetchFlightsFromHtmlBoard(tab);
  }
}

function mapFlightDetail(flight: FlightStatsDetailFlight, otherDays?: FlightStatsScheduleDay[]): FlightDetail {
  const carrierCode = flight.resultHeader?.carrier?.fs ?? '';
  const flightNumber = flight.resultHeader?.flightNumber ?? '';
  const flightCode =
    carrierCode && flightNumber ? `${carrierCode} ${flightNumber}` : flightNumber || carrierCode || '—';
  const lastPosition = flight.positional?.flexTrack?.positions?.[0];

  return {
    flightCode,
    airline: flight.resultHeader?.carrier?.name ?? 'Unknown airline',
    operatedBy: flight.operatedBy ?? null,
    status: flight.status?.status ?? 'Unknown',
    statusDescription: flight.status?.statusDescription ?? null,
    statusColor: flight.status?.color ?? 'green',
    finalStatus: flight.status?.finalStatus,
    diverted: flight.status?.diverted,
    canceled: flight.flightNote?.canceled,
    delay: {
      departureMinutes: flight.status?.delay?.departure?.minutes,
      arrivalMinutes: flight.status?.delay?.arrival?.minutes,
    },
    departure: mapAirportDetail(flight.departureAirport),
    arrival: mapAirportDetail(flight.arrivalAirport),
    equipmentCode: flight.additionalFlightInfo?.equipment?.iata,
    equipmentName: flight.additionalFlightInfo?.equipment?.name,
    flightDuration: flight.additionalFlightInfo?.flightDuration,
    codeshares:
      flight.codeshares?.map((share) => ({
        airline: share.name ?? share.fs ?? 'Unknown airline',
        code: share.fs ?? '—',
        flightNumber: share.flightNumber ?? '—',
      })) ?? [],
    lastUpdated: flight.status?.lastUpdatedText,
    phase: flight.flightNote?.phase,
    trackingMessage: flight.flightNote?.message,
    tailNumber: flight.positional?.flexTrack?.tailNumber,
    callsign: flight.positional?.flexTrack?.callsign,
    altitudeFt: lastPosition?.altitudeFt,
    speedMph: lastPosition?.speedMph,
    isTracking: flight.isTracking ?? flight.flightNote?.tracking,
    tookOff: formatScheduleTimestamp(flight.schedule?.tookOff),
    landing: formatScheduleTimestamp(flight.schedule?.landing),
    scheduleDays: mapScheduleDays(otherDays),
  };
}

export async function fetchFlightDetail(detailUrl: string, signal?: AbortSignal): Promise<FlightDetail> {
  if (!detailUrl) {
    throw new Error('Flight detail is unavailable for this listing.');
  }

  const cached = detailCache.get(detailUrl);
  if (cached) return cached;

  const url = `https://www.flightstats.com/v2${detailUrl}`;
  const response = await rateLimitedFetch(
    url,
    {
      headers: {
        ...FLIGHTSTATS_HEADERS,
        Accept: 'text/html,application/json,*/*',
        Referer: `https://www.flightstats.com/v2${detailUrl.split('?')[0]}`,
      },
      signal,
    },
    MIN_REQUEST_GAP_MS + 150,
  );

  if (!response.ok) {
    throw new Error('Could not load flight details from FlightStats.');
  }

  const html = await response.text();
  if (html.trim().startsWith('<') && !html.includes('__NEXT_DATA__')) {
    throw new Error('FlightStats returned an unexpected response. Please try again.');
  }

  const tracker = parseFlightTrackerFromHtml(html);
  const detail = mapFlightDetail(tracker.flight!, tracker.otherDays);
  detailCache.set(detailUrl, detail);
  writeFlightDetailToSupabase(detailUrl, detail);
  return detail;
}

async function fetchFlightStatsChunk(tab: FlightTab, startHour: number) {
  const type = tab === 'Departures' ? 'dep' : 'arr';
  const referer =
    tab === 'Departures'
      ? 'https://www.flightstats.com/v2/flight-tracker/departures/PDX'
      : 'https://www.flightstats.com/v2/flight-tracker/arrivals/PDX';
  const { year, month, day } = getPdxDateParts();
  const url = `${API_BASE}/${type}/${PDX}/${year}/${month}/${day}/${startHour}?numHours=12`;

  const body = await fetchJsonWithRetry<FlightStatsResponse>(url, {
    headers: {
      ...FLIGHTSTATS_HEADERS,
      Accept: 'application/json',
      Referer: referer,
    },
  });

  if (body.error) {
    throw new Error(body.error.message ?? 'Could not load flights from FlightStats.');
  }

  return body.data?.flights ?? [];
}

function dedupeFlights(flights: FlightStatsFlight[]) {
  const seen = new Set<string>();

  return flights.filter((flight) => {
    if (flight.isCodeshare) return false;

    const key = flight.url ?? `${flight.carrier?.fs}-${flight.carrier?.flightNumber}-${flight.sortTime}`;
    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

export async function fetchPdxFlights(tab: FlightTab): Promise<FlightItem[]> {
  listLoadInProgress = true;

  try {
    const rawFlights = await fetchFlightStatsList(tab);

    const flights = dedupeFlights(rawFlights)
      .map((flight) => mapFlight(flight, tab))
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

    if (flights.length === 0) {
      throw new Error('No flights returned for PDX today.');
    }

    const mapped = applyCachedListFields(flights);
    writeFlightsToSupabase(mapped, tabToDirection(tab));
    return mapped;
  } finally {
    listLoadInProgress = false;
  }
}

export async function fetchPdxFlightsEnriched(tab: FlightTab): Promise<FlightItem[]> {
  const flights = await fetchPdxFlights(tab);
  const byId = new Map(flights.map((flight) => [flight.id, flight]));

  await enrichFlightItems(flights, tab, {
    concurrency: 1,
    onItemEnriched: (id, fields) => {
      const current = byId.get(id);
      if (current) {
        byId.set(id, { ...current, ...fields });
      }
    },
  });

  return flights.map((flight) => byId.get(flight.id) ?? flight);
}

export function filterFlights(flights: FlightItem[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return flights;

  return flights.filter((flight) => {
    const haystack = `${flight.code} ${flight.city} ${flight.airline} ${flight.airportCode}`.toLowerCase();
    return haystack.includes(normalized);
  });
}
