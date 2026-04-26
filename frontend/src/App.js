import React, { useState, useEffect, useCallback } from 'react';
import NewsCard from './components/NewsCard';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const REFRESH_INTERVAL = 30_000; // 30 seconds

const CATEGORIES = ['all', 'breaking', 'trending', 'analysis'];

const CAT_COUNTS = (items) => ({
  all: items.length,
  breaking: items.filter(i => i.category === 'breaking').length,
  trending: items.filter(i => i.category === 'trending').length,
  analysis: items.filter(i => i.category === 'analysis').length,
});

function CountdownRing({ secondsLeft }) {
  const pct = secondsLeft / 30;
  const r = 10;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={28} height={28} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={14} cy={14} r={r} fill="none" stroke="#1e293b" strokeWidth={2.5} />
      <circle
        cx={14} cy={14} r={r}
        fill="none"
        stroke="#3b82f6"
        strokeWidth={2.5}
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - pct)}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 1s linear' }}
      />
    </svg>
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNews = useCallback(async (force = false) => {
    try {
      setRefreshing(true);
      const url = force ? `${API_URL}/news/refresh` : `${API_URL}/news`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setItems(data.items || []);
      setLastUpdated(data.last_updated);
      setError(null);
      setSecondsLeft(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => { fetchNews(); }, [fetchNews]);

  // Auto-refresh timer
  useEffect(() => {
    const interval = setInterval(() => fetchNews(), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchNews]);

  // Countdown tick
  useEffect(() => {
    const tick = setInterval(() => {
      setSecondsLeft(s => (s <= 1 ? 30 : s - 1));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const counts = CAT_COUNTS(items);
  const filtered = activeCategory === 'all'
    ? items
    : items.filter(i => i.category === activeCategory);

  return (
    <div style={{ minHeight: '100vh', background: '#020617', color: '#f1f5f9' }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        ::-webkit-scrollbar { width: 6px; } 
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
      `}</style>

      {/* Header */}
      <header style={{
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        padding: '18px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(2,6,23,0.9)',
        backdropFilter: 'blur(12px)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#3b82f6',
            boxShadow: '0 0 12px #3b82f6',
            animation: 'pulse 2s ease-in-out infinite',
          }} />
          <div>
            <h1 style={{
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              fontFamily: "'Georgia', serif",
              color: '#f8fafc',
            }}>
              AI News Agent
            </h1>
            <p style={{ fontSize: 10, color: '#475569', fontFamily: 'monospace', letterSpacing: '0.06em' }}>
              {items.length} STORIES
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {lastUpdated && (
            <span style={{ fontSize: 10, color: '#334155', fontFamily: 'monospace' }}>
              Updated {new Date(lastUpdated).toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={() => fetchNews(true)}
            disabled={refreshing}
            style={{
              background: 'rgba(59,130,246,0.1)',
              border: '1px solid rgba(59,130,246,0.3)',
              color: '#7dd3fc',
              padding: '6px 14px',
              borderRadius: 8,
              fontSize: 11,
              fontFamily: 'monospace',
              letterSpacing: '0.06em',
              cursor: refreshing ? 'not-allowed' : 'pointer',
              opacity: refreshing ? 0.5 : 1,
              transition: 'all 0.2s',
            }}
          >
            {refreshing ? '↻ REFRESHING…' : '↻ REFRESH'}
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <CountdownRing secondsLeft={secondsLeft} />
            <span style={{ fontSize: 8, color: '#334155', fontFamily: 'monospace' }}>{secondsLeft}s</span>
          </div>
        </div>
      </header>

      {/* Category filter tabs */}
      <div style={{
        padding: '14px 32px',
        display: 'flex',
        gap: 8,
        borderBottom: '1px solid rgba(255,255,255,0.04)',
        background: '#020617',
      }}>
        {CATEGORIES.map(cat => {
          const isActive = cat === activeCategory;
          const colors = {
            all: '#94a3b8',
            breaking: '#ff2d2d',
            trending: '#f59e0b',
            analysis: '#3b82f6',
          };
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                padding: '5px 14px',
                borderRadius: 99,
                fontSize: 11,
                fontFamily: 'monospace',
                letterSpacing: '0.08em',
                fontWeight: 700,
                border: isActive
                  ? `1px solid ${colors[cat]}`
                  : '1px solid rgba(255,255,255,0.08)',
                background: isActive
                  ? `${colors[cat]}1a`
                  : 'transparent',
                color: isActive ? colors[cat] : '#475569',
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {cat.toUpperCase()}
              <span style={{
                background: isActive ? colors[cat] : '#1e293b',
                color: isActive ? '#fff' : '#64748b',
                borderRadius: 99,
                padding: '0 5px',
                fontSize: 9,
                lineHeight: '16px',
              }}>
                {counts[cat]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main content */}
      <main style={{ maxWidth: 1400, margin: '0 auto', padding: '28px 32px' }}>
        {loading && (
          <div style={{ textAlign: 'center', padding: '80px 0' }}>
            <div style={{
              width: 40,
              height: 40,
              border: '3px solid #1e293b',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              margin: '0 auto 16px',
            }} />
            <p style={{ color: '#475569', fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.1em' }}>
              FETCHING & ANALYZING NEWS…
            </p>
          </div>
        )}

        {error && !loading && (
          <div style={{
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 12,
            padding: '20px 24px',
            marginBottom: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            <span style={{ color: '#ef4444', fontSize: 18 }}>⚠</span>
            <div>
              <p style={{ color: '#fca5a5', fontSize: 13, fontWeight: 600 }}>Backend connection failed</p>
              <p style={{ color: '#64748b', fontSize: 11, fontFamily: 'monospace', marginTop: 4 }}>{error}</p>
              <p style={{ color: '#475569', fontSize: 11, marginTop: 4 }}>
                Make sure the Flask backend is running on port 5000.
              </p>
            </div>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#334155' }}>
            <p style={{ fontSize: 32, marginBottom: 12 }}>◎</p>
            <p style={{ fontFamily: 'monospace', letterSpacing: '0.1em', fontSize: 12 }}>
              NO {activeCategory.toUpperCase()} STORIES YET
            </p>
          </div>
        )}

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: 16,
        }}>
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              style={{ animation: `fadeIn 0.4s ease both`, animationDelay: `${idx * 0.05}s` }}
            >
              <NewsCard item={item} />
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid rgba(255,255,255,0.04)',
        padding: '16px 32px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <span style={{ fontSize: 10, color: '#1e293b', fontFamily: 'monospace' }}>
          AI NEWS AGENT · MVP
        </span>
        <span style={{ fontSize: 10, color: '#1e293b', fontFamily: 'monospace' }}>
          AUTO-REFRESH 30s · {filtered.length} ITEMS
        </span>
      </footer>
    </div>
  );
}