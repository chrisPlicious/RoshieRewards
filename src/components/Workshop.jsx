import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PAINTS, PAINT_KEYS, ICONS, ICON_KEYS, TOYS, TOY_KEYS, MAX_PRIZES, MIN_PRIZES, NAME_MAX, clamp, isToy, pictureName } from '../lib/constants';
import { ui, update, addPrize, renameKid, starterPrizes, starterBoxPrizes, findPrize } from '../lib/board';
import { useStore } from '../lib/store';
import { setPrizePhoto, addPhotoPrizes } from '../lib/prizePhotos';
import { announce } from '../lib/announce';
import { Icon, MiniStar } from './Bits';
import { ToyPic } from './Toy';

/** A name the teacher hasn't really chosen: picking a 3D toy may replace it with the toy's own name. */
const PLACEHOLDER_NAMES = new Set(['', 'New prize', 'Prize', ...TOY_KEYS.map(t => TOYS[t].name)]);

const LIST_WORD = { prizes: 'wheel', boxPrizes: 'box' };

/** Text field that keeps the teacher's typing while focused and follows the board otherwise. */
function NameField({ value, onType, onCommit, ...rest }) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setDraft(value); }, [value]);
  return (
    <input
      {...rest}
      className="field"
      value={draft}
      maxLength={NAME_MAX}
      enterKeyHint="done"
      onFocus={() => { focused.current = true; }}
      onChange={e => { setDraft(e.target.value); onType(e.target.value); }}
      onBlur={e => { focused.current = false; onCommit?.(e.target.value); setDraft(value); }}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
    />
  );
}

const SYNC_TEXT = {
  saved: 'Everything is saved to your account.',
  saving: 'Saving…',
  error: 'Can’t reach the internet right now. Your changes will save when it’s back.',
  idle: '',
};

/**
 * The notebook-paper drawer: prizes, the session's student, star goal, keyboard help, start over.
 * `game` is today's reward system ('wheel' or 'box'): its prize list comes first, and the box has no star goal.
 */
export default function Workshop({ s, game = 'wheel', open, mode, wsRef, pop, setPop, onClose, onSound, onOpenSettings, onChangeStudent }) {
  const { note, sync } = useStore(ui);
  const bodyRef = useRef(null);
  const popRef = useRef(null);
  const fileOne = useRef(null);
  const fileMany = useRef(null);
  const photoTarget = useRef(null);
  const manyTarget = useRef('prizes');
  const [armed, setArmed] = useState(null);
  const armT = useRef(0);
  const [dropRow, setDropRow] = useState(null);
  const [dropping, setDropping] = useState(null); // the list a drop would add to, or null
  const [noteAt, setNoteAt] = useState('prizes'); // which prize list the photo message belongs to
  const P = s.prizes, B = s.boxPrizes, K = s.kids;
  const boxMode = game === 'box';
  const mine = boxMode ? 'boxPrizes' : 'prizes';

  useEffect(() => () => clearTimeout(armT.current), []);
  useEffect(() => { if (!open) setArmed(null); }, [open]);

  const confirmTwice = (key, run) => {
    clearTimeout(armT.current);
    if (armed === key) { setArmed(null); run(); return; }
    setArmed(key);
    armT.current = setTimeout(() => setArmed(null), 3000);
  };
  const focusLater = (sel, select) => requestAnimationFrame(() => {
    const el = wsRef.current?.querySelector(sel);
    if (el) { el.focus(); if (select) el.select?.(); }
  });
  const anchorSel = p => `[data-act="${p.kind}"][data-id="${p.id}"]`;

  /* ---- picker pop-over ---- */
  const togglePop = (kind, id) => setPop(cur => (cur && cur.kind === kind && cur.id === id ? null : { kind, id }));
  const closePopTo = p => { setPop(null); if (p) focusLater(anchorSel(p)); };

  useLayoutEffect(() => {
    if (!pop) return;
    const body = bodyRef.current, el = popRef.current, anchor = wsRef.current?.querySelector(anchorSel(pop));
    if (!body || !el || !anchor) { setPop(null); return; }
    const br = body.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    el.style.left = clamp(ar.left - br.left, 8, body.clientWidth - el.offsetWidth - 8) + 'px';
    el.style.top = (ar.bottom - br.top + body.scrollTop + 8) + 'px';
    (el.querySelector('[aria-pressed="true"]') || el.querySelector('button'))?.focus({ preventScroll: false });
  }, [pop?.kind, pop?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pop) return;
    const down = e => {
      if (!popRef.current?.contains(e.target) && !e.target.closest('[data-act="paint"],[data-act="icon"],[data-act="kpaint"]')) setPop(null);
    };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [pop, setPop]);

  const onPopKey = e => {
    const btns = [...popRef.current.querySelectorAll('[data-icon],[data-paint]')];
    const idx = btns.indexOf(document.activeElement);
    if (idx < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      btns[clamp(idx + (e.key === 'ArrowRight' ? 1 : -1), 0, btns.length - 1)].focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      // the toys sit in rows of four above the five-wide pictures, so find the nearest button straight below/above
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1, at = btns[idx].getBoundingClientRect();
      const cx = at.left + at.width / 2, cy = at.top + at.height / 2;
      let best = null, bestScore = Infinity;
      for (const b of btns) {
        const r = b.getBoundingClientRect(), dy = (r.top + r.height / 2 - cy) * dir;
        if (dy < 4) continue;
        const score = dy + Math.abs(r.left + r.width / 2 - cx) * 2;
        if (score < bestScore) { bestScore = score; best = b; }
      }
      best?.focus();
    }
  };
  const pickPaint = key => {
    const p = pop;
    update(d => {
      const t = p.kind === 'kpaint' ? d.kids.find(k => k.id === p.id) : findPrize(d, p.id);
      if (t) t.color = key;
    });
    closePopTo(p);
  };
  const pickIcon = key => {
    const p = pop;
    update(d => {
      const t = findPrize(d, p.id);
      if (!t) return;
      t.icon = key; t.img = null; t.imagePath = null;
      if (isToy(key)) {
        // a toy comes in its own colors and, unless the teacher named the prize, with its own name
        t.color = TOYS[key].color;
        if (PLACEHOLDER_NAMES.has(t.name.trim())) t.name = TOYS[key].name;
      }
    });
    closePopTo(p);
  };
  const removePhoto = () => {
    const p = pop;
    update(d => { const t = findPrize(d, p.id); if (t) { t.img = null; t.imagePath = null; } });
    closePopTo(p);
  };

  let popBody = null;
  if (pop) {
    if (pop.kind !== 'icon') {
      const cur = pop.kind === 'kpaint' ? K.find(k => k.id === pop.id)?.color : findPrize(s, pop.id)?.color;
      popBody = PAINT_KEYS.map(pk => (
        <button key={pk} type="button" className="paint-btn" data-paint={pk} style={{ '--c': PAINTS[pk].c }} aria-label={PAINTS[pk].name} aria-pressed={pk === cur} onClick={() => pickPaint(pk)} />
      ));
    } else {
      const pz = findPrize(s, pop.id);
      if (pz) {
        const c = PAINTS[pz.color];
        popBody = (
          <>
            <button type="button" className="pop-wide" data-upload onClick={() => { photoTarget.current = pz.id; fileOne.current.value = ''; fileOne.current.click(); }}>
              <Icon id="i-photo" />{pz.img ? 'Change photo' : 'Upload a photo'}
            </button>
            {pz.img && (
              <button type="button" className="pop-wide plain" data-noimg onClick={removePhoto}><Icon id="i-trash" />Remove photo</button>
            )}
            {B.some(x => x.id === pz.id) && (
              <>
                <p className="pop-or">{pz.img ? 'or use a 3D toy instead:' : 'or pick a 3D toy:'}</p>
                <div className="pop-toys">
                  {TOY_KEYS.map(t => (
                    <button
                      key={t} type="button" className="toy-btn" data-icon={t} style={{ '--c': PAINTS[TOYS[t].color].c }}
                      aria-label={`3D ${TOYS[t].name}`} aria-pressed={!pz.img && t === pz.icon} onClick={() => pickIcon(t)}
                    >
                      <ToyPic toy={t} color={!pz.img && t === pz.icon ? pz.color : TOYS[t].color} />
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="pop-or">{pz.img ? 'or use a picture instead:' : 'or pick a picture:'}</p>
            {ICON_KEYS.map(ic => (
              <button key={ic} type="button" className="icon-btn" data-icon={ic} style={{ '--c': c.c, '--t': c.t }} aria-label={ICONS[ic]} aria-pressed={!pz.img && ic === pz.icon} onClick={() => pickIcon(ic)}>
                <svg viewBox="0 0 48 48" aria-hidden="true"><use href={`#i-${ic}`} /></svg>
              </button>
            ))}
          </>
        );
      }
    }
  }

  /* ---- photos ---- */
  const photoOnto = async (id, file) => {
    const p = pop;
    setNoteAt(B.some(x => x.id === id) ? 'boxPrizes' : 'prizes');
    if (await setPrizePhoto(id, file)) {
      setPop(null);
      focusLater(`[data-act="icon"][data-id="${id}"]`);
    } else if (p) focusLater(anchorSel(p));
  };
  const photosAsPrizes = async (files, list) => {
    setNoteAt(list);
    const last = await addPhotoPrizes(files, list);
    if (last) focusLater(`[data-act="pname"][data-id="${last}"]`);
  };
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const rowOf = e => e.target.closest?.('.prize-rows .row')?.dataset.id || null;
  /** Photos dropped on a prize section join that list; anywhere else in the drawer, today's list. */
  const listOf = e => e.target.closest?.('[data-list]')?.dataset.list || mine;

  /** One prize list (the wheel's or the box's): rows to edit, then add buttons. */
  const prizeList = (list, items) => {
    const word = LIST_WORD[list];
    const full = items.length >= MAX_PRIZES;
    return (
      <>
        <p className={'ws-note' + (note?.warn ? ' warn' : '')} role="status" hidden={!note || noteAt !== list}>{note?.msg}</p>
        <ol className="rows prize-rows">
          {items.map((p, i) => {
            const c = PAINTS[p.color];
            const delKey = `pdel:${p.id}`;
            return (
              <li key={p.id} className={'row' + (dropRow === p.id ? ' drop-on' : '')} data-id={p.id}>
                <button className="paint-btn" type="button" data-act="paint" data-id={p.id} style={{ '--c': c.c }} aria-label={`Color: ${c.name}. Change color`} aria-haspopup="true" onClick={() => togglePop('paint', p.id)} />
                <button
                  className={'icon-btn' + (p.img ? ' has-photo' : isToy(p.icon) ? ' is-toy' : '')}
                  type="button" data-act="icon" data-id={p.id}
                  style={{ '--c': c.c, '--t': c.t, ...(p.img ? { backgroundImage: `url("${p.img}")` } : {}) }}
                  aria-label={`Picture: ${p.img ? 'your photo' : pictureName(p.icon)}. Change picture or upload a photo`}
                  aria-haspopup="true"
                  onClick={() => togglePop('icon', p.id)}
                >
                  {!p.img && isToy(p.icon)
                    ? <ToyPic toy={p.icon} color={p.color} />
                    : <svg viewBox="0 0 48 48" aria-hidden="true"><use href={`#i-${p.icon}`} /></svg>}
                </button>
                <NameField
                  data-act="pname" data-id={p.id} value={p.name} placeholder="Prize name" aria-label={`${word === 'box' ? 'Box prize' : 'Prize'} ${i + 1} name`}
                  onType={v => update(d => { const t = findPrize(d, p.id); if (t) t.name = v.slice(0, NAME_MAX); })}
                  onCommit={v => { if (!v.trim()) update(d => { const t = findPrize(d, p.id); if (t) t.name = 'Prize'; }); }}
                />
                <button
                  className={'del' + (armed === delKey ? ' armed' : '')}
                  type="button" data-act="pdel"
                  aria-label={armed === delKey ? `Tap again to remove ${p.name || 'this prize'}` : `Remove ${p.name || 'prize'}`}
                  disabled={items.length <= MIN_PRIZES}
                  onClick={() => confirmTwice(delKey, () => update(d => { d[list] = d[list].filter(x => x.id !== p.id); }))}
                >
                  <Icon id="i-trash" />
                </button>
              </li>
            );
          })}
        </ol>
        <div className="add-pair">
          <button className="add" type="button" disabled={full} onClick={() => { const p = addPrize(list); if (p) focusLater(`[data-act="pname"][data-id="${p.id}"]`, true); }}>
            <Icon id="i-plus" /><span>{full ? `The ${word} is full (${MAX_PRIZES})` : 'Add a prize'}</span>
          </button>
          <button className="add" type="button" disabled={full} onClick={() => { manyTarget.current = list; fileMany.current.value = ''; fileMany.current.click(); }}>
            <Icon id="i-photo" /><span>Add prizes from photos</span>
          </button>
        </div>
      </>
    );
  };

  return (
    <aside
      ref={wsRef}
      className={'workshop' + (open ? ' open' : '')}
      id="workshop"
      aria-label="Prizes and student"
      inert={!open}
      onDragOver={e => {
        if (!hasFiles(e)) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
        const row = rowOf(e);
        setDropRow(row); setDropping(row ? null : listOf(e));
      }}
      onDragLeave={e => { if (!wsRef.current.contains(e.relatedTarget)) { setDropping(null); setDropRow(null); } }}
      onDrop={e => {
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();
        setDropping(null); setDropRow(null);
        const row = rowOf(e);
        if (row && e.dataTransfer.files.length === 1) photoOnto(row, e.dataTransfer.files[0]);
        else photosAsPrizes([...e.dataTransfer.files], listOf(e));
      }}
    >
      <div className="ws-head">
        <h2>Prizes &amp; student</h2>
        <button className="tool round" id="closeWs" type="button" aria-label="Close" onClick={onClose}><Icon id="i-close" /></button>
      </div>
      <div className="ws-body" ref={bodyRef}>
        {(boxMode ? ['boxPrizes', 'prizes'] : ['prizes', 'boxPrizes']).map(list => (
          <section key={list} className={'ws-sec' + (dropping === list ? ' drop-here' : '')} data-list={list}>
            {list === 'prizes' ? (
              <>
                <h3>Prize wheel</h3>
                <p className="hint">
                  {boxMode
                    ? 'For star wheel lessons. Change rewards on the board to use it.'
                    : 'Write your own prizes. Tap the color or the picture to change it, or upload your own photo. You can also drag photos onto this page.'}
                </p>
              </>
            ) : (
              <>
                <h3>Mystery box</h3>
                <p className="hint">
                  {boxMode
                    ? 'The prizes hiding in the three boxes. Every round the boxes shuffle and get new prizes from this list, all different when it has 3 or more. Tap the color or the picture to change it, upload your own photo, or drag photos onto this page.'
                    : 'For mystery box lessons. Change rewards on the board to use it.'}
                </p>
              </>
            )}
            {prizeList(list, list === 'prizes' ? P : B)}
          </section>
        ))}
        <input type="file" ref={fileOne} accept="image/*" hidden onChange={e => { const f = e.target.files[0]; if (f && photoTarget.current) photoOnto(photoTarget.current, f); }} />
        <input type="file" ref={fileMany} accept="image/*" multiple hidden onChange={e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) photosAsPrizes(fs, manyTarget.current); }} />

        <section className="ws-sec">
          <h3>Student</h3>
          <p className="hint">Sessions are one-on-one. Fix the name or color here, or switch to the student you’re teaching next.</p>
          <ol className="rows">
            {K.map(k => {
              const c = PAINTS[k.color];
              return (
                <li key={k.id} className="row kid solo">
                  <button className="paint-btn" type="button" data-act="kpaint" data-id={k.id} style={{ '--c': c.c }} aria-label={`${k.name}'s color: ${c.name}. Change color`} aria-haspopup="true" onClick={() => togglePop('kpaint', k.id)} />
                  <NameField
                    data-act="kname" data-id={k.id} value={k.name} placeholder="Student's name" aria-label="Student's name"
                    onType={v => renameKid(k.id, v)}
                  />
                  {!boxMode && <span className="kid-stars" aria-label={`${k.stars} stars`}><MiniStar />{k.stars}</span>}
                </li>
              );
            })}
          </ol>
          <button className="add" type="button" onClick={onChangeStudent}>
            <Icon id="i-swap" /><span>Change student</span>
          </button>
        </section>

        <section className="ws-sec">
          <h3>{boxMode ? 'Sound' : 'Star goal'}</h3>
          {!boxMode && (<>
          <div className="rule">
            <span className="rule-label" id="ruleLabel">Stars for one reward</span>
            <div className="stepper" role="group" aria-labelledby="ruleLabel">
              <button className="step" type="button" aria-label="Fewer stars" disabled={s.free || s.perSpin <= 1} onClick={() => update(d => { d.perSpin = clamp(d.perSpin - 1, 1, 10); })}><Icon id="i-minus" /></button>
              <span className="step-val" aria-live="polite">{s.perSpin}</span>
              <button className="step" type="button" aria-label="More stars" disabled={s.free || s.perSpin >= 10} onClick={() => update(d => { d.perSpin = clamp(d.perSpin + 1, 1, 10); })}><Icon id="i-plus" /></button>
            </div>
            <div className="preview" aria-hidden="true">
              {!s.free && (
                <>
                  {Array.from({ length: s.perSpin }, (_, j) => <MiniStar key={j} />)}
                  <span className="eq">=</span>
                  <svg className="pgift" viewBox="0 0 48 48" style={{ '--cut': '#fff' }}><use href="#i-gift" /></svg>
                </>
              )}
            </div>
          </div>
          <label className="switch">
            <span>Free spins<small>Your student can spin any time, no stars needed.</small></span>
            <input type="checkbox" checked={s.free} onChange={e => { const v = e.target.checked; update(d => { d.free = v; }); }} />
            <span className="track" aria-hidden="true" />
          </label>
          </>)}
          <label className="switch">
            <span>Sound<small>{boxMode ? 'Pops, chimes and the boxes rattling.' : 'Pops, chimes and the wheel ticking.'}</small></span>
            <input type="checkbox" checked={s.sound} onChange={e => onSound(e.target.checked)} />
            <span className="track" aria-hidden="true" />
          </label>
        </section>

        <section className="ws-sec">
          <h3>Keyboard</h3>
          {boxMode ? (
            <dl className="keys">
              <dt><kbd>1</kbd>–<kbd>3</kbd></dt><dd>Pick a box, left to right</dd>
              <dt><kbd>Space</kbd></dt><dd>Next round: shuffle the boxes</dd>
            </dl>
          ) : (
            <dl className="keys">
              <dt><kbd>1</kbd></dt><dd>Give a star</dd>
              <dt><kbd>Shift</kbd> + <kbd>1</kbd></dt><dd>Take a star back</dd>
              <dt><kbd>Space</kbd></dt><dd>Claim a reward, then spin</dd>
            </dl>
          )}
        </section>

        <section className="ws-sec">
          <h3>Start over</h3>
          <p className="hint">
            {boxMode
              ? 'New session clears this session’s prize list. A new day starts a fresh session by itself. Prizes and the student’s progress stay.'
              : 'New session clears this session’s stars and prizes. A new day starts a fresh session by itself. Prizes and the student’s progress stay.'}
          </p>
          <div className="danger">
            <button className={'btn red' + (armed === 'lesson' ? ' armed' : '')} type="button" onClick={() => confirmTwice('lesson', () => {
              update(d => { d.kids.forEach(k => { if (k.onBoard) { k.stars = 0; k.spent = 0; k.won = 0; } }); });
              announce(boxMode ? 'New session. The prize list is clear.' : 'New session. Stars cleared.');
            })}>
              {armed === 'lesson' ? (boxMode ? 'Tap again to clear the list' : 'Tap again to clear the stars') : 'New session'}
            </button>
            <button className={'btn plain' + (armed === 'starter' ? ' armed' : '')} type="button" onClick={() => confirmTwice('starter', () => {
              update(d => { if (boxMode) d.boxPrizes = starterBoxPrizes(); else d.prizes = starterPrizes(); });
              announce(boxMode ? 'Starter prizes are back in the mystery box.' : 'Starter prizes are back on the wheel.');
            })}>
              {armed === 'starter' ? 'Tap again to replace your prizes' : 'Use starter prizes'}
            </button>
          </div>
        </section>

        <section className="ws-sec">
          <h3>{mode === 'cloud' ? 'Saving' : 'Save online'}</h3>
          <p className="hint">
            {mode === 'cloud'
              ? <span className={'sync-line ' + sync}>{SYNC_TEXT[sync] || SYNC_TEXT.saved}</span>
              : 'Right now everything is saved on this computer only. Sign in from Settings to keep it on every computer.'}
          </p>
          <div className="danger">
            <button className="btn plain" type="button" onClick={onOpenSettings}>Open Settings</button>
          </div>
        </section>

        {pop && (
          <div ref={popRef} className={'pop ' + (pop.kind === 'icon' ? 'icons' : 'paints')} onKeyDown={onPopKey}>
            {popBody}
          </div>
        )}
      </div>
      <div className="ws-foot"><button className="btn" type="button" onClick={onClose}>Done</button></div>
    </aside>
  );
}
