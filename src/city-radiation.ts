import data from './city-radiation.json';

/** One city from the merged WorkBuddy library datasets (NASA POWER GHI + DataV coordinates). */
export type CityRadiation = {
  name: string;
  shortName: string;
  province: string;
  adcode: number;
  level: string;
  lat: number;
  lng: number;
  ghiDay: number;
  ghiYear: number;
  ghiMonthly: number[];
  radiationSource: string;
  coordinateSource: string;
  pinyin: string;
  initials: string;
  en: string;
  search: string;
};

/** Radiation values used by the home page. `monthly` is kWh/m²/day for Jan–Dec. */
export type RadiationData = {
  monthly: number[];
  annualDay: number;
  annualYear: number;
  source: string;
  manual?: boolean;
};

const payload = data as unknown as {
  meta: Record<string, unknown>;
  cities: CityRadiation[];
};

export const radiationCities = payload.cities;
export const radiationMeta = payload.meta;

const MONTH_KEYS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function scoreCity(city: CityRadiation, query: string) {
  const terms = city.search.toLowerCase().split(/\s+/).filter(Boolean);
  let best = 0;
  for (const term of terms) {
    if (term === query) best = Math.max(best, 100);
    else if (term.startsWith(query)) best = Math.max(best, 80);
    else if (term.includes(query)) best = Math.max(best, 50);
  }
  // Major cities first when the match quality is the same.
  const major = city.level === 'province' || city.adcode % 10000 === 100;
  return best + (major ? 2 : 0);
}

/** Search by Chinese name, English name, pinyin, initials or province. */
export function searchRadiationCities(query: string, limit = 10): CityRadiation[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return radiationCities
    .map((city) => ({ city, score: scoreCity(city, q) }))
    .filter((entry) => entry.score >= 50)
    .sort((a, b) => b.score - a.score || a.city.adcode - b.city.adcode)
    .slice(0, limit)
    .map((entry) => entry.city);
}

/** Exact match against any alias; used when restoring a saved address. */
export function findRadiationCity(name: string): CityRadiation | undefined {
  const q = name.trim().toLowerCase();
  if (!q) return undefined;
  return radiationCities.find((city) =>
    city.search.toLowerCase().split(/\s+/).some((term) => term === q),
  );
}

export function radiationFromCity(city: CityRadiation): RadiationData {
  return {
    monthly: [...city.ghiMonthly],
    annualDay: city.ghiDay,
    annualYear: city.ghiYear,
    source: city.radiationSource,
  };
}

export function validRadiation(value: RadiationData | undefined): value is RadiationData {
  if (!value || value.monthly.length !== 12) return false;
  if (!value.monthly.every((v) => Number.isFinite(v) && v >= 0 && v <= 20)) return false;
  return Number.isFinite(value.annualDay) && Number.isFinite(value.annualYear)
    && value.annualDay >= 0 && value.annualYear >= 0;
}

function annualFromMonthly(monthly: number[]) {
  const annualDay = monthly.reduce((sum, value) => sum + value, 0) / 12;
  return { annualDay, annualYear: annualDay * 365 };
}

/** Build radiation data from manually entered monthly values. */
export function radiationFromManual(monthly: number[], annualYear?: number): RadiationData {
  const filled = monthly.map((v) => (Number.isFinite(v) ? v : 0));
  const derived = annualFromMonthly(filled);
  return {
    monthly: filled,
    annualDay: derived.annualDay,
    annualYear: annualYear && Number.isFinite(annualYear) && annualYear > 0 ? annualYear : derived.annualYear,
    source: 'manual',
    manual: true,
  };
}

/** Fetch NASA POWER 25-year climatology GHI for a coordinate. */
export async function fetchNasaRadiation(lat: number, lng: number, signal?: AbortSignal): Promise<RadiationData> {
  const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=${encodeURIComponent(String(lng))}&latitude=${encodeURIComponent(String(lat))}&format=JSON`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`NASA POWER HTTP ${response.status}`);
  const json = await response.json() as {
    properties?: { parameter?: { ALLSKY_SFC_SW_DWN?: Record<string, number> } };
  };
  const values = json.properties?.parameter?.ALLSKY_SFC_SW_DWN;
  if (!values) throw new Error('NASA POWER returned no radiation data');
  const monthly = MONTH_KEYS.map((key) => values[key]);
  if (monthly.some((v) => !Number.isFinite(v) || v < 0)) throw new Error('NASA POWER radiation data is incomplete');
  const annualDay = Number.isFinite(values.ANN) ? values.ANN : annualFromMonthly(monthly).annualDay;
  return {
    monthly,
    annualDay,
    annualYear: annualDay * 365,
    source: 'NASA POWER (SYN1DEG, 2001-2025 climatology)',
  };
}
