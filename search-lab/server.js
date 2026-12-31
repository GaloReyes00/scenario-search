// server.js — serves the page and answers searches. Runs only on this computer.
//
//   npm start   ->   http://localhost:5173

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { embed } from './embed.js';
import { phrases } from './phrases.js';
import { buildMap, keywordSearch, meaningSearch, pickTopic } from './search.js';

const PORT = process.env.PORT || 5173;
const MAX_QUERY = 200;     // characters
const CLOSE_ENOUGH = 0.5;  // below this, say "no close match" instead of guessing

console.log(`Reading ${phrases.length} phrases...`);
const texts = phrases.map(phrase => phrase.text);
const vectors = await embed(texts);
const labels = phrases.map(phrase => phrase.topic);
const toMap = buildMap(vectors, labels);
const points = phrases.map((phrase, id) => ({ id, ...phrase, at: toMap(vectors[id]) }));
const page = await readFile(new URL('./public/index.html', import.meta.url));

async function search(query) {
  const started = performance.now();
  const [vector] = await embed([query]);
  const meaning = meaningSearch(vector, vectors);
  return {
    at: toMap(vector),
    topic: pickTopic(vector, vectors, labels),
    meaning,
    keyword: keywordSearch(query, texts),
    confident: meaning[0].score >= CLOSE_ENOUGH,
    ms: Math.round(performance.now() - started),
  };
}

const server = http.createServer(async (req, res) => {
  const json = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return json(405, { error: 'only GET is supported' });
    if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(page);
    }
    if (url.pathname === '/api/phrases') return json(200, points);
    if (url.pathname === '/api/search') {
      const query = (url.searchParams.get('q') || '').trim();
      if (!query || query.length > MAX_QUERY) return json(400, { error: `type 1 to ${MAX_QUERY} characters` });
      return json(200, await search(query));
    }
    json(404, { error: 'not found' });
  } catch (error) {
    console.error(error);
    json(500, { error: 'search failed' });
  }
});

server.listen(PORT, 'localhost', () => console.log(`Dental Search Lab: http://localhost:${PORT}`));
