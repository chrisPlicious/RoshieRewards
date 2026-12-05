import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PAINTS, PAINT_KEYS, isToy } from '../lib/constants';
import { ToyStage } from './Toy';

/** The mystery box: a construction-paper gift box with a gold ribbon, a bow and question marks. */
const GOLD = '#FFC21A', GOLD_HI = '#FFE27A', GOLD_LO = '#D99100';
const LOOP = 'M200 150C176 112 128 98 122 124C117 146 160 156 200 150Z';
const HOLE = 'M192 145C174 124 146 118 143 130C141 141 166 147 192 145Z';
const FLIP = 'matrix(-1 0 0 1 400 0)';

function Bow() {
  return (
    <g>
      <g fill="#fff" stroke="#fff" strokeWidth="9" strokeLinejoin="round">
        <path d={LOOP} /><path d={LOOP} transform={FLIP} />
        <rect x="185" y="134" width="30" height="24" rx="9" />
      </g>
      <g fill={GOLD}><path d={LOOP} /><path d={LOOP} transform={FLIP} /></g>
      <g fill={GOLD_LO} opacity=".5"><path d={HOLE} /><path d={HOLE} transform={FLIP} /></g>
      <rect x="185" y="134" width="30" height="24" rx="9" fill={GOLD} />
      <path d="M191 140h9" stroke={GOLD_HI} strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}

/** Body and lid. `fib` puts the paper-fiber filter on the big box only (one filter id per page). */
function Box({ c, lo, fib }) {
  const paper = fib ? 'url(#mbfib)' : undefined;
  return (
    <>
      <g className="mb-body">
        <rect x="78" y="190" width="244" height="190" rx="16" fill={c} stroke="#fff" strokeWidth="7" filter={paper} />
        <rect x="82" y="194" width="236" height="16" rx="5" fill={lo} opacity=".55" />
        <rect x="181" y="193.5" width="38" height="183" fill={GOLD} />
        <rect x="187" y="193.5" width="6" height="183" fill={GOLD_HI} opacity=".85" />
        <g className="mb-q" textAnchor="middle" fontSize="100">
          <text x="132" y="327" fill={lo} transform="rotate(-10 129 292)">?</text>
          <text x="129" y="322" fill="#fff" transform="rotate(-10 129 292)">?</text>
          <text x="274" y="327" fill={lo} transform="rotate(12 271 292)">?</text>
          <text x="271" y="322" fill="#fff" transform="rotate(12 271 292)">?</text>
        </g>
      </g>
      <g className="mb-lid">
        <rect x="60" y="146" width="280" height="52" rx="12" fill={c} stroke="#fff" strokeWidth="7" filter={paper} />
        <rect x="64" y="185" width="272" height="9" rx="4" fill={lo} opacity=".45" />
        <rect x="179" y="149.5" width="42" height="45" fill={GOLD} />
        <rect x="185" y="149.5" width="6" height="45" fill={GOLD_HI} opacity=".85" />
        <Bow />
      </g>
    </>
  );
}

/** A small, still box for the "Today's rewards" choice. */
export function MiniBox({ color = 'purple' }) {
  const p = PAINTS[color];
  return (
    <svg className="mini-box" viewBox="48 92 304 298" aria-hidden="true">
      <Box c={p.c} lo={p.lo} />
    </svg>
  );
}

/** A small paper-plate wheel, to stand for the prize wheel next to the box. */
export function MiniWheel() {
  const n = 8, R = 44;
  const slice = i => {
    const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI;
    const x = a => (50 + R * Math.sin(a)).toFixed(2), y = a => (50 - R * Math.cos(a)).toFixed(2);
    return `M50 50L${x(a0)} ${y(a0)}A${R} ${R} 0 0 1 ${x(a1)} ${y(a1)}Z`;
  };
  return (
    <svg className="mini-wheel" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="49" fill="#fff" />
      <g stroke="#fff" strokeWidth="1.6">
        {Array.from({ length: n }, (_, i) => <path key={i} d={slice(i)} fill={PAINTS[PAINT_KEYS[(i * 3) % PAINT_KEYS.length]].c} />)}
      </g>
      <circle cx="50" cy="50" r="13" fill="#fff" />
      <circle cx="50" cy="50" r="8" fill={GOLD} />
    </svg>
  );
}

/** Filters and the glow gradient, once per page, shared by every big box (ids must be unique). */
export function BoxDefs() {
  return (
    <svg className="mb-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="mbfib" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0.5 0 0 0 -0.24" result="w" />
          <feComposite in="w" in2="SourceAlpha" operator="in" result="wc" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="wc" /></feMerge>
        </filter>
        <filter id="mbblur" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="7" /></filter>
        <linearGradient id="mbglow" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={GOLD_HI} stopOpacity=".95" />
          <stop offset=".55" stopColor="#FFF6C8" stopOpacity=".45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** One big mystery box: light rays and a glow (shown when it opens), its shadow, the body and the lid. Needs <BoxDefs /> on the page. */
export function BoxSvg({ color }) {
  const p = PAINTS[color] || PAINTS.purple;
  return (
    <svg className="mb-art" viewBox="0 0 400 420" aria-hidden="true">
      <g className="mb-rays">
        <g className="mb-rays-spin">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M200 196L174 -60L226 -60Z" transform={`rotate(${i * 30} 200 196)`} fill={i % 2 ? '#fff' : GOLD} opacity=".5" />
          ))}
        </g>
      </g>
      <ellipse className="mb-shadow" cx="200" cy="392" rx="150" ry="15" fill="rgba(12,24,70,.45)" filter="url(#mbblur)" />
      <g className="mb-box">
        <path className="mb-glow" d="M90 198L310 198L380 -40L20 -40Z" fill="url(#mbglow)" />
        <Box c={p.c} lo={p.lo} fib />
      </g>
    </svg>
  );
}

/**
 * The opened box's prize, front and center: the board dims, and the prize (a spinning 3D toy, or a round medal
 * with a picture or photo) flies out of the opened box to the middle, with its name and "Next round!" under it.
 * Shown while `phase` is 'open' or 'won'. `fromRef` holds the boxes (the flight starts at the chosen one);
 * `seq` is the round, so each round's prize gets a fresh entrance.
 */
export function PrizeSpot({ phase, prize, seq, kid, fromRef, cueRef, onNext }) {
  const shown = (phase === 'open' || phase === 'won') && !!prize;
  const [held, setHeld] = useState(null); // the last prize stays put while the spotlight fades away
  useEffect(() => {
    if (shown) { setHeld({ prize, seq }); return undefined; }
    const t = setTimeout(() => setHeld(null), 450);
    return () => clearTimeout(t);
  }, [shown, prize, seq]);
  const cur = shown ? { prize, seq } : held;

  // start the flight at the opened box: how far its middle is from where the prize lands
  const artRef = useRef(null);
  useLayoutEffect(() => {
    const el = artRef.current, box = fromRef.current?.querySelector('.mbt-box.chosen .mb-art');
    if (!shown || !el || !box) return;
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    el.style.setProperty('--fx', `${b.left + b.width / 2 - (a.left + a.width / 2)}px`);
    el.style.setProperty('--fy', `${b.top + b.height * 0.4 - (a.top + a.height / 2)}px`);
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = cur?.prize, pz = PAINTS[p?.color] || PAINTS.yellow, kp = PAINTS[kid.color] || PAINTS.red;
  const toy = p && !p.img && isToy(p.icon);
  const won = phase === 'won';
  return (
    <div className={'mb-spot' + (shown ? ' show' : '')} aria-hidden={!shown}>
      <div className="scrim" onClick={onNext} />
      {p && (
        <div key={cur.seq} className="mb-spot-card" role="dialog" aria-modal="true" aria-labelledby="mbSpotFor" aria-describedby="mbSpotName">
          <p className="spin-for mb-spot-for" id="mbSpotFor" style={{ '--kid': kp.c, '--kid-t': kp.t }}>
            {kid.name.length <= 14 ? `Good job, ${kid.name}!` : 'Good job!'}
          </p>
          <div ref={artRef} className="mb-spot-art">
            <span className="mb-spot-rays" aria-hidden="true" />
            {toy ? (
              <div className="mb-toy"><ToyStage toy={p.icon} color={p.color} /></div>
            ) : (
              <div
                className={'mb-medal' + (p.img ? ' photo' : '')} aria-hidden="true"
                style={{ '--c': pz.c, '--t': pz.t, '--cut': pz.c, ...(p.img ? { backgroundImage: `url("${p.img}")` } : {}) }}
              >
                {!p.img && <svg viewBox="0 0 48 48"><use href={`#i-${p.icon}`} /></svg>}
              </div>
            )}
          </div>
          <p className="mb-name" id="mbSpotName">{p.name || 'A prize!'}</p>
          <button
            ref={cueRef} type="button" className={'mb-cue' + (won ? '' : ' hide')}
            tabIndex={won ? 0 : -1} aria-hidden={!won} onClick={onNext}
          >
            Next round!
          </button>
        </div>
      )}
    </div>
  );
}
