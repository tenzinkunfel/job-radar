import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function decodeXml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml = '', limit = 40) {
  const items = [];
  const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    if (items.length >= limit) break;
    const block = m[1];
    const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const link = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '');
    const desc = decodeXml((block.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '');
    const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
    const source = decodeXml((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '');
    if (title && link) {
      items.push({ title, link, description: desc.slice(0, 320), pubDate, source });
    }
  }
  return items;
}

function registerFeedRoutes(middlewares) {
  middlewares.use('/api/oss-jobs', async (_req, res) => {
    try {
      const [pyRes, wwrRes, himRes] = await Promise.allSettled([
        fetch('https://www.python.org/jobs/feed/rss/', { signal: AbortSignal.timeout(6000) }).then(r => r.ok ? r.text() : ''),
        fetch('https://weworkremotely.com/remote-jobs.rss', { signal: AbortSignal.timeout(6000) }).then(r => r.ok ? r.text() : ''),
        fetch('https://himalayas.app/jobs/api?limit=40', { signal: AbortSignal.timeout(6000) }).then(r => r.ok ? r.json() : null)
      ]);

      const pythonJobs = pyRes.status === 'fulfilled' && pyRes.value ? parseRssItems(pyRes.value, 25) : [];
      const wwrJobs = wwrRes.status === 'fulfilled' && wwrRes.value ? parseRssItems(wwrRes.value, 50) : [];
      const himalayasJobs = himRes.status === 'fulfilled' && Array.isArray(himRes.value?.jobs) ? himRes.value.jobs : [];

      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ pythonJobs, wwrJobs, himalayasJobs }));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  middlewares.use('/api/news-hiring', async (req, res) => {
    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const city = (urlObj.searchParams.get('city') || 'Bengaluru').trim();
      const query = encodeURIComponent(`("${city}" OR tech) (hiring OR jobs OR "software engineer") when:14d`);
      const rssUrl = `https://news.google.com/rss/search?q=${query}&hl=en&gl=US&ceid=US:en`;

      const r = await fetch(rssUrl, { signal: AbortSignal.timeout(6000) });
      const xml = r.ok ? await r.text() : '';
      const articles = parseRssItems(xml, 20);

      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ city, articles }));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message, articles: [] }));
    }
  });
}

export default defineConfig({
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
