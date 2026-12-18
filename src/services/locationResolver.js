/**
 * Real-world City, Tech District, and Company Office Coordinate Resolver
 * Maps real job location strings (from Greenhouse, Lever, Ashby, SmartRecruiters, HN, Arbeitnow)
 * to accurate geographic coordinates across 110+ global cities.
 */

export const KNOWN_LOCATIONS = [
  // India - Bengaluru Neighborhoods & Tech Parks
  { keys: ['koramangala'], lat: 12.9352, lon: 77.6245, label: 'Koramangala, Bengaluru', region: 'IN' },
  { keys: ['hsr layout', 'hsr sector'], lat: 12.9121, lon: 77.6446, label: 'HSR Layout, Bengaluru', region: 'IN' },
  { keys: ['indiranagar'], lat: 12.9784, lon: 77.6408, label: 'Indiranagar, Bengaluru', region: 'IN' },
  { keys: ['bellandur', 'outer ring road', 'techvillage', 'sarjapur'], lat: 12.9279, lon: 77.6810, label: 'Bellandur ORR, Bengaluru', region: 'IN' },
  { keys: ['whitefield', 'itpl'], lat: 12.9698, lon: 77.7500, label: 'Whitefield, Bengaluru', region: 'IN' },
  { keys: ['electronic city', 'electronics city'], lat: 12.8452, lon: 77.6602, label: 'Electronic City, Bengaluru', region: 'IN' },
  { keys: ['manyata', 'nagavara', 'hebbal'], lat: 13.0475, lon: 77.6219, label: 'Manyata Tech Park, Bengaluru', region: 'IN' },
  { keys: ['bengaluru', 'bangalore', 'blr'], lat: 12.9716, lon: 77.5946, label: 'Bengaluru, India', region: 'IN' },

  // India - Other Major Cities & States
  { keys: ['hyderabad', 'hitec city', 'gachibowli', 'madhapur'], lat: 17.4435, lon: 78.3772, label: 'Hyderabad, Telangana', region: 'IN' },
  { keys: ['navi mumbai'], lat: 19.0330, lon: 73.0297, label: 'Navi Mumbai, Maharashtra', region: 'IN' },
  { keys: ['thane'], lat: 19.2183, lon: 72.9781, label: 'Thane, Maharashtra', region: 'IN' },
  { keys: ['mumbai', 'bkc', 'bandra'], lat: 19.0760, lon: 72.8777, label: 'Mumbai, Maharashtra', region: 'IN' },
  { keys: ['pune', 'hinjawadi', 'kharadi', 'magarpatta'], lat: 18.5204, lon: 73.8567, label: 'Pune, Maharashtra', region: 'IN' },
  { keys: ['gurugram', 'gurgaon', 'cyberhub'], lat: 28.4950, lon: 77.0895, label: 'Gurugram, Haryana', region: 'IN' },
  { keys: ['noida', 'greater noida'], lat: 28.5355, lon: 77.3910, label: 'Noida, UP', region: 'IN' },
  { keys: ['new delhi', 'delhi', 'ncr'], lat: 28.6139, lon: 77.2090, label: 'New Delhi, India', region: 'IN' },
  { keys: ['chennai', 'tidel', 'sholinganallur'], lat: 13.0827, lon: 80.2707, label: 'Chennai, Tamil Nadu', region: 'IN' },
  { keys: ['kolkata'], lat: 22.5726, lon: 88.3639, label: 'Kolkata, West Bengal', region: 'IN' },
  { keys: ['ahmedabad'], lat: 23.0225, lon: 72.5714, label: 'Ahmedabad, Gujarat', region: 'IN' },
  { keys: ['surat'], lat: 21.1702, lon: 72.8311, label: 'Surat, Gujarat', region: 'IN' },
  { keys: ['vadodara'], lat: 22.3072, lon: 73.1812, label: 'Vadodara, Gujarat', region: 'IN' },
  { keys: ['jaipur'], lat: 26.9124, lon: 75.7873, label: 'Jaipur, Rajasthan', region: 'IN' },
  { keys: ['kochi', 'cochin'], lat: 9.9312, lon: 76.2673, label: 'Kochi, Kerala', region: 'IN' },
  { keys: ['thiruvananthapuram', 'trivandrum'], lat: 8.5241, lon: 76.9366, label: 'Thiruvananthapuram, Kerala', region: 'IN' },
  { keys: ['coimbatore'], lat: 11.0168, lon: 76.9558, label: 'Coimbatore, Tamil Nadu', region: 'IN' },
  { keys: ['chandigarh'], lat: 30.7333, lon: 76.7794, label: 'Chandigarh, India', region: 'IN' },
  { keys: ['indore'], lat: 22.7196, lon: 75.8577, label: 'Indore, MP', region: 'IN' },
  { keys: ['lucknow'], lat: 26.8467, lon: 80.9462, label: 'Lucknow, UP', region: 'IN' },
  { keys: ['agra'], lat: 27.1767, lon: 78.0081, label: 'Agra, UP', region: 'IN' },
  { keys: ['varanasi'], lat: 25.3176, lon: 82.9739, label: 'Varanasi, UP', region: 'IN' },
  { keys: ['nagpur'], lat: 21.1458, lon: 79.0882, label: 'Nagpur, Maharashtra', region: 'IN' },
  { keys: ['nashik'], lat: 19.9975, lon: 73.7898, label: 'Nashik, Maharashtra', region: 'IN' },
  { keys: ['bhubaneswar'], lat: 20.2961, lon: 85.8245, label: 'Bhubaneswar, Odisha', region: 'IN' },
  { keys: ['ranchi'], lat: 23.3441, lon: 85.3096, label: 'Ranchi, Jharkhand', region: 'IN' },
  { keys: ['visakhapatnam', 'vizag'], lat: 17.6868, lon: 83.2185, label: 'Visakhapatnam, AP', region: 'IN' },

  // USA & Canada
  { keys: ['san francisco', 'sf,', 'sf ', 'soma'], lat: 37.7749, lon: -122.4194, label: 'San Francisco, CA', region: 'US' },
  { keys: ['oakland'], lat: 37.8044, lon: -122.2712, label: 'Oakland, CA', region: 'US' },
  { keys: ['palo alto'], lat: 37.4419, lon: -122.1430, label: 'Palo Alto, CA', region: 'US' },
  { keys: ['mountain view'], lat: 37.3861, lon: -122.0839, label: 'Mountain View, CA', region: 'US' },
  { keys: ['menlo park'], lat: 37.4530, lon: -122.1817, label: 'Menlo Park, CA', region: 'US' },
  { keys: ['sunnyvale'], lat: 37.3688, lon: -122.0363, label: 'Sunnyvale, CA', region: 'US' },
  { keys: ['san jose', 'santa clara'], lat: 37.3382, lon: -121.8863, label: 'San Jose, CA', region: 'US' },
  { keys: ['new york', 'nyc', 'manhattan', 'brooklyn'], lat: 40.7128, lon: -74.0060, label: 'New York, NY', region: 'US' },
  { keys: ['seattle'], lat: 47.6062, lon: -122.3321, label: 'Seattle, WA', region: 'US' },
  { keys: ['bellevue'], lat: 47.6101, lon: -122.2015, label: 'Bellevue, WA', region: 'US' },
  { keys: ['austin'], lat: 30.2672, lon: -97.7431, label: 'Austin, TX', region: 'US' },
  { keys: ['dallas'], lat: 32.7767, lon: -96.7970, label: 'Dallas, TX', region: 'US' },
  { keys: ['houston'], lat: 29.7604, lon: -95.3698, label: 'Houston, TX', region: 'US' },
  { keys: ['boston', 'cambridge, ma'], lat: 42.3601, lon: -71.0589, label: 'Boston, MA', region: 'US' },
  { keys: ['chicago'], lat: 41.8781, lon: -87.6298, label: 'Chicago, IL', region: 'US' },
  { keys: ['los angeles', 'santa monica', 'venice, ca'], lat: 34.0522, lon: -118.2437, label: 'Los Angeles, CA', region: 'US' },
  { keys: ['san diego'], lat: 32.7157, lon: -117.1611, label: 'San Diego, CA', region: 'US' },
  { keys: ['denver', 'boulder'], lat: 39.7392, lon: -104.9903, label: 'Denver, CO', region: 'US' },
  { keys: ['atlanta'], lat: 33.7490, lon: -84.3880, label: 'Atlanta, GA', region: 'US' },
  { keys: ['miami'], lat: 25.7617, lon: -80.1918, label: 'Miami, FL', region: 'US' },
  { keys: ['tempe', 'phoenix'], lat: 33.4255, lon: -111.9400, label: 'Phoenix / Tempe, AZ', region: 'US' },
  { keys: ['raleigh', 'durham'], lat: 35.7796, lon: -78.6382, label: 'Raleigh, NC', region: 'US' },
  { keys: ['pittsburgh'], lat: 40.4406, lon: -79.9959, label: 'Pittsburgh, PA', region: 'US' },
  { keys: ['washington, dc', 'washington dc', 'arlington, va'], lat: 38.9072, lon: -77.0369, label: 'Washington, DC', region: 'US' },
  { keys: ['toronto'], lat: 43.6532, lon: -79.3832, label: 'Toronto, Canada', region: 'CA' },
  { keys: ['ottawa'], lat: 45.4215, lon: -75.6972, label: 'Ottawa, Canada', region: 'CA' },
  { keys: ['vancouver'], lat: 49.2827, lon: -123.1207, label: 'Vancouver, Canada', region: 'CA' },
  { keys: ['montreal', 'montréal'], lat: 45.5017, lon: -73.5673, label: 'Montreal, Canada', region: 'CA' },

  // UK & Europe
  { keys: ['london'], lat: 51.5074, lon: -0.1278, label: 'London, UK', region: 'UK' },
  { keys: ['manchester'], lat: 53.4808, lon: -2.2426, label: 'Manchester, UK', region: 'UK' },
  { keys: ['edinburgh'], lat: 55.9533, lon: -3.1883, label: 'Edinburgh, UK', region: 'UK' },
  { keys: ['dublin'], lat: 53.3498, lon: -6.2603, label: 'Dublin, Ireland', region: 'EU' },
  { keys: ['berlin'], lat: 52.5200, lon: 13.4050, label: 'Berlin, Germany', region: 'EU' },
  { keys: ['munich', 'münchen'], lat: 48.1351, lon: 11.5820, label: 'Munich, Germany', region: 'EU' },
  { keys: ['hamburg'], lat: 53.5511, lon: 9.9937, label: 'Hamburg, Germany', region: 'EU' },
  { keys: ['cologne', 'köln'], lat: 50.9375, lon: 6.9603, label: 'Cologne, Germany', region: 'EU' },
  { keys: ['frankfurt'], lat: 50.1109, lon: 8.6821, label: 'Frankfurt, Germany', region: 'EU' },
  { keys: ['stuttgart'], lat: 48.7758, lon: 9.1829, label: 'Stuttgart, Germany', region: 'EU' },
  { keys: ['düsseldorf', 'dusseldorf'], lat: 51.2277, lon: 6.7735, label: 'Düsseldorf, Germany', region: 'EU' },
  { keys: ['karlsruhe'], lat: 49.0069, lon: 8.4037, label: 'Karlsruhe, Germany', region: 'EU' },
  { keys: ['heidelberg'], lat: 49.3988, lon: 8.6724, label: 'Heidelberg, Germany', region: 'EU' },
  { keys: ['hanover', 'hannover'], lat: 52.3759, lon: 9.7320, label: 'Hanover, Germany', region: 'EU' },
  { keys: ['amsterdam'], lat: 52.3676, lon: 4.9041, label: 'Amsterdam, Netherlands', region: 'EU' },
  { keys: ['rotterdam'], lat: 51.9244, lon: 4.4777, label: 'Rotterdam, Netherlands', region: 'EU' },
  { keys: ['utrecht'], lat: 52.0907, lon: 5.1214, label: 'Utrecht, Netherlands', region: 'EU' },
  { keys: ['eindhoven'], lat: 51.4416, lon: 5.4697, label: 'Eindhoven, Netherlands', region: 'EU' },
  { keys: ['veenendaal'], lat: 52.0285, lon: 5.5589, label: 'Veenendaal, Netherlands', region: 'EU' },
  { keys: ['paris'], lat: 48.8566, lon: 2.3522, label: 'Paris, France', region: 'EU' },
  { keys: ['lyon'], lat: 45.7640, lon: 4.8357, label: 'Lyon, France', region: 'EU' },
  { keys: ['zurich', 'zürich'], lat: 47.3769, lon: 8.5417, label: 'Zurich, Switzerland', region: 'EU' },
  { keys: ['lausanne'], lat: 46.5197, lon: 6.6323, label: 'Lausanne, Switzerland', region: 'EU' },
  { keys: ['geneva', 'genève'], lat: 46.2044, lon: 6.1432, label: 'Geneva, Switzerland', region: 'EU' },
  { keys: ['basel'], lat: 47.5596, lon: 7.5886, label: 'Basel, Switzerland', region: 'EU' },
  { keys: ['brussels', 'bruxelles'], lat: 50.8503, lon: 4.3517, label: 'Brussels, Belgium', region: 'EU' },
  { keys: ['bonn'], lat: 50.7374, lon: 7.0982, label: 'Bonn, Germany', region: 'EU' },
  { keys: ['leipzig'], lat: 51.3397, lon: 12.3731, label: 'Leipzig, Germany', region: 'EU' },
  { keys: ['dortmund'], lat: 51.5136, lon: 7.4653, label: 'Dortmund, Germany', region: 'EU' },
  { keys: ['essen'], lat: 51.4556, lon: 7.0116, label: 'Essen, Germany', region: 'EU' },
  { keys: ['copenhagen'], lat: 55.6761, lon: 12.5683, label: 'Copenhagen, Denmark', region: 'EU' },
  { keys: ['oslo'], lat: 59.9139, lon: 10.7522, label: 'Oslo, Norway', region: 'EU' },
  { keys: ['helsinki'], lat: 60.1699, lon: 24.9384, label: 'Helsinki, Finland', region: 'EU' },
  { keys: ['luxembourg'], lat: 49.6116, lon: 6.1319, label: 'Luxembourg', region: 'EU' },
  { keys: ['stockholm'], lat: 59.3293, lon: 18.0686, label: 'Stockholm, Sweden', region: 'EU' },
  { keys: ['madrid'], lat: 40.4168, lon: -3.7038, label: 'Madrid, Spain', region: 'EU' },
  { keys: ['barcelona'], lat: 41.3874, lon: 2.1686, label: 'Barcelona, Spain', region: 'EU' },
  { keys: ['warsaw'], lat: 52.2297, lon: 21.0122, label: 'Warsaw, Poland', region: 'EU' },
  { keys: ['krakow', 'kraków'], lat: 50.0647, lon: 19.9450, label: 'Krakow, Poland', region: 'EU' },
  { keys: ['lisbon'], lat: 38.7223, lon: -9.1393, label: 'Lisbon, Portugal', region: 'EU' },
  { keys: ['milan', 'milano'], lat: 45.4642, lon: 9.1900, label: 'Milan, Italy', region: 'EU' },
  { keys: ['vienna', 'wien'], lat: 48.2082, lon: 16.3738, label: 'Vienna, Austria', region: 'EU' },
  { keys: ['prague'], lat: 50.0755, lon: 14.4378, label: 'Prague, Czechia', region: 'EU' },

  // APAC, Middle East & LatAm
  { keys: ['singapore'], lat: 1.3521, lon: 103.8198, label: 'Singapore', region: 'APAC' },
  { keys: ['tokyo'], lat: 35.6762, lon: 139.6503, label: 'Tokyo, Japan', region: 'APAC' },
  { keys: ['sydney'], lat: -33.8688, lon: 151.2093, label: 'Sydney, Australia', region: 'APAC' },
  { keys: ['melbourne'], lat: -37.8136, lon: 144.9631, label: 'Melbourne, Australia', region: 'APAC' },
  { keys: ['seoul'], lat: 37.5665, lon: 126.9780, label: 'Seoul, South Korea', region: 'APAC' },
  { keys: ['ho chi minh'], lat: 10.8231, lon: 106.6297, label: 'Ho Chi Minh City, Vietnam', region: 'APAC' },
  { keys: ['dubai'], lat: 25.2048, lon: 55.2708, label: 'Dubai, UAE', region: 'MEA' },
  { keys: ['doha'], lat: 25.2854, lon: 51.5310, label: 'Doha, Qatar', region: 'MEA' },
  { keys: ['kuwait city'], lat: 29.3759, lon: 47.9774, label: 'Kuwait City, Kuwait', region: 'MEA' },
  { keys: ['tel aviv'], lat: 32.0853, lon: 34.7818, label: 'Tel Aviv, Israel', region: 'MEA' },
  { keys: ['sao paulo', 'são paulo'], lat: -23.5505, lon: -46.6333, label: 'São Paulo, Brazil', region: 'LATAM' },
  { keys: ['mexico city'], lat: 19.4326, lon: -99.1332, label: 'Mexico City, Mexico', region: 'LATAM' }
];

// Office hubs in multi-hub cities so neighboring landmarks within the same city surface distinct closest companies
const COMPANY_HUB_OFFSETS = {
  'meesho': { 'bengaluru': { lat: 12.9279, lon: 77.6810 } },     // Bellandur ORR
  'groww': { 'bengaluru': { lat: 12.9250, lon: 77.6800 } },      // Bellandur ORR
  'airbnb': { 'bengaluru': { lat: 12.9308, lon: 77.6920 }, 'san francisco': { lat: 37.7717, lon: -122.4051 } },
  'databricks': { 'bengaluru': { lat: 12.9272, lon: 77.6912 }, 'san francisco': { lat: 37.7897, lon: -122.3972 } },
  'paytm': { 'bengaluru': { lat: 12.9352, lon: 77.6245 }, 'noida': { lat: 28.5679, lon: 77.3261 } }, // Koramangala / Noida
  'bosch': { 'bengaluru': { lat: 12.9420, lon: 77.6100 } },      // Adugodi / Koramangala
  'stripe': { 'bengaluru': { lat: 12.9756, lon: 77.6066 }, 'san francisco': { lat: 37.6552, lon: -122.4041 } }, // MG Road CBD
  'anthropic': { 'bengaluru': { lat: 12.9716, lon: 77.6066 }, 'san francisco': { lat: 37.7885, lon: -122.3990 } },
  'openai': { 'bengaluru': { lat: 12.9756, lon: 77.6066 }, 'san francisco': { lat: 37.7615, lon: -122.4148 } },
  'figma': { 'bengaluru': { lat: 12.9735, lon: 77.6110 }, 'san francisco': { lat: 37.7890, lon: -122.4014 } },
  'mongodb': { 'bengaluru': { lat: 12.9784, lon: 77.6408 }, 'gurugram': { lat: 28.4950, lon: 77.0895 } }, // Indiranagar / CyberHub
  'coinbase': { 'bengaluru': { lat: 12.9750, lon: 77.6380 } },   // Indiranagar
  'elastic': { 'bengaluru': { lat: 12.9850, lon: 77.7365 } },    // Whitefield
  'gitlab': { 'bengaluru': { lat: 13.0475, lon: 77.6219 } },     // Hebbal / North BLR
  'monzo': { 'london': { lat: 51.5208, lon: -0.0881 } },
  'deliveroo': { 'london': { lat: 51.5126, lon: -0.0910 } },
  'adyen': { 'amsterdam': { lat: 52.3765, lon: 4.9080 } }
};

/**
 * Infer broad region code ('IN', 'US', 'UK', 'EU', 'CA', 'APAC', etc.) from coordinates
 * so remote jobs can be matched to region compatibility.
 */
export function inferRegionFromCoords(lat, lon) {
  if (lat >= 6 && lat <= 37 && lon >= 68 && lon <= 98) return 'IN';
  if (lat >= 24 && lat <= 50 && lon >= -126 && lon <= -66) return 'US';
  if (lat >= 41 && lat <= 70 && lon >= -141 && lon <= -52) return 'CA';
  if (lat >= 49.5 && lat <= 61 && lon >= -8.5 && lon <= 2) return 'UK';
  if (lat >= 35 && lat <= 71 && lon >= -10 && lon <= 32) return 'EU';
  if (lat >= -45 && lat <= 46 && lon >= 98 && lon <= 155) return 'APAC';
  return 'GLOBAL';
}

/**
 * Check whether a remote job's location string is compatible with the active landmark's region.
 */
export function isRemoteJobCompatibleWithRegion(locationStr = '', targetRegion = 'GLOBAL') {
  const lower = locationStr.toLowerCase();
  if (!lower || lower === 'remote' || lower.includes('worldwide') || lower.includes('anywhere') || lower.includes('global')) {
    return true;
  }

  // Explicitly country-scoped remote strings
  const regionTokens = {
    IN: ['india', 'apac', 'asia', 'ist', 'bengaluru', 'bangalore', 'hyderabad', 'mumbai', 'delhi', 'pune'],
    US: ['us', 'u.s.', 'usa', 'united states', 'north america', 'americas', 'est', 'pst', 'cst', 'east coast', 'west coast'],
    CA: ['canada', 'north america', 'americas', 'est', 'pst'],
    UK: ['uk', 'united kingdom', 'britain', 'england', 'emea', 'europe', 'london'],
    EU: ['europe', 'eu', 'emea', 'germany', 'deutschland', 'france', 'netherlands', 'spain', 'poland', 'ireland', 'dach'],
    APAC: ['apac', 'asia', 'singapore', 'australia', 'japan', 'india']
  };

  const hasExplicitCountryConstraint = Object.values(regionTokens).some(tokens =>
    tokens.some(t => new RegExp(`\\b${t.replace(/\./g, '\\.')}\\b`, 'i').test(lower))
  );

  if (!hasExplicitCountryConstraint) return true;
  if (targetRegion === 'GLOBAL') return true;

  const allowed = regionTokens[targetRegion] || [];
  return allowed.some(t => new RegExp(`\\b${t.replace(/\./g, '\\.')}\\b`, 'i').test(lower));
}

export function isPurelyRemoteLocation(locationStr = '') {
  const lower = locationStr.toLowerCase().trim();
  if (!lower) return true;
  if (lower === 'remote' || lower === 'anywhere' || lower === 'worldwide' || lower === 'global') {
    return true;
  }
  const hasKnownCity = KNOWN_LOCATIONS.some(entry => entry.keys.some(k => lower.includes(k)));
  if (!hasKnownCity && (lower.startsWith('remote') || lower.includes('work from home'))) {
    return true;
  }
  return false;
}

export function resolveKnownCoordinates(locationStr = '', company = '') {
  if (!locationStr) return null;
  const lowerLoc = locationStr.toLowerCase();
  const lowerComp = (company || '').toLowerCase();

  for (const entry of KNOWN_LOCATIONS) {
    if (entry.keys.some(k => lowerLoc.includes(k))) {
      const compMap = Object.entries(COMPANY_HUB_OFFSETS).find(([c]) => lowerComp.includes(c));
      if (compMap) {
        const [, cityMap] = compMap;
        const cityKey = Object.keys(cityMap).find(ck => entry.label.toLowerCase().includes(ck));
        if (cityKey) {
          return { ...cityMap[cityKey], label: entry.label };
        }
      }
      return { lat: entry.lat, lon: entry.lon, label: entry.label };
    }
  }
  return null;
}
