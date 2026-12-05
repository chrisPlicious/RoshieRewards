/**
 * The mystery box's 3D toys, modelled in code with three.js (no model files to download).
 * Loaded on demand (see components/Toy.jsx), so the rest of the app never pays for three.js.
 *
 *  mountStage(canvas, toy, paint)  a live, spinning toy for the prize reveal. Returns { play, stop }.
 *  snapshot(toy, paint)            a still picture (PNG data URL) for chips and the prize picker.
 *
 * The toys themselves live in ./toys: kit.js holds the shared shapes and helpers, set1.js the first six,
 * and each later toy has its own file exporting { make(k, paint), yaw }.
 * The prize's paint recolors each toy's main part (the fur, a scoop, the frosting, the trophy's stand...).
 */

import { PAINTS, TOYS } from './constants';
import { mountStage as mount, picture } from './toys/render.js';
import set1 from './toys/set1.js';
import trophy from './toys/trophy.js';
import star from './toys/star.js';
import medal from './toys/medal.js';
import cupcake from './toys/cupcake.js';
import boba from './toys/boba.js';
import teddy from './toys/teddy.js';

/** Each toy's builder and the turn it rests at, so its face and its best side show. */
const BUILD = {
  ...set1,
  'toy-trophy': trophy,
  'toy-star': star,
  'toy-medal': medal,
  'toy-cupcake': cupcake,
  'toy-boba': boba,
  'toy-teddy': teddy,
};

const defOf = key => BUILD[key] || BUILD['toy-fuzzle'];
const paintOf = (key, paintKey) => (PAINTS[paintKey] || PAINTS[TOYS[key]?.color] || PAINTS.purple).c;

/** A live toy on `canvas`: `play()` makes it jump into a spin, then sway; `stop()` frees everything. */
export function mountStage(canvas, key, paintKey, opts) {
  return mount(canvas, defOf(key), paintOf(key, paintKey), opts);
}

/** A still picture of a toy at its resting turn, as a PNG data URL. */
export function snapshot(key, paintKey) {
  return picture(defOf(key), paintOf(key, paintKey));
}
