# PDX Flights Sync — Architecture Notes

## How it works (app-side cache)

The Edge Function + pg_cron approach does **not** work — FlightStats blocks Supabase server IP ranges.

Instead, each app instance that successfully reads FlightStats **writes parsed data into Supabase** using the anon key. Other users then read from the DB.

```
User A phone
  ├─ Fetch FlightStats (list + enrich status/gate)
  ├─ Show flights immediately in UI
  └─ Fire-and-forget upsert → public.pdx_flights + pdx_flight_details

User B phone
  ├─ Try FlightStats (same flow, refreshes cache)
  └─ If FlightStats fails → read last snapshot from Supabase
```

## Required SQL

Run **`supabase/enable-flight-writes.sql`** in the SQL Editor (anon upsert policies).
Run **`supabase/enable-public-read.sql`** if concessions/flights read policies are missing.

## Tables

| Table | Purpose |
|---|---|
| `public.pdx_flights` | One row per flight (departure or arrival) |
| `public.pdx_flight_details` | Full detail JSON per `detail_url` |

Stable row id: `{direction}-{flight_code}-{scheduled_at}` (e.g. `departure-AS 1042-2026-06-20T18:20:00.000Z`).

## App files

| File | Role |
|---|---|
| `src/services/flightStatsService.ts` | Fetches FlightStats, enriches, writes to Supabase (non-blocking) |
| `src/services/flightsService.ts` | UI entry: live fetch + Supabase fallback on read |
| Screens | Unchanged — still call `flightsService.ts` |

## Edge Function / cron

`sync-pdx-flights` and pg_cron can be disabled — they cannot reach FlightStats from eu-west-1.
