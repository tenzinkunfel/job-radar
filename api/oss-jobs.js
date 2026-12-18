import { fetchOssJobsPayload } from './_feedHelpers.js';

export default async function handler(_req, res) {
  try {
    const payload = await fetchOssJobsPayload();
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
