// server/src/index.js
import express from "express";
import cors from "cors";
import Parser from "rss-parser";
import fetch from "node-fetch";

const PORT = process.env.PORT || 8787;
const POLL_MS = 60_000;

// ---------------- Sources ----------------
const SOURCES = [
  { key: "bbc_top", name: "BBC Top Stories", type: "rss" },
  { key: "bbc_uk", name: "BBC UK News", type: "rss" },
  { key: "bbc_world", name: "BBC World News", type: "rss" },
  { key: "sky_home", name: "Sky News", type: "rss" },
  { key: "sky_breaking", name: "Sky Breaking", type: "rss" },
  { key: "sky_sports", name: "Sky Sports", type: "rss" },
  { key: "sky_world", name: "Sky World", type: "rss" },
  { key: "essex_travel", name: "Essex Travel", type: "rss" },
  { key: "radionewshub_x", name: "Radio News Hub", type: "rss" },
  { key: "gb_news", name: "GB News", type: "rss" },
  { key: "gb_news_royal", name: "GB News Royal", type: "rss" },
  { key: "gb_news_sport", name: "GB News Sport", type: "rss" },
  { key: "reuters_rss", name: "Reuters", type: "rss" },
  { key: "weather_london", name: "London Weather", type: "rss" },
  { key: "weather_chelmsford", name: "Chelmsford Weather", type: "rss" },
  { key: "weather_southend", name: "Southend Weather", type: "rss" },
  { key: "essex_police_x", name: "Essex Police", type: "rss" },
  { key: "met_police_x", name: "Met Police", type: "rss" }
];

// ---------------- Feeds ----------------
const RSS_FEEDS = [
  // BBC official
  { key: "bbc_top", name: "BBC Top Stories", url: "http://feeds.bbci.co.uk/news/rss.xml" },
  { key: "bbc_uk", name: "BBC UK News", url: "http://feeds.bbci.co.uk/news/uk/rss.xml" },
  { key: "bbc_world", name: "BBC World News", url: "http://feeds.bbci.co.uk/news/world/rss.xml" },

  // Sky
  { key: "sky_home", name: "Sky News", url: "https://feeds.skynews.com/feeds/rss/home.xml" },
  { key: "sky_breaking", name: "Sky Breaking", url: "https://rss.app/feeds/9TD9HyYp7rrCbyLR.xml" },
  { key: "sky_sports", name: "Sky Sports", url: "https://rss.app/feeds/nyzMHChU8gPSsWaJ.xml" },
  { key: "sky_world", name: "Sky World", url: "https://feeds.skynews.com/feeds/rss/world.xml" },

  // UK/local
  { key: "essex_travel", name: "Essex Travel", url: "https://rss.app/feeds/SY8OmLSsXUGUDvUW.xml" },
  { key: "radionewshub_x", name: "Radio News Hub", url: "https://rss.app/feeds/glE0t0gsagR4pMQj.xml" },
  { key: "gb_news", name: "GB News", url: "https://www.gbnews.com/feeds/news.rss" },
  { key: "gb_news_royal", name: "GB News Royal", url: "https://www.gbnews.com/feeds/royal.rss" },
  { key: "gb_news_sport", name: "GB News Sport", url: "https://www.gbnews.com/feeds/sport.rss" },

  // Weather (BBC)
  { key: "weather_london", name: "London Weather", url: "https://weather-broker-cdn.api.bbci.co.uk/en/observation/rss/2643743" },
  { key: "weather_chelmsford", name: "Chelmsford Weather", url: "https://weather-broker-cdn.api.bbci.co.uk/en/observation/rss/2653266" },
  { key: "weather_southend", name: "Southend Weather", url: "https://weather-broker-cdn.api.bbci.co.uk/en/observation/rss/2637433" },

  // World
  { key: "reuters_rss", name: "Reuters", url: "https://rss.app/feeds/RqPqDHkdWS1xKoxh.xml" },

  // Placeholders
  { key: "essex_police_x", name: "Essex Police", url: "" },
  { key: "met_police_x", name: "Met Police", url: "" }
];

// ---------------- State ----------------
const app = express();
app.use(cors());
app.use(express.json());

const parser = new Parser();
const store = new Map();
const cacheHeaders = new Map();

// ---------------- Helpers ----------------
function normalizeItem(feedMeta, i) {
  const now = Date.now();
  return {
    id: i.guid || i.link || i.title || String(now),
    source_key: feedMeta.key,
    source_name: feedMeta.name,
    headline: i.title ?? "",
    url: i.link ?? "",
    body: (i.contentSnippet || i.content || "").toString(),
    published_at: i.isoDate ? +new Date(i.isoDate) : now,
    fetched_at: now
  };
}

async function fetchRssWithCache(url) {
  if (!url) return { notModified: true, text: "" };
  const hdr = {};
  const prev = cacheHeaders.get(url);
  if (prev?.etag) hdr["If-None-Match"] = prev.etag;
  if (prev?.modified) hdr["If-Modified-Since"] = prev.modified;

  const res = await fetch(url, { headers: hdr });
  if (res.status === 304) return { notModified: true, text: "" };

  cacheHeaders.set(url, {
    etag: res.headers.get("etag"),
    modified: res.headers.get("last-modified")
  });

  return { notModified: false, text: await res.text() };
}

async function pollOnce() {
  for (const f of RSS_FEEDS) {
    if (!f.url) continue;
    try {
      const resp = await fetchRssWithCache(f.url);
      if (resp.notModified) continue;

      const feed = await parser.parseString(resp.text);
      const items = (feed.items || [])
        .slice(0, 15)
        .map(i => normalizeItem(f, i))
        .sort((a, b) => b.published_at - a.published_at); // newest first

      store.set(f.key, items);
      console.log(`[poll] ${f.key}: ${items.length} items`);
    } catch (e) {
      console.error(`[poll] ${f.key} error:`, e.message);
      if (!store.has(f.key)) store.set(f.key, []);
    }
  }
}

function getItemsBySource(key) {
  return store.get(key) || [];
}

function getAllNewest() {
  return Array.from(store.values())
    .flat()
    .sort((a, b) => b.published_at - a.published_at)
    .slice(0, 200);
}

// ---------------- Clustering ----------------
function normalizeHeadline(text) {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(w => !["the","a","an","in","on","at","to","and","of","for","with","as","by","after","over"].includes(w));
}

function clusterItems(items) {
  const clusters = [];
  for (const item of items) {
    const words = normalizeHeadline(item.headline);
    let matched = false;

    for (const c of clusters) {
      const overlap = c.keywords.filter(w => words.includes(w)).length;
      if (overlap >= 3) {
        c.items.push(item);
        matched = true;
        break;
      }
    }

    if (!matched) {
      clusters.push({ keywords: words, items: [item] });
    }
  }
  return clusters;
}

// ---------------- Routes ----------------
app.get("/api/sources", (_req, res) => res.json(SOURCES));

app.get("/api/items", (req, res) => {
  const { source } = req.query;
  let items = source && source !== "all"
    ? getItemsBySource(source)
    : getAllNewest();

  // Sort clusters newest first
  const clusters = clusterItems(items).sort((a, b) => {
    const aTime = a.items[0]?.published_at || 0;
    const bTime = b.items[0]?.published_at || 0;
    return bTime - aTime;
  });

  res.json({ source: source || "all", clusters });
});

// ---------------- Start ----------------
(async () => {
  await pollOnce();
  setInterval(pollOnce, POLL_MS);
  app.listen(PORT, () => console.log(`✅ API running at http://localhost:${PORT}`));
})();