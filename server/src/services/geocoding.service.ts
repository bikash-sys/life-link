export interface GeocodeResult {
  latitude: number;
  longitude: number;
}

/**
 * Geocodes a hospital address using Nominatim (OpenStreetMap).
 * Returns null safely if geocoding is unavailable or returns no match — never invents coordinates.
 */
export async function geocodeAddress(params: {
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}): Promise<GeocodeResult | null> {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }

  const queryParts = [params.address, params.city, params.state, params.postalCode]
    .map((s) => (s || '').trim())
    .filter(Boolean);

  if (queryParts.length === 0) return null;

  const q = encodeURIComponent(queryParts.join(', '));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'LifeLink-Healthcare-Network/1.0',
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    if (!Array.isArray(data) || data.length === 0) return null;

    const lat = Number(data[0].lat);
    const lon = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

    return {
      latitude: Math.round(lat * 1000000) / 1000000,
      longitude: Math.round(lon * 1000000) / 1000000,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
