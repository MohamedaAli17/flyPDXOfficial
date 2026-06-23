export type PdxWeather = {
  tempF: number;
  feelsLikeF: number;
  condition: string;
  label: string;
  subtitle: string;
};

type WeatherApiResponse = {
  location?: {
    name?: string;
    region?: string;
  };
  current?: {
    temp_f?: number;
    feelslike_f?: number;
    condition?: {
      text?: string;
    };
    wind_mph?: number;
    wind_dir?: string;
  };
  error?: {
    message?: string;
  };
};

const API_KEY = process.env.EXPO_PUBLIC_WEATHERAPI_KEY?.trim();
const PDX_QUERY = '45.5898,-122.5951';

let cachedWeather: { data: PdxWeather; fetchedAt: number } | null = null;
const CACHE_MS = 10 * 60 * 1000;

function shortenCondition(text: string) {
  const normalized = text.trim();
  if (!normalized) return '—';

  const firstWord = normalized.split(/\s+/)[0] ?? normalized;
  return firstWord.length > 12 ? `${firstWord.slice(0, 11)}…` : firstWord;
}

function mapWeatherResponse(body: WeatherApiResponse): PdxWeather {
  const tempF = Math.round(body.current?.temp_f ?? 0);
  const feelsLikeF = Math.round(body.current?.feelslike_f ?? tempF);
  const condition = body.current?.condition?.text?.trim() || 'Unknown';

  return {
    tempF,
    feelsLikeF,
    condition,
    label: `${tempF}° ${shortenCondition(condition)}`,
    subtitle: `Feels like ${feelsLikeF}°`,
  };
}

export async function fetchPdxWeather(): Promise<PdxWeather> {
  if (!API_KEY) {
    return {
      tempF: 0,
      feelsLikeF: 0,
      condition: 'Unavailable',
      label: '—',
      subtitle: 'Add EXPO_PUBLIC_WEATHERAPI_KEY to .env',
    };
  }

  if (cachedWeather && Date.now() - cachedWeather.fetchedAt < CACHE_MS) {
    return cachedWeather.data;
  }

  const url = `https://api.weatherapi.com/v1/current.json?key=${encodeURIComponent(API_KEY)}&q=${encodeURIComponent(PDX_QUERY)}&aqi=no`;

  const response = await fetch(url);
  const body = (await response.json()) as WeatherApiResponse;

  if (!response.ok || body.error) {
    throw new Error(body.error?.message || 'Could not load Portland weather.');
  }

  const data = mapWeatherResponse(body);
  cachedWeather = { data, fetchedAt: Date.now() };
  return data;
}
