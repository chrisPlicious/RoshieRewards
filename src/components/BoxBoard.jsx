import { useEffect } from 'react';
import { PAINTS, isToy } from '../lib/constants';
import { BoxDefs, BoxSvg } from './MysteryBox';
import { ToyPic, loadToys } from './Toy';

/** Find a won prize's look by its name (wins only keep the name): box prizes first, then the wheel's. */
const lookOf = (s, name) => s.boxPrizes.find(p => p.name === name) || s.prizes.find(p => p.name === name) || null;

/** One prize the student got this session, as a paper sticker. */
function PrizeChip({ s, name, fresh }) {
  const p = lookOf(s, name);
  const c = PAINTS[p?.color] || PAINTS.yellow;
  const toy = p && !p.img && isToy(p.icon);
  return (
    <li className={'bx-chip' + (fresh ? ' new' : '')} style={{ '--c': c.c, '--t': c.t }}>
      <span className={'bx-dot' + (p?.img ? ' photo' : toy ? ' toy' : '')} style={p?.img ? { backgroundImage: `url("${p.img}")` } : undefined} aria-hidden="true">
        {toy ? <ToyPic toy={p.icon} color={p.color} /> : !p?.img && <svg viewBox="0 0 48 48"><use href={`#i-${p?.icon || 'gift'}`} /></svg>}
      </span>
      {name}
    </li>
  );
}

const LABEL = {
  ready: n => `Pick a box, ${n}!`, pick: n => `Pick a box, ${n}!`, shake: () => 'What’s inside?',
  open: n => `Good job, ${n}!`, won: n => `Good job, ${n}!`, shuffle: () => 'Watch the boxes!',
};

/**
 * Mystery box mode for a one-on-one session (no stars): three boxes, the student picks one, it opens,
 * and the prize joins their list (the prize itself shows front and center: PrizeSpot, rendered over the whole board).
 * Then the boxes shuffle and get new prizes for the next round.
 * `phase`: 'ready' | 'pick' (the box moves to the middle) | 'shake' | 'open' | 'won' | 'shuffle'.
 * `trio`: { boxes:[{id,color}], order:[box id per slot], picked, prize, seq, hop:{up,down,n} }.
 * `fresh` counts prizes won here, so the newest sticker pops in.
 */
export default function BoxBoard({ s, kid, phase, trio, fresh, rowRef, onPick, onNext }) {
  const kp = PAINTS[kid.color];
  const today = kid.wins.slice(0, kid.won || 0).reverse();
  const canPick = phase === 'ready';
  const hasToys = s.boxPrizes.some(p => isToy(p.icon));
  useEffect(() => { if (hasToys) loadToys().catch(() => {}); }, [hasToys]); // ready before the first box opens
  return (
    <div className="bx">
      <section className="bx-play" aria-label="Mystery boxes">
        <p className="spin-for bx-for" style={{ '--kid': kp.c, '--kid-t': kp.t }}>{LABEL[phase]?.(kid.name)}</p>
        <div className={'mbt ' + phase}>
          <BoxDefs />
          <div className="mbt-row" ref={rowRef}>
            {trio.boxes.map(b => {
              const at = trio.order.indexOf(b.id);
              const chosen = trio.picked === b.id;
              const hop = trio.hop?.up === b.id ? ` up${trio.hop.n % 2}` : trio.hop?.down === b.id ? ` down${trio.hop.n % 2}` : '';
              const cls = 'mbt-box' + (chosen ? ' chosen' : trio.picked != null ? ' away' : '') + hop;
              return (
                <div key={b.id} className={cls} style={{ '--slot': chosen ? 1 : at, '--i': at }}>
                  <div className="mbt-hop">
                    <button
                      type="button" className="mbt-btn" data-box={b.id}
                      aria-disabled={!(canPick || phase === 'won')}
                      aria-label={phase === 'won' ? 'Next round' : `Box ${at + 1}`}
                      onClick={() => (phase === 'won' ? onNext() : onPick(b.id))}
                    >
                      <BoxSvg key={`${b.id}:${trio.seq}`} color={b.color} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bx-list" aria-labelledby="bxListTitle">
        <h2 id="bxListTitle">Prizes so far</h2>
        <p className="bx-count">
          {today.length ? `${kid.name} has ${today.length} ${today.length === 1 ? 'prize' : 'prizes'} this session.` : 'No prizes yet. Pick a box!'}
        </p>
        {today.length > 0 && (
          <ul className="bx-chips">
            {today.map((w, j) => {
              const last = j === today.length - 1 && fresh > 0;
              return <PrizeChip key={last ? `n${fresh}` : `${w.at}-${j}`} s={s} name={w.prize} fresh={last} />;
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
