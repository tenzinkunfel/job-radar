import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fetchOssJobsPayload, fetchHiringNewsPayload } from './api/_feedHelpers.js';

function registerFeedRoutes(middlewares) {
  middlewares.use('/api/oss-jobs', async (_req, res) => {
    try {
      const payload = await fetchOssJobsPayload();
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  middlewares.use('/api/news-hiring', async (req, res) => {
    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const city = (urlObj.searchParams.get('city') || 'Bengaluru').trim();
      const payload = await fetchHiringNewsPayload(city);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message, articles: [] }));
    }
  });
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [
    react(),
    {
      name: 'job-radar-oss-news-feeds',
      configureServer(server) {
        registerFeedRoutes(server.middlewares);
      },
      configurePreviewServer(server) {
        registerFeedRoutes(server.middlewares);
      }
    }
  ],
  server: {
    port: 5173,
    host: true,
  },
});
