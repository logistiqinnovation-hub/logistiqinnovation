// Speeds come from the GPS/ELD feed in km/h (Geotab and the driver app both report km/h).
// The portal shows distances in miles, so speeds are shown in mph to match.

const KM_TO_MI = 0.621371;

/** km/h -> mph, rounded. Non-numeric values count as 0. */
export const kmhToMph = (kmh?: number | string | null): number => {
  const n = Number(kmh);
  return Number.isFinite(n) ? Math.round(n * KM_TO_MI) : 0;
};

/** km/h value from the feed -> "37 mph" */
export const formatSpeed = (kmh?: number | string | null): string => `${kmhToMph(kmh)} mph`;
