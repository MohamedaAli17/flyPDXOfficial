// SplashScene.jsx — PDX app splash. Pacific-NW dawn + plane takeoff + wordmark assemble.
// Mounted as a child of <Stage> (from animations.jsx). Reads the playhead via window.useTime.

const C = {
  skyTop: '#080c28',
  skyMid: '#2a1a54',
  skyLow: '#7a2d6e',
  ember:  '#e0577f',
  teal:   '#34d6c6',
  tealDeep: '#0e8f8f',
  magenta: '#e0218a',
  purple: '#7b4fd0',
  hood:   '#3a2b66',
  hoodSnow: '#cdbceb',
  midRange: '#1f1746',
  trees:  '#060a20',
  white:  '#ffffff',
};

// Deterministic pseudo-random so layout is stable across frames.
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const r = mulberry(91);
  return Array.from({ length: 54 }, () => ({
    x: r() * 1080,
    y: 50 + r() * 720,
    s: 1 + r() * 1.8,
    p: r(),          // twinkle phase
  }));
})();

const HORIZON = 1300;
const TREES = (() => {
  const r = mulberry(23);
  const arr = [];
  for (let x = -50; x < 1130; x += 56) {
    arr.push({ x: x + r() * 18, h: 120 + r() * 150, w: 44 + r() * 26 });
  }
  return arr;
})();

// progress 0..1 of an eased entrance, given absolute time t.
function appear(t, start, dur, ease) {
  const E = (window.Easing || {});
  const e = ease || E.easeOutCubic || ((x) => x);
  if (t <= start) return 0;
  if (t >= start + dur) return 1;
  return e((t - start) / dur);
}
const lerp = (a, b, p) => a + (b - a) * p;

// ── Layers ───────────────────────────────────────────────────────────────

function Sky({ t }) {
  const o = appear(t, 0, 0.7);
  return (
    <div style={{
      position: 'absolute', inset: 0, opacity: o,
      background: `linear-gradient(180deg, ${C.skyTop} 0%, ${C.skyMid} 46%, ${C.skyLow} 74%, ${C.ember} 90%)`,
    }} />
  );
}

function Stars({ t }) {
  const base = appear(t, 0.2, 0.9);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {STARS.map((s, i) => {
        if (s.y > HORIZON - 120) return null;
        const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + s.p * 6.28));
        const fade = 1 - Math.max(0, (s.y - 760) / 380);
        return (
          <div key={i} style={{
            position: 'absolute', left: s.x, top: s.y,
            width: s.s, height: s.s, borderRadius: '50%',
            background: '#fff',
            opacity: base * tw * 0.9 * Math.max(0.2, fade),
            boxShadow: '0 0 6px rgba(255,255,255,0.7)',
          }} />
        );
      })}
    </div>
  );
}

function Glow({ t }) {
  const p = appear(t, 0.3, 1.3, (window.Easing || {}).easeOutCubic);
  return (
    <div style={{
      position: 'absolute', left: '50%', top: HORIZON,
      width: 1500, height: 1500, marginLeft: -750, marginTop: -1120,
      transform: `scale(${0.7 + 0.3 * p})`,
      opacity: p,
      background: `radial-gradient(circle at 50% 50%, ${C.ember} 0%, rgba(224,33,138,0.32) 26%, rgba(123,79,208,0.0) 58%)`,
      pointerEvents: 'none',
    }} />
  );
}

function Mountains({ t }) {
  const farY = (1 - appear(t, 0.4, 1.1, (window.Easing || {}).easeOutCubic)) * 90;
  const midY = (1 - appear(t, 0.6, 1.1, (window.Easing || {}).easeOutCubic)) * 70;
  const treeY = (1 - appear(t, 0.8, 1.0, (window.Easing || {}).easeOutCubic)) * 60;
  const farO = appear(t, 0.4, 0.8);
  const midO = appear(t, 0.6, 0.8);
  const treeO = appear(t, 0.8, 0.8);

  return (
    <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      {/* Far range with Mt. Hood */}
      <g transform={`translate(0 ${farY})`} opacity={farO}>
        <polygon fill={C.hood} points="0,1240 150,1140 320,1185 470,1010 540,855 615,1010 770,1130 905,1065 1080,1170 1080,1920 0,1920" />
        <polygon fill={C.hoodSnow} opacity="0.92" points="505,920 540,855 576,920 560,912 548,930 532,930 520,912" />
        <polygon fill={C.hoodSnow} opacity="0.5" points="497,955 540,855 584,955 566,946 552,968 528,968 514,946" />
      </g>
      {/* Mid range */}
      <g transform={`translate(0 ${midY})`} opacity={midO}>
        <polygon fill={C.midRange} points="0,1300 210,1215 430,1280 640,1190 840,1270 1080,1205 1080,1920 0,1920" />
      </g>
      {/* Near evergreen ridge */}
      <g transform={`translate(0 ${treeY})`} opacity={treeO}>
        <rect x="0" y={HORIZON} width="1080" height={1920 - HORIZON} fill={C.trees} />
        {TREES.map((tr, i) => (
          <polygon key={i} fill={C.trees}
            points={`${tr.x},${HORIZON - tr.h} ${tr.x - tr.w / 2},${HORIZON + 6} ${tr.x + tr.w / 2},${HORIZON + 6}`} />
        ))}
      </g>
    </svg>
  );
}

function Mist({ t }) {
  const o = appear(t, 1.0, 1.2);
  const d1 = Math.sin(t * 0.5) * 60;
  const d2 = Math.cos(t * 0.4 + 1) * 80;
  const band = (x, y, w, h, op, drift) => ({
    position: 'absolute', left: x + drift, top: y, width: w, height: h,
    borderRadius: '50%',
    background: 'radial-gradient(ellipse at center, rgba(206,225,235,0.5) 0%, rgba(206,225,235,0) 70%)',
    filter: 'blur(14px)', opacity: op * o,
  });
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={band(120, 1180, 560, 140, 0.45, d1)} />
      <div style={band(540, 1240, 640, 130, 0.35, d2)} />
      <div style={band(-40, 1290, 480, 120, 0.4, -d1)} />
    </div>
  );
}

function Plane({ t }) {
  const E = window.Easing || {};
  const tStart = 1.0, tEnd = 3.1;
  const p = appear(t, tStart, tEnd - tStart, E.easeInOutCubic);
  const ax = lerp(150, 1190, p);
  const ay = lerp(1470, 330, p);
  const angle = Math.atan2(330 - 1470, 1190 - 150) * 180 / Math.PI;

  // opacity: in over .4, out over last .5
  let op = appear(t, tStart, 0.4);
  if (t > tEnd - 0.5) op *= 1 - appear(t, tEnd - 0.5, 0.5);
  if (t < tStart || t > tEnd) op = 0;

  const trailLen = lerp(20, 470, appear(t, tStart, 0.9, E.easeOutCubic));

  return (
    <div style={{
      position: 'absolute', left: ax, top: ay,
      transform: `rotate(${angle}deg)`, transformOrigin: 'center',
      opacity: op, pointerEvents: 'none',
    }}>
      {/* Contrail trailing behind the nose */}
      <div style={{
        position: 'absolute', top: -3.5, left: -(trailLen + 30), width: trailLen, height: 7,
        borderRadius: 4,
        background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 78%, rgba(255,255,255,0.9) 100%)',
        filter: 'blur(1.5px)',
      }} />
      <svg width="74" height="42" viewBox="0 0 74 42" style={{ position: 'absolute', left: -37, top: -21, overflow: 'visible' }}>
        <polygon points="70,21 8,4 30,21" fill="#ffffff" />
        <polygon points="70,21 8,38 30,21" fill="#cdd4ea" />
        <polygon points="30,21 8,4 8,38" fill="#aab3d6" opacity="0.7" />
      </svg>
      <div style={{
        position: 'absolute', left: 24, top: -7, width: 14, height: 14, borderRadius: '50%',
        background: 'rgba(255,255,255,0.9)', filter: 'blur(7px)',
      }} />
    </div>
  );
}

function Logo({ t, appName, kicker, tagline }) {
  const E = window.Easing || {};
  const letters = String(appName || 'PDX').split('');
  const kO = appear(t, 1.9, 0.5);
  const kY = (1 - kO) * 18;

  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, top: 1380,
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      fontFamily: 'Archivo, system-ui, sans-serif', textAlign: 'center',
    }}>
      {/* Kicker */}
      <div style={{
        fontSize: 58, fontWeight: 700, letterSpacing: '0.62em',
        color: C.teal, textIndent: '0.62em',
        opacity: kO, transform: `translateY(${kY}px)`,
        textShadow: '0 0 24px rgba(52,214,198,0.45)',
      }}>{kicker || 'FLY'}</div>

      {/* Wordmark — letters assemble in */}
      <div style={{ display: 'flex', gap: 4, marginTop: 18 }}>
        {letters.map((ch, i) => {
          const start = 2.0 + i * 0.16;
          const a = appear(t, start, 0.55, E.easeOutBack);
          return (
            <span key={i} style={{
              fontSize: 340, fontWeight: 900, lineHeight: 0.92,
              letterSpacing: '-0.02em', color: C.white,
              opacity: Math.min(1, a * 1.4),
              transform: `translateY(${(1 - a) * 60}px) scale(${0.6 + 0.4 * a})`,
              transformOrigin: 'center bottom',
              textShadow: '0 12px 50px rgba(0,0,0,0.45)',
              display: 'inline-block',
            }}>{ch}</span>
          );
        })}
      </div>

      {/* Carpet-color accent bars */}
      <div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
        {[C.teal, C.magenta, C.purple, C.ember, C.tealDeep].map((col, i) => {
          const a = appear(t, 2.55 + i * 0.07, 0.45, E.easeOutCubic);
          return (
            <div key={i} style={{
              width: 56 * a, height: 12, borderRadius: 6, background: col,
              opacity: a, boxShadow: `0 0 16px ${col}`,
            }} />
          );
        })}
      </div>

      {/* Tagline */}
      <div style={{
        fontSize: 46, fontWeight: 500, marginTop: 40,
        color: 'rgba(255,255,255,0.82)', letterSpacing: '0.01em',
        opacity: appear(t, 3.0, 0.6),
        transform: `translateY(${(1 - appear(t, 3.0, 0.6)) * 14}px)`,
      }}>{tagline || 'Find your gate. Find your plate.'}</div>
    </div>
  );
}

function Loader({ t }) {
  const o = appear(t, 3.3, 0.5);
  const cols = [C.teal, C.magenta, C.purple];
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, top: 1812,
      display: 'flex', justifyContent: 'center', gap: 20, opacity: o,
    }}>
      {cols.map((col, i) => {
        const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4.2 - i * 0.7));
        return (
          <div key={i} style={{
            width: 18, height: 18, borderRadius: '50%', background: col,
            opacity: pulse, transform: `scale(${0.7 + 0.4 * pulse})`,
            boxShadow: `0 0 14px ${col}`,
          }} />
        );
      })}
    </div>
  );
}

function SplashScene(props) {
  const t = window.useTime ? window.useTime() : 0;
  // gentle continuous camera push for life
  const scale = 1 + 0.045 * appear(t, 0, 4.8, (window.Easing || {}).linear);

  return (
    <div style={{
      position: 'absolute', inset: 0, overflow: 'hidden',
      background: C.skyTop,
      transform: `scale(${scale})`, transformOrigin: 'center center',
    }}>
      <Sky t={t} />
      <Glow t={t} />
      <Stars t={t} />
      <Mountains t={t} />
      <Mist t={t} />
      <Plane t={t} />
      {/* soft vignette */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse 80% 60% at 50% 40%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.35) 100%)',
      }} />
      <Logo t={t} appName={props.appName} kicker={props.kicker} tagline={props.tagline} />
      <Loader t={t} />
    </div>
  );
}

if (typeof module !== 'undefined') module.exports = { SplashScene };
window.SplashScene = SplashScene;
