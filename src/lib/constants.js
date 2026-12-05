export const PAINTS = {
  red:    { name: 'Red',    c: '#DC3B26', lo: '#A8291A', t: '#FFFFFF' },
  orange: { name: 'Orange', c: '#F7801E', lo: '#C25A08', t: '#3A1A00' },
  yellow: { name: 'Yellow', c: '#FFC21A', lo: '#CF8A00', t: '#3A2200' },
  lime:   { name: 'Lime',   c: '#9BCB2E', lo: '#6E9614', t: '#1F2E00' },
  green:  { name: 'Green',  c: '#23874A', lo: '#17643A', t: '#FFFFFF' },
  teal:   { name: 'Teal',   c: '#13A89E', lo: '#0B7A72', t: '#032E2B' },
  sky:    { name: 'Sky',    c: '#47B5F0', lo: '#1E86C2', t: '#06304A' },
  blue:   { name: 'Blue',   c: '#2A5CD6', lo: '#1A3E9E', t: '#FFFFFF' },
  purple: { name: 'Purple', c: '#7A4CC2', lo: '#56328F', t: '#FFFFFF' },
  pink:   { name: 'Pink',   c: '#F0609E', lo: '#C23A76', t: '#3B0A22' },
};
export const PAINT_KEYS = Object.keys(PAINTS);

export const ICONS = {
  star: 'Star sticker', gamepad: 'Game', music: 'Music', crayon: 'Crayon', gift: 'Present', hand: 'High five',
  smile: 'Silly face', book: 'Book', crown: 'Crown', balloon: 'Balloon', candy: 'Candy', icecream: 'Ice cream',
  trophy: 'Trophy', rocket: 'Rocket', heart: 'Heart', tv: 'Video', dice: 'Dice', clock: 'Free time', mic: 'Microphone',
};
export const ICON_KEYS = Object.keys(ICONS);

export const STARTER = [
  { name: 'Sticker',         icon: 'star',    color: 'yellow' },
  { name: 'Game time',       icon: 'gamepad', color: 'red' },
  { name: 'Dance party',     icon: 'music',   color: 'purple' },
  { name: 'Draw a picture',  icon: 'crayon',  color: 'green' },
  { name: 'Mystery prize',   icon: 'gift',    color: 'orange' },
  { name: 'Sing a song',     icon: 'mic',     color: 'pink' },
  { name: 'Silly face',      icon: 'smile',   color: 'sky' },
  { name: 'Super high five', icon: 'hand',    color: 'blue' },
];

/**
 * 3D toys for the mystery box, drawn by src/lib/toy3d.js. A prize shows one when its `icon` is one of these keys
 * (they share the `icon` column, so keys stay under its 16-character limit). `color` is the toy's own paint;
 * the prize's color repaints the toy's main part (the fur, the frosting, the robot...).
 */
export const TOYS = {
  'toy-fuzzle': { name: 'Fuzzle',         color: 'purple' },
  'toy-scoops': { name: 'Triple scoop',   color: 'teal' },
  'toy-donut':  { name: 'Sprinkle donut', color: 'pink' },
  'toy-robot':  { name: 'Robo buddy',     color: 'sky' },
  'toy-dino':   { name: 'Baby dino',      color: 'lime' },
  'toy-duck':   { name: 'Rubber ducky',   color: 'yellow' },
  'toy-trophy': { name: 'Golden trophy',  color: 'blue' },
  'toy-star':   { name: 'Lucky star',     color: 'yellow' },
  'toy-medal':  { name: 'Gold medal',     color: 'red' },
  'toy-cupcake':{ name: 'Berry cupcake',  color: 'pink' },
  'toy-boba':   { name: 'Boba tea',       color: 'green' },
  'toy-teddy':  { name: 'Teddy bear',     color: 'orange' },
};
export const TOY_KEYS = Object.keys(TOYS);
export const isToy = icon => Object.hasOwn(TOYS, icon);
/** A stored `icon` value we can draw: a sticker picture or a 3D toy. */
export const cleanIcon = icon => (Object.hasOwn(ICONS, icon) || isToy(icon) ? icon : 'star');
/** What a prize's picture is called, for screen readers. */
export const pictureName = icon => (isToy(icon) ? `3D ${TOYS[icon].name}` : ICONS[icon] || 'Star sticker');

/** What's hidden in the mystery box until the teacher writes their own: all twelve 3D toys (a full box). */
export const STARTER_BOX = TOY_KEYS.map(icon => ({ name: TOYS[icon].name, icon, color: TOYS[icon].color }));
/** The first starter box had only the first six toys. A box still holding exactly those gets the other six added. */
export const FIRST_TOY_BOX = STARTER_BOX.slice(0, 6);

/** The box's first starter list, before the toys. A board still holding exactly this gets the toys instead. */
export const OLD_STARTER_BOX = [
  ['Golden sticker', 'star'], ["Teacher's helper", 'crown'], ['Pick a game', 'gamepad'],
  ['Choose a song', 'music'], ['Free time', 'clock'], ['Balloon', 'balloon'],
];

/** Reward systems: 'wheel' (5 stars = a spin), 'box' (no stars, open a mystery box). 'both' = not picked yet. */
export const GAMES = ['both', 'wheel', 'box'];
/** Box colors that keep white question marks and the gold ribbon readable. */
export const BOX_PAINTS = ['purple', 'red', 'blue', 'pink', 'green'];

export const KID_PAINTS = ['red', 'green', 'purple', 'orange', 'blue', 'pink', 'teal', 'yellow'];
export const GIFT_COLORS = ['#DC3B26', '#7A4CC2', '#23874A', '#F7801E', '#2A5CD6', '#F0609E'];
export const MAX_PRIZES = 12;
export const MIN_PRIZES = 2;
export const MAX_KIDS = 8; // on the Rewards board at once
export const MAX_STUDENTS = 300;
export const NAME_MAX = 24;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rotFor = j => (((j * 37 + 11) % 25) - 12);
export const uid = () => crypto.randomUUID();
export const isUuid = s => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
