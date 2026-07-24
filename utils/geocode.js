// Keyless forward geocoding via OpenStreetMap's Nominatim service.
// Returns GeoJSON-style [longitude, latitude] or null on any failure.
// Best-effort: callers must treat a null result as "no coordinates" and
// never let it break the request.

export default async function geocode(query) {
  if (!query || !query.trim()) return null;

  const url =
    "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
    encodeURIComponent(query);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      headers: {
        // Nominatim's usage policy requires an identifying User-Agent.
        "User-Agent": "Homy/1.0 (listing geocoder)",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const { lon, lat } = data[0];
    const coords = [parseFloat(lon), parseFloat(lat)];
    if (coords.some(Number.isNaN)) return null;
    return coords;
  } catch {
    return null; // network error, timeout, bad JSON — degrade gracefully
  }
}
