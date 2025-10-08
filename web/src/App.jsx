import { useEffect, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API || "http://localhost:8787";

function freshnessText(lastUpdate) {
  const age = Math.floor((Date.now() - lastUpdate) / 60000);
  if (age === 0) return "Updated just now";
  return `Updated ${age}m ago`;
}

function freshnessDot(lastUpdate) {
  const age = Date.now() - lastUpdate;
  if (age < 15 * 60 * 1000) return "fresh";
  if (age < 60 * 60 * 1000) return "warm";
  return "stale";
}

function ClusterPanel({ source }) {
  const [clusters, setClusters] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(Date.now());

  useEffect(() => {
    const load = () => {
      fetch(`${API}/api/items?source=${source.key}`)
        .then(r => r.json())
        .then(j => {
          setClusters(j.clusters || []);
          setLastUpdate(Date.now());
        });
    };
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [source.key]);

  return (
    <div className="panel">
      <div className={`panel-header ${source.key}`}>
        <span className={`freshness ${freshnessDot(lastUpdate)}`}></span>
        {source.name.toUpperCase()}
      </div>
      <div className="panel-subheader">{freshnessText(lastUpdate)}</div>
      <div className="wire-list">
        {clusters.map((c, idx) => (
          <div key={idx} className="wire-cluster">
            {/* Main headline card */}
            <div className="wire-headline">
              <div className="headline-text">
                {c.items[0].headline.toUpperCase()}
              </div>
              <div className="meta">
                [{new Date(c.items[0].published_at).toLocaleTimeString([], {
                  hour: "2-digit", minute: "2-digit"
                })}] • {c.items[0].source_name}
              </div>
              {c.items[0].body && (
                <div className="body-preview">
                  {c.items[0].body.slice(0, 120)}…
                </div>
              )}
            </div>

            {/* Sub headlines */}
            {c.items.slice(1).map(sub => (
              <div key={sub.id} className="wire-subheadline">
                • {sub.headline.toUpperCase()} ({sub.source_name})
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [sources, setSources] = useState([]);
  const [clock, setClock] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    fetch(`${API}/api/sources`).then(r => r.json()).then(setSources);
    const t = setInterval(() => setClock(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="app">
      <header className="header">
        <div className="logo">🎙️ Estuary Radio News Desk</div>
        <div className="clock">{clock}</div>
      </header>

      <div className="grid">
        {sources.map(s => (
          <ClusterPanel key={s.key} source={s} />
        ))}
      </div>
    </div>
  );
}