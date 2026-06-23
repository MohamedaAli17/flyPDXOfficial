export type FlightItem = {
  id: string;
  time: string;
  code: string;
  city: string;
  airline: string;
  airportCode: string;
  status: string;
  statusColor: string;
  gate: string;
  scheduledAt: string;
  detailUrl: string;
};

export type FlightTab = 'Departures' | 'Arrivals';

export type FlightAirportDetail = {
  code: string;
  name: string;
  city: string;
  state?: string;
  country?: string;
  gate?: string | null;
  terminal?: string | null;
  baggage?: string | null;
  scheduledTime: string;
  actualTime?: string;
  actualLabel?: string;
  dateLabel: string;
};

export type FlightCodeshare = {
  airline: string;
  code: string;
  flightNumber: string;
};

export type FlightScheduleLeg = {
  departureCode: string;
  departureCity: string;
  departureTime: string;
  arrivalCode: string;
  arrivalCity: string;
  arrivalTime: string;
};

export type FlightScheduleDay = {
  dateLabel: string;
  dayLabel: string;
  flights: FlightScheduleLeg[];
};

export type FlightDetail = {
  flightCode: string;
  airline: string;
  operatedBy: string | null;
  status: string;
  statusDescription: string | null;
  statusColor: string;
  finalStatus?: string;
  diverted?: boolean;
  canceled?: boolean;
  delay?: {
    departureMinutes?: number;
    arrivalMinutes?: number;
  };
  departure: FlightAirportDetail;
  arrival: FlightAirportDetail;
  equipmentCode?: string;
  equipmentName?: string;
  flightDuration?: string;
  codeshares: FlightCodeshare[];
  lastUpdated?: string;
  phase?: string;
  trackingMessage?: string;
  tailNumber?: string;
  callsign?: string;
  altitudeFt?: number;
  speedMph?: number;
  isTracking?: boolean;
  tookOff?: string;
  landing?: string;
  scheduleDays: FlightScheduleDay[];
};
