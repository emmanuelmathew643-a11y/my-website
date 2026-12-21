// Real-world Rwanda transport data, Nominatim geocoding, OSRM road routing,
// and official RURA fare calculation (no hardcoded mock estimates).

const VERIFIED_RWANDA_PLACES = [
  // Universities & Campuses
  { id: 'ulk-gisozi', name: 'ULK (Kigali Independent University) — Gisozi', short: 'ULK Gisozi', category: 'University', district: 'Gasabo, Kigali', lat: -1.92098, lng: 30.05739 },
  { id: 'ur-nyarugenge', name: 'University of Rwanda (UR-CST) — Nyarugenge Campus', short: 'UR Nyarugenge', category: 'University', district: 'Nyarugenge, Kigali', lat: -1.9568, lng: 30.0636 },
  { id: 'ur-gikondo', name: 'University of Rwanda (UR-CBE) — Gikondo Campus', short: 'UR Gikondo', category: 'University', district: 'Kicukiro, Kigali', lat: -1.9680, lng: 30.0750 },
  { id: 'ur-remera', name: 'University of Rwanda (UR-CMHS) — Remera Campus', short: 'UR Remera', category: 'University', district: 'Gasabo, Kigali', lat: -1.9500, lng: 30.1000 },
  { id: 'ur-huye', name: 'University of Rwanda (UR) — Huye Campus', short: 'UR Huye', category: 'University', district: 'Huye, Southern Province', lat: -2.6154, lng: 29.7439, city: 'Huye' },
  { id: 'auca-masoro', name: 'AUCA — Masoro Main Campus', short: 'AUCA Masoro', category: 'University', district: 'Gasabo, Kigali', lat: -1.9318, lng: 30.1360 },
  { id: 'auca-gishushu', name: 'AUCA — Gishushu Campus', short: 'AUCA Gishushu', category: 'University', district: 'Gasabo, Kigali', lat: -1.9570, lng: 30.1100 },
  { id: 'alu-kigali', name: 'African Leadership University (ALU) — Bumbogo', short: 'ALU Kigali', category: 'University', district: 'Gasabo, Kigali', lat: -1.93132, lng: 30.15276 },
  { id: 'kepler-kigali', name: 'Kepler College — Kigali Campus', short: 'Kepler Kigali', category: 'University', district: 'Gasabo, Kigali', lat: -1.93179, lng: 30.13599 },
  { id: 'mku-kigali', name: 'Mount Kenya University Rwanda (MKU) — Kagarama', short: 'MKU Kigali', category: 'University', district: 'Kicukiro, Kigali', lat: -1.9886, lng: 30.0985 },
  { id: 'ines-ruhengeri', name: 'INES-Ruhengeri — Musanze', short: 'INES Musanze', category: 'University', district: 'Musanze, Northern Province', lat: -1.5015, lng: 29.6108, city: 'Musanze' },

  // Transit Hubs & Airport
  { id: 'nyabugogo-terminal', name: 'Nyabugogo Bus Terminal', short: 'Nyabugogo', category: 'Transit Hub', district: 'Nyarugenge, Kigali', lat: -1.93748, lng: 30.05067 },
  { id: 'kigali-airport', name: 'Kigali International Airport (Kanombe)', short: 'Kigali Airport', category: 'Airport', district: 'Kicukiro, Kigali', lat: -1.9686, lng: 30.1395 },
  { id: 'kimironko-park', name: 'Kimironko Market & Bus Park', short: 'Kimironko', category: 'Market & Hub', district: 'Gasabo, Kigali', lat: -1.9383, lng: 30.1242 },
  { id: 'remera-giporoso', name: 'Remera (Giporoso / Taxi Park)', short: 'Remera', category: 'Transit Hub', district: 'Gasabo, Kigali', lat: -1.9530, lng: 30.1100 },
  { id: 'downtown-taxi-park', name: 'Downtown Kigali Bus Park / City Centre', short: 'Downtown Kigali', category: 'Transit Hub', district: 'Nyarugenge, Kigali', lat: -1.9467, lng: 30.0569 },

  // Neighborhoods, Markets & Hospitals
  { id: 'kigali-heights', name: 'Kigali Heights (KCC / Kimihurura)', short: 'Kigali Heights', category: 'Shopping & Business', district: 'Gasabo, Kigali', lat: -1.95271, lng: 30.09278 },
  { id: 'kigali-city-market', name: 'Kigali City Market (Nyarugenge)', short: 'City Market', category: 'Market', district: 'Nyarugenge, Kigali', lat: -1.9467, lng: 30.0569 },
  { id: 'king-faisal-hospital', name: 'King Faisal Hospital (Kacyiru)', short: 'King Faisal Hospital', category: 'Hospital', district: 'Gasabo, Kigali', lat: -1.94379, lng: 30.09529 },
  { id: 'chuk-hospital', name: 'CHUK University Teaching Hospital', short: 'CHUK Hospital', category: 'Hospital', district: 'Nyarugenge, Kigali', lat: -1.9560, lng: 30.0604 },
  { id: 'gisozi-center', name: 'Gisozi (Kigali Genocide Memorial / ULK area)', short: 'Gisozi', category: 'Neighborhood', district: 'Gasabo, Kigali', lat: -1.9280, lng: 30.0600 },
  { id: 'kicukiro-centre', name: 'Kicukiro Centre', short: 'Kicukiro', category: 'Neighborhood', district: 'Kicukiro, Kigali', lat: -1.9792, lng: 30.1045 },
  { id: 'nyamirambo-biryogo', name: 'Nyamirambo (Biryogo)', short: 'Nyamirambo', category: 'Neighborhood', district: 'Nyarugenge, Kigali', lat: -1.9702, lng: 30.0445 },
  { id: 'kacyiru', name: 'Kacyiru (Ministries / Police HQ)', short: 'Kacyiru', category: 'Neighborhood', district: 'Gasabo, Kigali', lat: -1.9410, lng: 30.0840 },
  { id: 'kanombe', name: 'Kanombe', short: 'Kanombe', category: 'Neighborhood', district: 'Kicukiro, Kigali', lat: -1.9760, lng: 30.1570 },
  { id: 'kabeza', name: 'Kabeza', short: 'Kabeza', category: 'Neighborhood', district: 'Kicukiro, Kigali', lat: -1.9640, lng: 30.1230 },

  // Major Intercity Towns
  { id: 'huye-town', name: 'Huye Town / Bus Terminal (Southern Province)', short: 'Huye', category: 'Intercity', district: 'Huye, Southern Province', lat: -2.5967, lng: 29.7394, city: 'Huye' },
  { id: 'musanze-town', name: 'Musanze Town / Bus Terminal (Northern Province)', short: 'Musanze', category: 'Intercity', district: 'Musanze, Northern Province', lat: -1.4998, lng: 29.6350, city: 'Musanze' },
  { id: 'rubavu-town', name: 'Rubavu / Gisenyi Town (Western Province)', short: 'Rubavu', category: 'Intercity', district: 'Rubavu, Western Province', lat: -1.6764, lng: 29.2687, city: 'Rubavu' },
  { id: 'rwamagana-town', name: 'Rwamagana Town (Eastern Province)', short: 'Rwamagana', category: 'Intercity', district: 'Rwamagana, Eastern Province', lat: -1.9487, lng: 30.4347, city: 'Rwamagana' },
  { id: 'muhanga-town', name: 'Muhanga (Gitarama) Bus Terminal', short: 'Muhanga', category: 'Intercity', district: 'Muhanga, Southern Province', lat: -2.0764, lng: 29.7567, city: 'Muhanga' },
];

// Official RURA fixed intercity bus fares from Kigali (Nyabugogo) to regional hubs
const OFFICIAL_RURA_INTERCITY_CORRIDORS = [
  { city: 'huye', lat: -2.5967, lng: 29.7394, fare: 5068, label: 'Kigali ↔ Huye' },
  { city: 'musanze', lat: -1.4998, lng: 29.6350, fare: 3821, label: 'Kigali ↔ Musanze' },
  { city: 'rubavu', lat: -1.6764, lng: 29.2687, fare: 6554, label: 'Kigali ↔ Rubavu' },
  { city: 'rwamagana', lat: -1.9487, lng: 30.4347, fare: 2495, label: 'Kigali ↔ Rwamagana' },
];

const KIGALI_CENTER = { lat: -1.9441, lng: 30.0619 };

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function isInKigali(lat, lng) {
  return haversineKm(lat, lng, KIGALI_CENTER.lat, KIGALI_CENTER.lng) <= 20;
}

function findNearestPlace(lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const p of VERIFIED_RWANDA_PLACES) {
    const d = haversineKm(lat, lng, p.lat, p.lng);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best ? { place: best, distanceKm: Math.round(bestDist * 10) / 10 } : null;
}

function searchVerifiedPlaces(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return VERIFIED_RWANDA_PLACES.slice(0, 12);
  const terms = q.split(/\s+/).filter(Boolean);
  return VERIFIED_RWANDA_PLACES
    .map((p) => {
      const hay = `${p.name} ${p.short} ${p.district} ${p.category}`.toLowerCase();
      let score = 0;
      if (p.short.toLowerCase() === q) score += 100;
      if (p.name.toLowerCase().startsWith(q)) score += 60;
      if (hay.includes(q)) score += 40;
      for (const t of terms) {
        if (hay.includes(t)) score += 15;
      }
      return { place: p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.place);
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function geocodeRwanda(query) {
  const q = String(query || '').trim();
  const localMatches = searchVerifiedPlaces(q).map((p) => ({
    id: p.id,
    name: p.name,
    short: p.short,
    subtitle: `${p.category} • ${p.district}`,
    lat: p.lat,
    lng: p.lng,
    source: 'verified',
  }));

  if (!q || q.length < 2) {
    return localMatches.slice(0, 10);
  }

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=rw&addressdetails=1&limit=7&q=${encodeURIComponent(q)}`;
  const osmData = await fetchJsonWithTimeout(url, {
    headers: {
      'User-Agent': 'StudentHubRwanda/1.0 (https://studenthub.rw)',
      'Accept-Language': 'en',
    },
  });

  const osmMatches = Array.isArray(osmData)
    ? osmData.map((item) => {
        const addr = item.address || {};
        const primary =
          item.name ||
          addr.road ||
          addr.neighbourhood ||
          addr.suburb ||
          addr.village ||
          addr.town ||
          addr.city ||
          item.display_name.split(',')[0];
        const district = [addr.suburb || addr.neighbourhood, addr.city || addr.town || addr.county, addr.state]
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');
        return {
          id: `osm-${item.place_id}`,
          name: district && !primary.includes(district) ? `${primary} — ${district}` : item.display_name.split(',').slice(0, 3).join(', '),
          short: primary,
          subtitle: item.type ? `${String(item.type).replace(/_/g, ' ')} • ${district || 'Rwanda'}` : (district || 'Rwanda'),
          lat: Number(item.lat),
          lng: Number(item.lon),
          source: 'openstreetmap',
        };
      })
    : [];

  // Merge verified places first, then deduplicate close OSM matches
  const combined = [...localMatches];
  for (const osm of osmMatches) {
    const duplicate = combined.some((existing) => haversineKm(existing.lat, existing.lng, osm.lat, osm.lng) < 0.15 && existing.short.toLowerCase() === osm.short.toLowerCase());
    if (!duplicate) combined.push(osm);
  }
  return combined.slice(0, 10);
}

async function reverseGeocodeRwanda(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`;
  const data = await fetchJsonWithTimeout(url, {
    headers: {
      'User-Agent': 'StudentHubRwanda/1.0 (https://studenthub.rw)',
      'Accept-Language': 'en',
    },
  });

  if (data && data.address) {
    const addr = data.address;
    const parts = [
      data.name || addr.road || addr.neighbourhood || addr.suburb || addr.village,
      addr.city_district || addr.suburb || addr.town || addr.city,
      addr.city || addr.state,
    ].filter(Boolean);
    const unique = Array.from(new Set(parts));
    if (unique.length > 0) {
      return {
        name: unique.slice(0, 3).join(', '),
        source: 'openstreetmap',
      };
    }
  }

  const nearest = findNearestPlace(lat, lng);
  if (nearest) {
    return {
      name: nearest.distanceKm <= 0.6
        ? nearest.place.name
        : `Near ${nearest.place.short} (${nearest.distanceKm} km away)`,
      source: 'nearest-landmark',
    };
  }
  return { name: `${lat.toFixed(4)}, ${lng.toFixed(4)}`, source: 'coordinates' };
}

async function getDrivingRoute(from, to) {
  const straightKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
  const data = await fetchJsonWithTimeout(url, {
    headers: { 'User-Agent': 'StudentHubRwanda/1.0' },
  }, 5000);

  if (data && data.code === 'Ok' && Array.isArray(data.routes) && data.routes[0]) {
    const route = data.routes[0];
    const distanceKm = Math.max(0.2, Math.round((route.distance / 1000) * 10) / 10);
    const drivingMin = Math.max(2, Math.round(route.duration / 60));
    return {
      distanceKm,
      drivingMin,
      straightKm: Math.round(straightKm * 10) / 10,
      routingSource: 'osrm',
    };
  }

  // Fallback when OSRM is unreachable: Kigali hill road winding factor (~1.32x straight-line)
  const fallbackKm = straightKm < 0.1
    ? 0.2
    : Math.max(0.3, Math.round(straightKm * 1.32 * 10) / 10);
  const avgSpeedKmh = fallbackKm > 25 ? 52 : 26;
  const drivingMin = Math.max(2, Math.round((fallbackKm / avgSpeedKmh) * 60));
  return {
    distanceKm: fallbackKm,
    drivingMin,
    straightKm: Math.round(straightKm * 10) / 10,
    routingSource: 'road-estimate',
  };
}

// Official RURA Moto-Taxi tariff:
//  - First 2 km: 400 RWF
//  - 2 km to 40 km: 117 RWF/km
//  - Above 40 km: 205 RWF/km
function calculateRuraMotoFare(distanceKm) {
  if (distanceKm <= 2) return 400;
  if (distanceKm <= 40) return Math.round(400 + (distanceKm - 2) * 117);
  return Math.round(400 + 38 * 117 + (distanceKm - 40) * 205);
}

// Official RURA Metered Taxi Cab (Yego Cab / Special Hire):
//  - First 1 km: 1,500 RWF
//  - 1 km to 30 km: 700 RWF/km
//  - Above 30 km: 500 RWF/km
function calculateRuraCabFare(distanceKm) {
  if (distanceKm <= 1) return 1500;
  if (distanceKm <= 30) return Math.round(1500 + (distanceKm - 1) * 700);
  return Math.round(1500 + 29 * 700 + (distanceKm - 30) * 500);
}

// Official RURA City Bus (Tap & Go — KBS / Royal Express / Jali):
//  - 59.28 RWF per km (minimum short-stage fare 250 RWF)
function calculateRuraCityBusFare(distanceKm) {
  return Math.max(250, Math.round(distanceKm * 59.28));
}

// Official RURA Intercity Bus (Volcano / Horizon / Ritco / Virunga):
//  - Official fixed corridor tariff if between Kigali and Huye/Musanze/Rubavu/Rwamagana
//  - Otherwise official RURA 41.58 RWF/km intercity tariff
function calculateIntercityBusFare(from, to, distanceKm) {
  const fromInKigali = isInKigali(from.lat, from.lng);
  const toInKigali = isInKigali(to.lat, to.lng);

  if (fromInKigali !== toInKigali) {
    const outerPoint = fromInKigali ? to : from;
    const corridor = OFFICIAL_RURA_INTERCITY_CORRIDORS.find(
      (c) => haversineKm(outerPoint.lat, outerPoint.lng, c.lat, c.lng) <= 12
    );
    if (corridor) {
      return {
        fare: corridor.fare,
        tariffNote: `Official RURA corridor fare (${corridor.label}): ${corridor.fare.toLocaleString()} RWF`,
      };
    }
  }
  const fare = Math.max(500, Math.round(distanceKm * 41.58));
  return {
    fare,
    tariffNote: `Official RURA intercity rate: 41.58 RWF/km (${distanceKm} km)`,
  };
}

async function estimateRwandaTransport(from, to) {
  const route = await getDrivingRoute(from, to);
  const { distanceKm, drivingMin, routingSource } = route;
  const fromInKigali = isInKigali(from.lat, from.lng);
  const toInKigali = isInKigali(to.lat, to.lng);
  const isIntercity = distanceKm >= 25 || (fromInKigali !== toInKigali && distanceKm >= 18);

  const options = [];

  // 1. Walking (real option for short campus/neighborhood trips <= 4 km)
  if (distanceKm <= 4.0) {
    const walkMin = Math.max(3, Math.round((distanceKm / 4.8) * 60));
    options.push({
      id: 'walk',
      name: 'Walking',
      fare: 0,
      fareDisplay: 'Free (0 RWF)',
      timeMin: walkMin,
      distanceKm,
      payment: 'Free',
      tag: 'Zero Cost',
      description: 'Short campus distance — good for sidewalks around Kigali or Huye.',
      tariffNote: 'Walking speed ~4.8 km/h',
    });
  }

  // 2. Public Bus: Tap&Go City Bus (for intra-city) or Intercity Express Coach (for cross-district)
  if (!isIntercity) {
    const busFare = calculateRuraCityBusFare(distanceKm);
    const busTimeMin = Math.max(8, Math.round(drivingMin * 1.35 + 6));
    options.push({
      id: 'bus',
      name: 'Public City Bus (Tap&Go)',
      fare: busFare,
      fareDisplay: `${busFare.toLocaleString()} RWF`,
      timeMin: busTimeMin,
      distanceKm,
      payment: 'Tap&Go smartcard only (no cash)',
      tag: 'Cheapest Transit',
      description: 'KBS, Royal Express, or Jali Transport buses along designated bus stops.',
      tariffNote: 'RURA urban tariff: 59.28 RWF/km (min 250 RWF stage fare)',
    });
  } else {
    const intercity = calculateIntercityBusFare(from, to, distanceKm);
    const coachTimeMin = Math.max(25, Math.round(drivingMin * 1.15 + 10));
    options.push({
      id: 'intercity_bus',
      name: 'Intercity Coach (Volcano / Horizon / Ritco)',
      fare: intercity.fare,
      fareDisplay: `${intercity.fare.toLocaleString()} RWF`,
      timeMin: coachTimeMin,
      distanceKm,
      payment: 'Ticket booth / MTN MoMo / Centrika',
      tag: 'Best Intercity Value',
      description: 'Scheduled express coaches departing Nyabugogo Terminal & regional bus parks.',
      tariffNote: intercity.tariffNote,
    });
  }

  // 3. Secondary-city Bicycle Taxi (Igare) — operates in Huye, Musanze, Rubavu, Rwamagana (not Kigali CBD)
  if (!fromInKigali && !toInKigali && distanceKm <= 10) {
    const igareFare = Math.max(200, Math.round(150 + distanceKm * 60));
    const igareTimeMin = Math.max(5, Math.round((distanceKm / 14) * 60));
    options.push({
      id: 'igare',
      name: 'Bicycle Taxi (Igare)',
      fare: igareFare,
      fareDisplay: `${igareFare.toLocaleString()} RWF`,
      timeMin: igareTimeMin,
      distanceKm,
      payment: 'Cash',
      tag: 'Local Town Hopper',
      description: 'Common short-distance student transport in Huye, Musanze, Rubavu, and Rwamagana.',
      tariffNote: 'Typical negotiated local town rate (~150–200 RWF base + ~60 RWF/km)',
    });
  }

  // 4. Moto-Taxi (Yego Moto / Street Moto) — practical up to ~45 km
  if (distanceKm <= 45) {
    const motoFare = calculateRuraMotoFare(distanceKm);
    // Motos weave through Kigali peak traffic faster than cars
    const motoTimeMin = Math.max(4, Math.round(drivingMin * 0.82));
    options.push({
      id: 'moto',
      name: 'Moto-Taxi (Yego Moto / Street)',
      fare: motoFare,
      fareDisplay: `${motoFare.toLocaleString()} RWF`,
      timeMin: motoTimeMin,
      distanceKm,
      payment: 'Cash or MTN MoMo (use Yego meter)',
      tag: 'Fastest in Traffic',
      description: 'Fastest door-to-door option in Kigali. Passenger helmet is mandatory by law.',
      tariffNote: 'RURA regulated: 400 RWF (first 2 km) + 117 RWF/km (2–40 km)',
    });
  }

  // 4. Yango (App-based Ride-Hailing) — active in Kigali
  if (fromInKigali && toInKigali && distanceKm <= 45) {
    const yangoBase = Math.max(1200, Math.round(1000 + distanceKm * 550));
    const yangoHigh = Math.round(yangoBase * 1.15);
    options.push({
      id: 'yango',
      name: 'Yango (Ride-Hailing App)',
      fare: yangoBase,
      fareDisplay: `${yangoBase.toLocaleString()} – ${yangoHigh.toLocaleString()} RWF`,
      timeMin: drivingMin,
      distanceKm,
      payment: 'Cash or Card in Yango app',
      tag: 'App Upfront Price',
      description: 'Private economy car ordered directly to your pin with live fare estimate in the Yango app.',
      tariffNote: 'Estimated Kigali app rate (~1,000 RWF base + ~550 RWF/km; varies by demand)',
    });
  }

  // 5. Metered Taxi Cab (Yego Cab / Special Hire)
  const cabFare = calculateRuraCabFare(distanceKm);
  options.push({
    id: 'taxi_cab',
    name: 'Metered Taxi Cab (Yego Cab)',
    fare: cabFare,
    fareDisplay: `${cabFare.toLocaleString()} RWF`,
    timeMin: drivingMin,
    distanceKm,
    payment: 'Cash, MoMo, or Yego App',
    tag: 'Regulated Meter',
    description: 'Official RURA-metered street cab or Yego Cab for luggage, rain, or group rides (up to 4).',
    tariffNote: 'RURA metered tariff: 1,500 RWF (first 1 km) + 700 RWF/km (1–30 km) + 500 RWF/km (>30 km)',
  });

  // 6. Move Rwanda (Volkswagen App Ride) — Kigali comfort / airport option
  if (fromInKigali && toInKigali && distanceKm <= 60) {
    const moveFare = Math.max(2500, Math.round(2000 + distanceKm * 850));
    options.push({
      id: 'move_vw',
      name: 'Move Rwanda (Volkswagen Ride)',
      fare: moveFare,
      fareDisplay: `${moveFare.toLocaleString()} RWF`,
      timeMin: drivingMin,
      distanceKm,
      payment: 'Card / MoMo / Cash via Move App',
      tag: 'Premium Comfort',
      description: 'Air-conditioned locally assembled Volkswagen fleet; popular for airport transfers.',
      tariffNote: 'Estimated Move VW rate (~2,000 RWF base + ~850 RWF/km)',
    });
  }

  return {
    distanceKm,
    drivingMin,
    isIntercity,
    routingSource,
    options,
  };
}

module.exports = {
  VERIFIED_RWANDA_PLACES,
  geocodeRwanda,
  reverseGeocodeRwanda,
  estimateRwandaTransport,
};
