import Parser from "rss-parser";
import fetch from "node-fetch";

const parser = new Parser();
const feeds = [
  { key: "bbc_top", name: "BBC Top", url: "https://feeds.bbci.co.uk/news/rss.xml" },
  { key: "sky_home", name: "Sky News", url: "https://feeds.skynews.com/feeds/rss/home.xml" }
];

// Simple in-memory store (we'll move to SQLite later)
const store = new Map(); // key -> array of items

export async function pollOnce() {
  for (const f of feeds) {
    try {
      const text = await (await fetch(f.url)).text();
      const feed = await parser.parseString(text);
      const items = (feed.items || []).slice(0, 10).map(i => ({
        id: i.guid || i.link || i.title,
        source_key: f.key,
        source_name: f.name,
        headline: i.title ?? "",
        url: i.link ?? "",
        body: (i.contentSnippet || i.content || "").toString(),
        published_at: i.isoDate ? +new Date(i.isoDate) : Date.now(),
        fetched_at: Date.now()
      }));
      store.set(f.key, items);
    } catch (e) {
      console.error("RSS error", f.key, e.message);
      store.set(f.key, store.get(f.key) || []);
    }
  }
}

export function getItemsBySource(key) {
  return store.get(key) || [];
}

export function getAllNewest() {
  const all = Array.from(store.values()).flat();
  return all.sort((a,b)=>b.published_at - a.published_at).slice(0, 50);
}