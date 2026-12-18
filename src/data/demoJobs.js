/**
 * Curated Landmarks & Real Snapshot Fallback
 * Landmarks give 1-click spatial centers across states and global hubs
 * without requiring browser GPS or "My Location".
 */

import liveJobsData from './live_jobs.json' with { type: 'json' };

export const POPULAR_LOCALITIES = [
  { name: 'Koramangala 4th Block', lat: 12.9352, lon: 77.6245, shortName: 'Koramangala', category: 'Neighborhood' },
  { name: 'HSR Layout Sector 2', lat: 12.9121, lon: 77.6446, shortName: 'HSR Layout', category: 'Startup Hub' },
  { name: 'Indiranagar 100ft Rd', lat: 12.9784, lon: 77.6408, shortName: 'Indiranagar', category: 'Tech District' },
  { name: 'Embassy TechVillage (ORR)', lat: 12.9279, lon: 77.6810, shortName: 'Bellandur ORR', category: 'Tech Park' },
  { name: 'Manyata Tech Park', lat: 13.0475, lon: 77.6219, shortName: 'Manyata', category: 'Tech Park' },
  { name: 'ITPL Whitefield', lat: 12.9850, lon: 77.7365, shortName: 'Whitefield', category: 'Tech Park' },
  { name: 'Electronic City Phase 1', lat: 12.8452, lon: 77.6602, shortName: 'E-City', category: 'Tech Park' },
  { name: 'MG Road Metro', lat: 12.9756, lon: 77.6066, shortName: 'MG Road', category: 'Metro Station' }
];

export const INITIAL_HUBS = [
  // India (Cross-State Hubs)
  { name: 'Bengaluru (Koramangala)', lat: 12.9352, lon: 77.6245, zoom: 13, country: 'Karnataka, India', category: 'Tech Hub' },
  { name: 'HITEC City, Hyderabad', lat: 17.4435, lon: 78.3772, zoom: 13, country: 'Telangana, India', category: 'Tech Park' },
  { name: 'Gachibowli Financial District', lat: 17.4193, lon: 78.3389, zoom: 13, country: 'Telangana, India', category: 'Tech District' },
  { name: 'CyberHub, Gurugram', lat: 28.4950, lon: 77.0895, zoom: 13, country: 'Haryana, India', category: 'Business Hub' },
  { name: 'Noida Sector 62', lat: 28.6279, lon: 77.3649, zoom: 13, country: 'UP, India', category: 'IT Hub' },
  { name: 'Connaught Place, New Delhi', lat: 28.6315, lon: 77.2167, zoom: 13, country: 'Delhi, India', category: 'Landmark' },
  { name: 'BKC (Bandra Kurla Complex), Mumbai', lat: 19.0653, lon: 72.8680, zoom: 13, country: 'Maharashtra, India', category: 'Business District' },
  { name: 'Powai / Hiranandani, Mumbai', lat: 19.1197, lon: 72.9051, zoom: 13, country: 'Maharashtra, India', category: 'Tech Hub' },
  { name: 'Hinjawadi IT Park, Pune', lat: 18.5913, lon: 73.7389, zoom: 13, country: 'Maharashtra, India', category: 'Tech Park' },
  { name: 'Kharadi EON IT Park, Pune', lat: 18.5515, lon: 73.9511, zoom: 13, country: 'Maharashtra, India', category: 'Tech Park' },
  { name: 'Tidel Park, Chennai', lat: 12.9896, lon: 80.2484, zoom: 13, country: 'Tamil Nadu, India', category: 'Tech Park' },
  // Global Hubs
  { name: 'Salesforce Tower / SoMa, San Francisco', lat: 37.7897, lon: -122.3972, zoom: 13, country: 'USA', category: 'Landmark' },
  { name: 'Flatiron / Madison Sq, New York', lat: 40.7411, lon: -73.9897, zoom: 13, country: 'USA', category: 'Landmark' },
  { name: 'South Lake Union, Seattle', lat: 47.6256, lon: -122.3344, zoom: 13, country: 'USA', category: 'Tech District' },
  { name: 'Old Street Tech City, London', lat: 51.5245, lon: -0.0886, zoom: 13, country: 'UK', category: 'Tech Hub' },
  { name: 'Alexanderplatz / Mitte, Berlin', lat: 52.5219, lon: 13.4132, zoom: 13, country: 'Germany', category: 'Landmark' },
  { name: 'Zuidas Tech District, Amsterdam', lat: 52.3389, lon: 4.8732, zoom: 13, country: 'Netherlands', category: 'Business District' },
  { name: 'One-North Fusionopolis, Singapore', lat: 1.2998, lon: 103.7874, zoom: 13, country: 'Singapore', category: 'Tech Park' }
];

export const ALL_PRESET_LANDMARKS = [...POPULAR_LOCALITIES, ...INITIAL_HUBS];

const liveListings = Array.isArray(liveJobsData) ? liveJobsData : [];
export const DEMO_JOBS = liveListings;
