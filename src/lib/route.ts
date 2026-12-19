export interface City {
  name: string;
  lat: number;
  lon: number;
}

const CITIES: [string, number, number, ...string[]][] = [
  ['Delhi', 28.61, 77.21, 'new delhi', 'ncr'],
  ['Mumbai', 19.08, 72.88, 'bombay', 'navi mumbai'],
  ['Bengaluru', 12.97, 77.59, 'bangalore', 'blr'],
  ['Kolkata', 22.57, 88.36, 'calcutta', 'howrah'],
  ['Chennai', 13.08, 80.27, 'madras'],
  ['Hyderabad', 17.39, 78.49, 'secunderabad', 'cyberabad'],
  ['Pune', 18.52, 73.86, 'poona', 'pimpri', 'chinchwad'],
  ['Ahmedabad', 23.02, 72.57, 'amdavad', 'gandhinagar'],
  ['Surat', 21.17, 72.83],
  ['Jaipur', 26.91, 75.79],
  ['Lucknow', 26.85, 80.95],
  ['Kanpur', 26.45, 80.33],
  ['Nagpur', 21.15, 79.09],
  ['Indore', 22.72, 75.86],
  ['Bhopal', 23.26, 77.41],
  ['Patna', 25.59, 85.14],
  ['Vadodara', 22.31, 73.18, 'baroda'],
  ['Thane', 19.22, 72.98],
  ['Nashik', 20.0, 73.79],
  ['Aurangabad', 19.88, 75.34, 'chhatrapati sambhajinagar'],
  ['Ludhiana', 30.9, 75.86],
  ['Amritsar', 31.63, 74.87],
  ['Chandigarh', 30.73, 76.78, 'mohali', 'panchkula'],
  ['Gurugram', 28.46, 77.03, 'gurgaon'],
  ['Noida', 28.54, 77.39, 'greater noida'],
  ['Ghaziabad', 28.67, 77.45],
  ['Faridabad', 28.41, 77.32],
  ['Agra', 27.18, 78.01],
  ['Varanasi', 25.32, 82.97, 'banaras', 'benares'],
  ['Prayagraj', 25.44, 81.85, 'allahabad'],
  ['Meerut', 28.98, 77.71],
  ['Dehradun', 30.32, 78.03],
  ['Shimla', 31.1, 77.17],
  ['Jammu', 32.73, 74.86],
  ['Srinagar', 34.08, 74.8],
  ['Jodhpur', 26.24, 73.02],
  ['Udaipur', 24.59, 73.71],
  ['Kota', 25.21, 75.86],
  ['Raipur', 21.25, 81.63],
  ['Ranchi', 23.34, 85.31],
  ['Jamshedpur', 22.8, 86.2],
  ['Bhubaneswar', 20.3, 85.82, 'cuttack'],
  ['Guwahati', 26.14, 91.74],
  ['Shillong', 25.58, 91.89],
  ['Siliguri', 26.73, 88.4],
  ['Visakhapatnam', 17.69, 83.22, 'vizag'],
  ['Vijayawada', 16.51, 80.65],
  ['Coimbatore', 11.02, 76.96],
  ['Madurai', 9.93, 78.12],
  ['Tiruchirappalli', 10.79, 78.7, 'trichy'],
  ['Mysuru', 12.3, 76.64, 'mysore'],
  ['Mangaluru', 12.91, 74.86, 'mangalore'],
  ['Hubballi', 15.36, 75.12, 'hubli', 'dharwad'],
  ['Kochi', 9.93, 76.27, 'cochin', 'ernakulam'],
  ['Thiruvananthapuram', 8.52, 76.94, 'trivandrum'],
  ['Kozhikode', 11.26, 75.78, 'calicut'],
  ['Goa', 15.5, 73.83, 'panaji', 'panjim', 'margao'],
  ['Puducherry', 11.94, 79.81, 'pondicherry'],
  ['Rajkot', 22.3, 70.8],
  ['Gwalior', 26.22, 78.18],
  ['Jabalpur', 23.18, 79.95],
];

const known = new Map<string, City>();
for (const [name, lat, lon, ...aliases] of CITIES) {
  for (const key of [name, ...aliases]) known.set(key.toLowerCase(), { name, lat, lon });
}

export function cityOf(raw: string): City | null {
  const text = raw.toLowerCase().replace(/[^a-z ,]/g, ' ');
  for (const part of [text, ...text.split(',')]) {
    const city = known.get(part.replace(/\s+/g, ' ').trim());
    if (city) return city;
  }
  return null;
}

const EARTH_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function distanceKm(a: City, b: City): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return Math.round(2 * EARTH_KM * Math.asin(Math.sqrt(h)));
}

const BANDS: [number, number][] = [
  [30, 2],
  [300, 3],
  [800, 4],
  [1500, 5],
  [2200, 6],
];

export function transitDays(km: number): number {
  return BANDS.find(([upTo]) => km <= upTo)?.[1] ?? 7;
}

export interface RouteAdvice {
  from: string;
  to: string;
  km: number;
  days: number;
}

export function routeAdvice(fromCity: string, toCity: string): RouteAdvice | null {
  const from = cityOf(fromCity);
  const to = cityOf(toCity);
  if (!from || !to) return null;
  const km = distanceKm(from, to);
  return { from: from.name, to: to.name, km, days: transitDays(km) };
}

export const postingLead = (advice: RouteAdvice | null, shipByDays: number) =>
  Math.max(advice?.days ?? 0, shipByDays);
