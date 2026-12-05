import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../lib/constants';

/** three.js and the toy models load on first use, in their own chunk. Call early to have them ready. */
let lib = null;
export const loadToys = () => (lib ||= import('../lib/toy3d'));

/* Still pictures, one per toy and paint, drawn one per frame so a full prize list never stalls the page. */
const pics = new Map();
const pending = new Map();
let chain = Promise.resolve();
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
function picture(toy, color) {
  const key = `${toy}:${color}`;
  if (pics.has(key)) return Promise.resolve(pics.get(key));
  if (!pending.has(key)) {
    const job = chain.then(nextFrame).then(loadToys).then(m => {
      const url = m.snapshot(toy, color);
      pics.set(key, url);
      return url;
    }).finally(() => pending.delete(key));
    chain = job.catch(() => {});
    pending.set(key, job);
  }
  return pending.get(key);
}

/** A 3D toy as a still picture (for chips and the prize picker). Shows a soft placeholder while it draws. */
export function ToyPic({ toy, color, className = '' }) {
  const key = `${toy}:${color}`;
  const [shot, setShot] = useState(() => ({ key, url: pics.get(key) || null }));
  useEffect(() => {
    if (pics.has(key)) { setShot({ key, url: pics.get(key) }); return; }
    let live = true;
    picture(toy, color).then(url => { if (live) setShot({ key, url }); }, () => {});
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const url = shot.key === key ? shot.url : pics.get(key);
  return url
    ? <img className={'toy-pic ' + className} src={url} alt="" draggable="false" />
    : <span className={'toy-pic wait ' + className} aria-hidden="true" />;
}

/**
 * A live 3D toy that jumps out spinning, then sways (still, with reduced motion).
 * If WebGL can't start, a gift picture stands in.
 */
export function ToyStage({ toy, color }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true, stage = null;
    loadToys().then(m => {
      if (!live || !ref.current) return;
      try {
        stage = m.mountStage(ref.current, toy, color, { still: reducedMotion() });
        stage.play();
      } catch {
        setFailed(true);
      }
    }, () => { if (live) setFailed(true); });
    return () => { live = false; stage?.stop(); };
  }, [toy, color]);
  if (failed) return <svg className="toy-stage" viewBox="0 0 48 48" aria-hidden="true"><use href="#i-gift" /></svg>;
  return <canvas ref={ref} className="toy-stage" aria-hidden="true" />;
}
