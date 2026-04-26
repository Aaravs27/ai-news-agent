import React, { useState } from 'react';

const CATEGORY_CONFIG = {
  breaking: { label: 'BREAKING', bg: '#ff2d2d', color: '#fff', glow: 'rgba(255,45,45,0.35)', dot: '#ff8080' },
  trending:  { label: 'TRENDING', bg: '#f59e0b', color: '#1a1008', glow: 'rgba(245,158,11,0.3)', dot: '#fcd34d' },
  analysis:  { label: 'ANALYSIS', bg: '#3b82f6', color: '#fff', glow: 'rgba(59,130,246,0.3)', dot: '#93c5fd' },
};

const ArticleImage = ({ item }) => {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const cat = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.analysis;

  if (!item.image_url || errored) return null;

  return (
    <div style={{
      position: 'relative', width: '100%', height: 180,
      borderRadius: 10, overflow: 'hidden', marginBottom: 14, background: '#0f172a',
    }}>
      {!loaded && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(90deg, #1e293b 25%, #273548 50%, #1e293b 75%)',
          backgroundSize: '200% 100%',
          animation: 'shimmer 1.5s infinite',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 11, color: '#334155', fontFamily: 'monospace', letterSpacing: '0.1em' }}>
            GENERATING IMAGE…
          </span>
        </div>
      )}
      <img
        src={item.image_url}
        alt={item.title}
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        style={{
          width: '100%', height: '100%', objectFit: 'cover',
          opacity: loaded ? 1 : 0, transition: 'opacity 0.5s ease', display: 'block',
        }}
      />
      {loaded && (
        <div style={{
          position: 'absolute', top: 10, left: 10,
          background: cat.bg, color: cat.color,
          fontSize: 9, fontWeight: 700, letterSpacing: '0.12em',
          padding: '3px 8px', borderRadius: 4, fontFamily: 'monospace',
        }}>
          {cat.label}
        </div>
      )}
    </div>
  );
};

export default function NewsCard({ item }) {
  const [hovered, setHovered] = useState(false);
  const cat = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.analysis;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? 'linear-gradient(135deg, #1a2233 0%, #16213a 100%)' : 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        border: `1px solid ${hovered ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)'}`,
        borderRadius: 16, padding: '16px 18px', display: 'flex', flexDirection: 'column',
        cursor: 'default', transition: 'all 0.25s ease',
        boxShadow: hovered ? `0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px ${cat.glow}` : '0 2px 12px rgba(0,0,0,0.3)',
        transform: hovered ? 'translateY(-3px)' : 'none',
        position: 'relative', overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
      `}</style>

      <div style={{
        position: 'absolute', top: -40, right: -40, width: 120, height: 120,
        borderRadius: '50%', background: cat.glow, filter: 'blur(40px)',
        pointerEvents: 'none', opacity: hovered ? 1 : 0.4, transition: 'opacity 0.3s',
      }} />

      <ArticleImage item={item} />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{
            width: 6, height: 6, borderRadius: '50%', background: cat.dot,
            boxShadow: `0 0 6px ${cat.dot}`,
            animation: item.category === 'breaking' ? 'pulse 1.5s ease-in-out infinite' : 'none',
          }} />
          <span style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.12em',
            background: cat.bg, color: cat.color, padding: '2px 8px', borderRadius: 4, fontFamily: 'monospace',
          }}>
            {cat.label}
          </span>
        </div>
        <span style={{ fontSize: 10, color: '#475569', fontFamily: 'monospace' }}>{item.source}</span>
      </div>

      {/* Title */}
      <h2 style={{
        margin: '0 0 10px 0', fontSize: 15, fontWeight: 700, lineHeight: 1.4, color: '#f1f5f9',
        fontFamily: "'Georgia', 'Times New Roman', serif", letterSpacing: '-0.01em',
      }}>
        {item.title}
      </h2>

      {/* Summary — longer, more readable */}
      <p style={{
        margin: '0 0 12px 0', fontSize: 14,
        color: '#94a3b8', lineHeight: 1.75,
        fontFamily: 'system-ui, sans-serif',
      }}>
        {item.summary}
      </p>

      {/* Caption */}
      {item.caption && (
        <p style={{
          margin: '0 0 12px 0', fontSize: 12, color: '#64748b', fontStyle: 'italic',
          lineHeight: 1.5, borderLeft: `2px solid ${cat.bg}`, paddingLeft: 10,
        }}>
          {item.caption}
        </p>
      )}

      {/* Hashtags */}
      {item.hashtags && item.hashtags.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {item.hashtags.map((tag, i) => (
            <span key={i} style={{
              fontSize: 11, color: '#7dd3fc', background: 'rgba(125,211,252,0.08)',
              border: '1px solid rgba(125,211,252,0.15)', padding: '2px 8px', borderRadius: 99, fontFamily: 'monospace',
            }}>
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 10 }}>
        {item.link ? (
          <a href={item.link} target="_blank" rel="noopener noreferrer" style={{
            fontSize: 11, color: cat.dot, textDecoration: 'none', letterSpacing: '0.05em', fontFamily: 'monospace',
          }}>
            READ SOURCE →
          </a>
        ) : <span />}
        {item.published && (
          <span style={{ fontSize: 10, color: '#334155', fontFamily: 'monospace' }}>
            {new Date(item.published).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  );
}