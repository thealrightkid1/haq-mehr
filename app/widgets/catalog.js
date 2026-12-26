// catalog.js: the seven widgets, read by both the window manager and the pages.
// Sizes are the visible object. The window is bigger by PAD on every side so its shadow has room.
export const PAD = 40;
export const SIZES = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']];

const WHEN = [['day', 'One a day'], ['hour', 'One an hour'], ['click', 'Only when I click']];

export const WIDGETS = [
  { id: 'world', name: 'World', line: 'Your memory as a small living place behind a paper arch.', size: 'm',
    body: { s: [184, 252], m: [288, 400], l: [640, 420] },
    settings: [
      { key: 'world', label: 'World', from: 'worlds', default: 'spiral' },
      { key: 'battery', label: 'On battery', values: [['still', 'Hold still until I point at it'], ['move', 'Keep moving']], default: 'still' },
    ] },
  { id: 'teach', name: 'Teach', line: 'Type it, paste it or drop it in, and it is remembered.', size: 'm', onTop: true, summoned: true, focus: true,
    body: { s: [380, 176], m: [540, 226], l: [660, 330] },
    settings: [
      { key: 'after', label: 'After saving', values: [['stay', 'Stay open'], ['close', 'Close']], default: 'stay' },
    ] },
  { id: 'pin', name: 'Pin', line: 'One picture from your boards, printed. Peel it for the next.', size: 'm',
    body: { s: [184, 236], m: [300, 380], l: [450, 560] },
    settings: [
      { key: 'board', label: 'Board', from: 'boards', default: '' },
      { key: 'when', label: 'Changes', values: WHEN, default: 'day' },
    ] },
  { id: 'palette', name: 'Palette', line: 'Five colours from a board in the chambers of a shell. Click one to copy its hex.', size: 'm',
    body: { s: [172, 172], m: [284, 284], l: [420, 420] },
    settings: [
      { key: 'board', label: 'Board', from: 'boards', default: '' },
      { key: 'format', label: 'Copy as', values: [['hex', 'Hex'], ['rgb', 'RGB'], ['hsl', 'HSL'], ['oklch', 'OKLCH']], default: 'hex' },
    ] },
  { id: 'memory', name: 'Memory', line: 'One thing it knows about you, kept with a pressed flower.', size: 'm',
    body: { s: [224, 236], m: [300, 420], l: [580, 380] },
    settings: [
      { key: 'type', label: 'Show', from: 'types', default: '' },
      { key: 'when', label: 'Changes', values: WHEN, default: 'day' },
    ] },
  { id: 'learned', name: 'Learned', line: 'What it learned this week, folded up small.', size: 'm',
    body: { s: [236, 172], m: [300, 420], l: [360, 640] },
    settings: [
      { key: 'days', label: 'Go back', values: [['7', 'One week'], ['14', 'Two weeks'], ['30', 'A month']], default: '7' },
    ] },
  { id: 'husband', name: 'Husband', line: 'One line a day from your husband. You were warned.', size: 'm', closeLabel: 'Switch him off',
    body: { s: [188, 188], m: [268, 268], l: [360, 360] },
    settings: [
      { key: 'fold', label: 'Each morning', values: [['folded', 'Arrive folded'], ['open', 'Arrive open']], default: 'folded' },
    ] },
];

const ALIAS = { garden: 'world' };
export const byId = id => WIDGETS.find(w => w.id === (ALIAS[id] || id));
export const defaults = w => Object.fromEntries(w.settings.map(s => [s.key, s.default]));
