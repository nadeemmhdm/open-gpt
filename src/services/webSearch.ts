import type { SourceLink } from '../types';
import { detectMalayalam, sanitizePlainText, sanitizeUrl } from './sanitizer';

export interface WebSearchResult {
  success: boolean;
  unavailableReason?: string;
  contextText: string;
  sources: SourceLink[];
  directAnswerMarkdown?: string;
}

const WEATHER_CODE_MAP: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Light rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
};

function cleanSearchQuery(query: string): string {
  return query
    .replace(
      /^(who\s+is|who\s+was|what\s+is|what\s+are|where\s+is|when\s+was|when\s+did|tell\s+me\s+about|search\s+(?:for|about)?|look\s+up|latest\s+on|explain)\s+/i,
      ''
    )
    .replace(/\s*(please|today|in\s+malayalam|in\s+english|step\s+by\s+step|briefly|\?|\.)+$/gi, '')
    .trim();
}

export function shouldTriggerWebSearch(query: string): boolean {
  const s = query.toLowerCase();
  if (
    /\b(weather|temperature|forecast|today|current|latest|recent|news|price|population|capital|president|prime\s+minister|who\s+is|who\s+was|where\s+is|when\s+did|when\s+was|discovered|history\s+of|ceo\s+of|version\s+of|release\s+date|2024|2025|2026)\b/.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Live weather lookup via CORS-friendly Open-Meteo (zero API key required).
 */
async function tryWeatherSearch(rawQuery: string): Promise<WebSearchResult | null> {
  const match = rawQuery.match(
    /(?:weather|temperature|forecast)\s+(?:in|at|for|of)\s+([a-zA-Z\s,.-]{2,40})/i
  );
  if (!match) return null;

  const place = match[1].replace(/\b(today|now|right now|currently|tomorrow|please)\b/gi, '').trim();
  if (!place) return null;

  try {
    const geoRes = await fetchWithTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=en&format=json`
    );
    if (!geoRes.ok) return null;
    const geoData = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
      }>;
    };
    const loc = geoData.results?.[0];
    if (!loc) return null;

    const weatherRes = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&timezone=auto`
    );
    if (!weatherRes.ok) return null;
    const wData = (await weatherRes.json()) as {
      current?: {
        temperature_2m: number;
        relative_humidity_2m: number;
        apparent_temperature: number;
        wind_speed_10m: number;
        weather_code: number;
        time: string;
      };
      current_units?: { temperature_2m?: string; wind_speed_10m?: string };
    };
    const curr = wData.current;
    if (!curr) return null;

    const label = [loc.name, loc.admin1, loc.country].filter(Boolean).join(', ');
    const condition = WEATHER_CODE_MAP[curr.weather_code] ?? 'Variable conditions';
    const tempUnit = wData.current_units?.temperature_2m ?? '°C';
    const windUnit = wData.current_units?.wind_speed_10m ?? 'km/h';

    const directAnswerMarkdown = [
      `### Current Weather — ${label}`,
      '',
      `- **Condition:** ${condition}`,
      `- **Temperature:** ${curr.temperature_2m}${tempUnit} (feels like ${curr.apparent_temperature}${tempUnit})`,
      `- **Humidity:** ${curr.relative_humidity_2m}%`,
      `- **Wind speed:** ${curr.wind_speed_10m} ${windUnit}`,
      `- **Observed:** ${curr.time.replace('T', ' ')} (local time)`,
    ].join('\n');

    return {
      success: true,
      contextText: `Current weather in ${label}: ${condition}, ${curr.temperature_2m}${tempUnit}, feels like ${curr.apparent_temperature}${tempUnit}, humidity ${curr.relative_humidity_2m}%, wind ${curr.wind_speed_10m} ${windUnit}.`,
      directAnswerMarkdown,
      sources: [
        {
          title: `Live forecast data for ${loc.name}`,
          url: `https://open-meteo.com/`,
          snippet: `${condition}, ${curr.temperature_2m}${tempUnit}`,
        },
      ],
    };
  } catch {
    return null;
  }
}

interface WikiSearchPage {
  title: string;
  extract?: string;
  fullurl?: string;
  pageid: number;
}

/**
 * Public CORS-enabled Wikipedia search (English or Malayalam).
 */
async function searchWikipedia(query: string, lang: 'en' | 'ml'): Promise<SourceLink[]> {
  const cleaned = cleanSearchQuery(query) || query.trim();
  if (!cleaned) return [];

  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    cleaned
  )}&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=4&format=json&origin=*`;

  try {
    const res = await fetchWithTimeout(endpoint, 7000);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: { pages?: Record<string, WikiSearchPage> };
    };
    const pages = Object.values(data.query?.pages ?? {});
    const sources: SourceLink[] = [];

    for (const p of pages) {
      const safeUrl = sanitizeUrl(p.fullurl ?? `https://${lang}.wikipedia.org/?curid=${p.pageid}`);
      const snippet = sanitizePlainText(p.extract ?? '', 700);
      if (!safeUrl || !snippet) continue;
      sources.push({
        title: sanitizePlainText(p.title, 120),
        url: safeUrl,
        snippet,
      });
    }
    return sources;
  } catch {
    return [];
  }
}

/**
 * DuckDuckGo Instant Answer API fallback (may return empty for non-entity queries
 * or be blocked in strict network environments — always fails gracefully).
 */
async function searchDuckDuckGo(query: string): Promise<SourceLink[]> {
  const cleaned = cleanSearchQuery(query) || query.trim();
  if (!cleaned) return [];

  try {
    const res = await fetchWithTimeout(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(cleaned)}&format=json&no_html=1&skip_disambig=1`,
      5500
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      AbstractText?: string;
      AbstractURL?: string;
      Heading?: string;
    };
    if (data.AbstractText && data.AbstractURL) {
      const safeUrl = sanitizeUrl(data.AbstractURL);
      if (safeUrl) {
        return [
          {
            title: sanitizePlainText(data.Heading || cleaned, 120),
            url: safeUrl,
            snippet: sanitizePlainText(data.AbstractText, 650),
          },
        ];
      }
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Performs live public search using CORS-compatible sources directly from the browser.
 * Never fabricates results or links. Clearly reports when live search is unavailable.
 */
export async function performWebSearch(query: string): Promise<WebSearchResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      unavailableReason: 'Your device appears to be offline, so live web search is currently unavailable.',
      contextText: '',
      sources: [],
    };
  }

  // 1. Live weather shortcut when user asks for current weather
  const weather = await tryWeatherSearch(query);
  if (weather) return weather;

  // 2. Wikipedia (Malayalam first if prompt contains Malayalam script, then English)
  const isMl = detectMalayalam(query);
  const sources: SourceLink[] = [];

  if (isMl) {
    const mlHits = await searchWikipedia(query, 'ml');
    sources.push(...mlHits);
  }
  const enHits = await searchWikipedia(query, 'en');
  for (const hit of enHits) {
    if (!sources.some((s) => s.url === hit.url)) {
      sources.push(hit);
    }
  }

  // 3. Optional DDG Instant Answer enrichment when Wikipedia returns fewer than 2 hits
  if (sources.length < 2) {
    const ddgHits = await searchDuckDuckGo(query);
    for (const hit of ddgHits) {
      if (!sources.some((s) => s.url === hit.url)) {
        sources.push(hit);
      }
    }
  }

  if (sources.length === 0) {
    return {
      success: false,
      unavailableReason:
        'Live public search did not return verified matches for this query (or your network blocked external requests). Answering using the local AI model only.',
      contextText: '',
      sources: [],
    };
  }

  const topSources = sources.slice(0, 3);
  const contextText = topSources
    .map((s, idx) => `[${idx + 1}] ${s.title}: ${s.snippet ?? ''}`)
    .join('\n\n');

  return {
    success: true,
    contextText,
    sources: topSources,
  };
}
