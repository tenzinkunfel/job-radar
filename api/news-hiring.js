import { fetchHiringNewsPayload } from './_feedHelpers.js';

export default async function handler(req, res) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const city = req.query?.city || urlObj.searchParams.get('city') || 'Bengaluru';
    const payload = await fetchHiringNewsPayload(city);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message, articles: [] });
  }
}
