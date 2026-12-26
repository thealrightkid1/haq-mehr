// catalog.js: the seven widgets, read by the window manager, the pages and the main window.
// Sizes are the visible object. The window is bigger by PAD on every side so its shadow and its tab of controls have room.
export const PAD = 36;
export const SIZES = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']];

const WHEN = [['day', 'Once a day'], ['hour', 'Every hour'], ['click', 'Only when I click']];
const INK = [['acid', 'Acid'], ['blue', 'Ultramarine'], ['red', 'Blood red'], ['bone', 'No ink, just bone']];
export const WORLDS = [['spiral', 'Spiral'], ['garden', 'Garden'], ['sky', 'Night sky'], ['reef', 'Reef'], ['city', 'City'], ['mehndi', 'Mehndi'], ['brain', 'Brain'], ['wall', 'Wall of pins']];

export const WIDGETS = [
  { id: 'world', name: 'World', line: 'Your memory on one frame of film, still moving.', size: 'm',
    body: { s: [204, 252], m: [304, 400], l: [640, 424] },
    settings: [
      { key: 'world', label: 'World', values: WORLDS, default: 'spiral' },
      { key: 'motion', label: 'Movement', values: [['point', 'When I point at it'], ['always', 'All the time, slowly']], default: 'point' },
      { key: 'ink', label: 'Edge print', values: INK, default: 'acid' },
    ] },
  { id: 'teach', name: 'Teach', line: 'A slip of paper. Type on it or drop a picture on it, and it is remembered.', size: 'm', onTop: true, summoned: true,
    body: { s: [400, 196], m: [560, 260], l: [680, 380] },
    settings: [
      { key: 'after', label: 'After saving', values: [['stay', 'Stay open'], ['close', 'Close']], default: 'stay' },
    ] },
  { id: 'pin', name: 'Pin', line: 'One picture from your boards, mounted on black. Click it for the next.', size: 'm',
    body: { s: [204, 244], m: [320, 400], l: [460, 580] },
    settings: [
      { key: 'board', label: 'Board', from: 'boards', default: '' },
      { key: 'when', label: 'Changes', values: WHEN, default: 'day' },
      { key: 'print', label: 'Printed', values: [['as', 'As I saved it'], ['copy', 'Photocopied'], ['dots', 'Halftone'], ['negative', 'Negative'], ['solar', 'Solarised']], default: 'as' },
    ] },
  { id: 'palette', name: 'Palette', line: 'Five torn strips of colour from a board. Click one to copy it.', size: 'm',
    body: { s: [184, 250], m: [440, 196], l: [440, 560] },
    settings: [
      { key: 'board', label: 'Board', from: 'boards', default: '' },
      { key: 'format', label: 'Copy as', values: [['hex', 'Hex'], ['rgb', 'RGB'], ['hsl', 'HSL'], ['oklch', 'OKLCH']], default: 'hex' },
    ] },
  { id: 'memory', name: 'Memory', line: 'One thing it knows about you, winding into a flower. Click to read it straight.', size: 'm',
    body: { s: [216, 216], m: [316, 316], l: [460, 460] },
    settings: [
      { key: 'type', label: 'Show', from: 'types', default: '' },
      { key: 'when', label: 'Changes', values: WHEN, default: 'day' },
      { key: 'ink', label: 'Ink', values: INK, default: 'acid' },
    ] },
  { id: 'learned', name: 'Learned', line: 'A crumpled receipt for what it learned this week.', size: 'm',
    body: { s: [212, 216], m: [276, 440], l: [340, 660] },
    settings: [
      { key: 'days', label: 'Go back', values: [['7', 'One week'], ['14', 'Two weeks'], ['30', 'A month']], default: '7' },
    ] },
  { id: 'husband', name: 'Husband', line: 'One line a day from your husband. You were warned.', size: 'm', closeLabel: 'Switch him off',
    body: { s: [196, 232], m: [276, 330], l: [372, 446] },
    settings: [
      { key: 'ink', label: 'Printed in', values: INK.slice(0, 3), default: 'red' },
    ] },
];

const ALIAS = { garden: 'world' };
export const byId = id => WIDGETS.find(w => w.id === (Object.hasOwn(ALIAS, id) ? ALIAS[id] : id));
export const defaults = w => Object.fromEntries(w.settings.map(s => [s.key, s.default]));
