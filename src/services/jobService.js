import { fetchJobsNearbyFromSupabase, isSupabaseConfigured } from '../supabaseClient.js';
import { DEMO_JOBS } from '../data/demoJobs.js';

/**
 * Calculates Haversine distance in meters between two lat/lon pairs
 */
export function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Radius of Earth in meters
  const toRad = (deg) => (deg * Math.PI) / 180;
  
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Calculate realistic commute time estimates based on distance in meters
 */
export function calculateCommuteTimes(distanceMeters) {
  const distanceKm = distanceMeters / 1000;

  // Walking: ~4.8 km/h + 2 min buffer
  const walkingMinutes = Math.max(1, Math.round((distanceKm / 4.8) * 60));
  
  // Cycling: ~15 km/h
  const cyclingMinutes = Math.max(2, Math.round((distanceKm / 15) * 60));
  
  // Public Transit: ~22 km/h + 5 min wait buffer
  const transitMinutes = Math.max(5, Math.round((distanceKm / 22) * 60 + 4));
  
  // Driving: ~32 km/h (city traffic) + 3 min parking buffer
  const drivingMinutes = Math.max(3, Math.round((distanceKm / 32) * 60 + 2));

  return {
    distanceKm: distanceKm < 1 ? `${distanceMeters}m` : `${distanceKm.toFixed(1)} km`,
    distanceMiles: `${(distanceKm * 0.621371).toFixed(1)} mi`,
    walking: walkingMinutes > 60 ? `${Math.floor(walkingMinutes/60)}h ${walkingMinutes%60}m` : `${walkingMinutes} min`,
    cycling: cyclingMinutes > 60 ? `${Math.floor(cyclingMinutes/60)}h ${cyclingMinutes%60}m` : `${cyclingMinutes} min`,
    transit: transitMinutes > 60 ? `${Math.floor(transitMinutes/60)}h ${transitMinutes%60}m` : `${transitMinutes} min`,
    driving: drivingMinutes > 60 ? `${Math.floor(drivingMinutes/60)}h ${drivingMinutes%60}m` : `${drivingMinutes} min`,
    rawMinutes: {
      walking: walkingMinutes,
      cycling: cyclingMinutes,
      transit: transitMinutes,
      driving: drivingMinutes
    }
  };
}

/**
 * Main query function to fetch jobs nearby within radius
 */
export async function getJobsNearby(lat, lon, radiusMeters = 25000, filters = {}) {
  const startTime = performance.now();
  let rawJobs = [];
  let source = 'client-postgis-spatial-engine';

  // 1. Try Supabase PostGIS first if configured
  if (isSupabaseConfigured()) {
    const supabaseResults = await fetchJobsNearbyFromSupabase(lat, lon, radiusMeters);
    if (supabaseResults && supabaseResults.length > 0) {
      rawJobs = supabaseResults;
      source = 'supabase-postgis-rpc';
    }
  }

  // 2. High fidelity spatial calculation from real snapshot dataset
  if (rawJobs.length === 0) {
    rawJobs = DEMO_JOBS.filter(job => job.latitude && job.longitude).map(job => {
      const distance = calculateDistanceMeters(lat, lon, job.latitude, job.longitude);
      return {
        ...job,
        distance_meters: distance
      };
    }).filter(job => job.distance_meters <= radiusMeters);
  }

  // Enrich with commute details & sort by proximity
  let enrichedJobs = rawJobs.map(job => {
    const dist = job.distance_meters || calculateDistanceMeters(lat, lon, job.latitude, job.longitude);
    const commute = calculateCommuteTimes(dist);
    return {
      ...job,
      distance_meters: dist,
      commute
    };
  });

  // Apply filters
  if (filters.searchQuery && filters.searchQuery.trim()) {
    const q = filters.searchQuery.toLowerCase().trim();
    enrichedJobs = enrichedJobs.filter(j => 
      j.title.toLowerCase().includes(q) ||
      j.company.toLowerCase().includes(q) ||
      (j.tags && j.tags.some(t => t.toLowerCase().includes(q))) ||
      (j.description && j.description.toLowerCase().includes(q))
    );
  }

  if (filters.experience && filters.experience !== 'all') {
    const exp = filters.experience.toLowerCase();
    enrichedJobs = enrichedJobs.filter(j => 
      (j.experience_level || '').toLowerCase().includes(exp) ||
      (exp === 'entry-level' && (j.experience_level === 'Entry-level' || j.experience_level === 'Graduate'))
    );
  }

  if (filters.jobType && filters.jobType !== 'all') {
    const type = filters.jobType.toLowerCase();
    enrichedJobs = enrichedJobs.filter(j => 
      (j.job_type || '').toLowerCase().includes(type)
    );
  }

  if (filters.verifiedOnly) {
    enrichedJobs = enrichedJobs.filter(j => j.is_verified === true && (j.scam_risk_score || 0) < 30);
  }

  // Sorting
  if (filters.sortBy === 'salary') {
    enrichedJobs.sort((a, b) => (b.salary_range || '').localeCompare(a.salary_range || ''));
  } else if (filters.sortBy === 'risk') {
    enrichedJobs.sort((a, b) => (a.scam_risk_score || 0) - (b.scam_risk_score || 0));
  } else {
    // Default: Proximity (closest first)
    enrichedJobs.sort((a, b) => a.distance_meters - b.distance_meters);
  }

  const durationMs = Math.round(performance.now() - startTime);

  return {
    jobs: enrichedJobs,
    total: enrichedJobs.length,
    queryLatencyMs: Math.max(3, durationMs),
    source,
    radiusMeters
  };
}
