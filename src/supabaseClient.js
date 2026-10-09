import { createClient } from '@supabase/supabase-js';

const getEnvVar = (key) => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }
  return undefined;
};

const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
const supabaseAnonKey = getEnvVar('VITE_SUPABASE_ANON_KEY');

export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl !== 'https://your-project-id.supabase.co' &&
    !supabaseUrl.includes('your-project')
  );
};

export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Fetch nearby jobs using PostGIS RPC get_jobs_nearby
 */
export async function fetchJobsNearbyFromSupabase(lat, lon, radiusMeters = 25000) {
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.rpc('get_jobs_nearby', {
      user_lat: parseFloat(lat),
      user_lon: parseFloat(lon),
      radius_meters: parseFloat(radiusMeters)
    });

    if (error) {
      console.warn('Supabase RPC get_jobs_nearby error:', error.message);
      return null;
    }

    return data;
  } catch (err) {
    console.error('Error executing Supabase spatial query:', err);
    return null;
  }
}

/**
 * Submit a scam report to Supabase scam_reports table
 */
export async function submitScamReport({ jobId, reason, details = '', reporterEmail = '' }) {
  if (!supabase) {
    console.log('[Demo Mode] Scam report recorded locally:', { jobId, reason, details });
    return { success: true, mode: 'local' };
  }

  try {
    const { data, error } = await supabase.from('scam_reports').insert([
      {
        job_id: jobId,
        reason,
        details,
        reporter_email: reporterEmail,
      }
    ]);

    if (error) throw error;
    return { success: true, data };
  } catch (err) {
    console.error('Failed to submit scam report:', err);
    return { success: false, error: err.message };
  }
}
