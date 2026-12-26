// dev-data.js: an invented designer's memory base, so the app can be opened and judged without the backend.
// Every person, brand and project in here is made up.
import { makeBoards } from './dev-pins.js';

const DAY = 86400000, NOW = Date.now();
export const NAME = 'Marlo';
export const TYPES = ['how-i-work', 'like', 'dislike', 'idea', 'history', 'decision', 'lesson', 'person', 'fact', 'reference'];

export function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const PT = 'Pip and Tansy', FD = 'Fennimore Dental', NB = 'Nightbus Zine', LT = 'Low Tide Ceramics', TP = 'Tamarind Post', ME = '';

// type, project, days ago, title, text
const RAW = [
  ['how-i-work', ME, 402, 'Greyscale first', 'I lay everything out in grey before any colour goes in. If the page only works because the orange is nice, the page does not work.'],
  ['how-i-work', ME, 388, 'Two directions, never three', 'Show clients two directions. With three, the middle one always wins because it feels safe, and it is always the one I made at 1am to fill the slot.'],
  ['how-i-work', ME, 361, 'Print it and walk past it', 'Anything with type on it gets printed and taped to the kitchen door. If I can read it while carrying a mug past it, the hierarchy is fine.'],
  ['how-i-work', ME, 297, 'Mornings for drawing', 'I draw before noon and answer messages after. Do not hand me copy questions at 9.'],
  ['how-i-work', FD, 233, 'Name layers like a person', 'Layers get real names before a file is shared. Rafi opened Frame 4471 once and has never let it go.'],
  ['how-i-work', ME, 190, 'Real words from the first sketch', 'No placeholder latin. Write the real sentence, even badly, because the length of the sentence is half of the layout.'],
  ['how-i-work', ME, 121, 'Eight point spacing, four for type', 'Spacing moves in steps of 8. Line heights move in steps of 4. If something needs a 13, something else is wrong.'],
  ['how-i-work', TP, 64, 'Send a video instead of a document', 'Handover is a six minute screen recording where I click through the file and talk. Nobody reads the pdf, everybody watches the video at 1.5x.'],
  ['how-i-work', ME, 18, 'Friday folder', 'On Fridays I drop everything I saved that week into one folder and delete half of it. What survives goes on a board.'],
  ['how-i-work', ME, 3, 'Check at arm\'s length', 'Before I send a phone design I hold the actual phone at arm\'s length and squint. The button I can still find is the main button, whatever the brief says.'],

  ['like', ME, 395, 'Warm greys', 'Greys with a little brown in them. They sit next to skin and food without making either look ill.'],
  ['like', ME, 370, 'Hand-painted shop signs', 'Hand-painted shop signs, especially where the painter ran out of room and squeezed the last two letters.'],
  ['like', PT, 318, 'Uncoated stock', 'Uncoated paper with a bit of tooth, around 120gsm. I like when the ink sinks in and the black goes soft.'],
  ['like', ME, 281, 'One enormous thing', 'Layouts with one enormous thing and a lot of quiet around it.'],
  ['like', ME, 240, 'Tomato red next to pale pink', 'Tomato red touching pale pink. It should clash and it never does. Works best when the red is the small one.'],
  ['like', LT, 176, 'Glaze that breaks at the rim', 'The way a glaze thins and goes brown where it breaks over a rim. I want buttons to have edges like that.'],
  ['like', ME, 133, 'Captions with opinions', 'Museum captions written by someone who clearly has a favourite.'],
  ['like', NB, 87, 'Misregistration', 'Risograph prints where the pink has slipped a millimetre off the blue. Leave the slip in.'],
  ['like', ME, 41, 'Corners that start bending early', 'Corners with a continuous curve, the kind that start bending early. A plain circle corner looks bitten.'],
  ['like', ME, 9, 'Old bus tickets', 'Old bus tickets. Tiny type, four sizes, somehow perfectly clear.'],

  ['dislike', ME, 399, 'Centred paragraphs', 'Body copy set centred. Headlines, fine. A paragraph with two ragged sides, no.'],
  ['dislike', ME, 352, 'Purple to blue gradients', 'The purple to blue gradient on everything. If a brand could swap logos with nine others and nobody noticed, start again.'],
  ['dislike', FD, 305, 'Laughing at salad', 'Any photo where someone laughs at a salad, a laptop or their own teeth. For the dental site we shoot real patients or we draw.'],
  ['dislike', ME, 268, 'Hairline type on photos', 'Thin white type over a busy photo. It only ever works on the photo it was mocked up with.'],
  ['dislike', ME, 214, 'Fake paper texture', 'Paper texture on a screen, unless it was actually scanned from paper and there is a reason for it.'],
  ['dislike', TP, 155, 'Pop-ups before the first sentence', 'A newsletter pop-up before I have read one sentence of the thing I am meant to subscribe to.'],
  ['dislike', ME, 102, 'Icons with four meanings', 'The little sparkle icon. It means AI, or new, or premium, or clean. Use a word.'],
  ['dislike', ME, 46, 'Feedback as a vibe', 'Feedback that says it needs more energy. Ask what they would remove, that answer is always useful.'],
  ['dislike', ME, 12, 'Shadows that point two ways', 'Shadows in one layout that fall in different directions. There is one lamp in the room.'],

  ['idea', ME, 377, 'A font from my nan\'s shopping lists', 'My nan crosses her sevens and joins her double letters. Scan forty shopping lists and draw a typeface with six versions of every vowel.'],
  ['idea', NB, 326, 'A zine you read by torch', 'Black ink on black paper, spot gloss only. You need a torch to read it. Theme: things people do on night buses.'],
  ['idea', PT, 274, 'Tea tins that stack into a picture', 'Each tin carries one slice of a long garden drawing. Five tins on a shelf line up into the whole garden, and the seasonal tin is always the bit with the cat.'],
  ['idea', ME, 229, 'Colour diary', 'One swatch a day, taken from something I actually saw, with a four word name. At the end of the year print it as a poster with 365 chips.'],
  ['idea', LT, 168, 'A shop page that is a kiln log', 'Let the shop show each firing as a dated log: what went in, what cracked, what came out. The pots that survived are for sale.'],
  ['idea', ME, 117, 'Portfolio with only the offcuts', 'A portfolio that shows only the rejected versions, with the reason each one died. Link to the finished work in small type at the bottom.'],
  ['idea', FD, 79, 'Waiting room poster you finish yourself', 'A big line drawing of a mouth full of tiny rooms, printed in pale blue, with a cup of pencils under it. New one every month.'],
  ['idea', ME, 33, 'Swap crits', 'Once a month four of us swap files and each person redesigns one screen of someone else\'s project in 40 minutes. No explaining allowed.'],
  ['idea', ME, 5, 'Letter-shaped biscuits', 'A biscuit cutter set in one good slab serif. Lowercase only. The g would be a nightmare and also the whole point.'],

  ['history', ME, 410, 'First job was menus', 'Started out laying out menus for a family restaurant at 17, paid in noodles. Learned more about hierarchy from the specials page than from first year.'],
  ['history', ME, 392, 'Textiles before graphics', 'Did two years of textiles before switching to graphics. That is why I think in repeats and why my grids always have a half drop in them somewhere.'],
  ['history', ME, 344, 'The poster that got stolen', 'My degree show poster was stolen off the wall twice in one week. Still the best review I have had.'],
  ['history', TP, 291, 'Tamarind Post was a group chat', 'Tamarind Post began as a group chat about lunch in 2021. The first issue went to 31 people and one of them was my dentist.'],
  ['history', ME, 251, 'Left the agency', 'Left the agency after three years. I was good at decks. I missed making the thing the deck was about.'],
  ['history', NB, 203, 'Issue one was printed upside down', 'The first Nightbus came back from the printer with every second page upside down. We sold it as a two way zine and it went in a day.'],
  ['history', LT, 149, 'Took a throwing class to get the job', 'I took a six week throwing class before pitching to Low Tide. Every bowl collapsed. Bea hired me because I brought the bowls.'],
  ['history', ME, 96, 'Moved the desk to the window', 'Moved the desk to the window in September and the colours in my work got lighter within a week. Probably keep it here.'],

  ['decision', FD, 382, 'Fennimore gets one typeface', 'One type family across the whole dental brand, two weights. Appointment cards, website and the sign outside all use the same one.'],
  ['decision', PT, 337, 'No green on the tea', 'We are not using green anywhere on the packaging. Every other tea on that shelf is green. Ground is warm white and the flower does the work.'],
  ['decision', ME, 300, 'Stopped taking logo-only work', 'No more logo-only jobs. If I cannot touch the packaging, the site or the sign, the logo ends up alone and embarrassed.'],
  ['decision', TP, 246, 'Tamarind stays plain text first', 'The newsletter is designed as plain text first, then dressed. If images fail to load it should still feel finished.'],
  ['decision', LT, 187, 'Shoot pots on the kitchen floor', 'All Low Tide photos are taken on Bea\'s kitchen floor at around 4pm. Same tiles, same light, no props except one tea towel.'],
  ['decision', NB, 139, 'Two inks per issue', 'Nightbus uses two inks per issue and never black. Issue six is teal and fluorescent orange.'],
  ['decision', FD, 92, 'Booking in three taps', 'Booking takes three taps or we cut something. Reason for visit moved to after the time is chosen, because people abandon at the word reason.'],
  ['decision', PT, 51, 'Keep the wobbly line', 'The drawn line on the tins stays wobbly. We tested a cleaned-up version and Odile said it looked like it had been told off.'],
  ['decision', ME, 15, 'Raise the day rate in January', 'Day rate goes up in January. Existing clients get two months at the old one and a nice email.'],

  ['lesson', ME, 366, 'Ask who signs it off', 'Ask in the first meeting who signs it off. I once spent five weeks pleasing the wrong brother.'],
  ['lesson', PT, 313, 'Foil needs more room than you think', 'Copper foil fills in below about 0.3mm. The leaf veins closed up on the first tin proof. Thicken the lines or lose them.'],
  ['lesson', FD, 263, 'White is not neutral in a clinic', 'Pure white screens made the dental site feel like the lamp over the chair. A soft warm white cut the bounce rate and made the photos kinder.'],
  ['lesson', ME, 219, 'Price the third round', 'The third round of changes is where the money goes. Two rounds included, the third has a price, and suddenly two is plenty.'],
  ['lesson', TP, 164, 'Longer lines read slower on phones', 'Above about 42 characters a line on a phone, people skim. We went from 17px to 18px and the replies went up.'],
  ['lesson', LT, 126, 'Terracotta shifts on screen', 'Terracotta goes salmon on cheap phones. Nudge it darker and a little browner, then check on the worst phone in the house.'],
  ['lesson', NB, 73, 'Fluorescent ink does not proof', 'Fluorescent orange cannot be shown on a screen or a normal proof. Always carry the actual ink swatch to the meeting.'],
  ['lesson', ME, 28, 'Say the bad news first', 'When a date slips, say it in the first line. Nobody has ever been angrier about a short email.'],

  ['person', LT, 379, 'Bea runs Low Tide', 'Bea Marchetti-Oyelaran runs Low Tide Ceramics from a garage by the harbour. Decides fast, hates meetings, replies with photos of kilns.'],
  ['person', PT, 330, 'Odile owns the tea company', 'Odile Varga owns Pip and Tansy. She notices everything and says it a day later. Give her 24 hours before asking what she thinks.'],
  ['person', FD, 287, 'Rafi builds what I draw', 'Rafi Lindqvist is the developer on the dental site. Likes specs with numbers, sends back better easing curves than I gave him.'],
  ['person', FD, 236, 'Dr Fennimore is colour blind', 'Dr Fennimore is red-green colour blind. Never explain a design to him by colour name, and never put red against green in anything he has to approve.'],
  ['person', NB, 181, 'Tomasz prints the zine', 'Tomasz Adeyemi-Holt at the riso studio. Closed on Wednesdays. Brings biscuits, wants files as separate greyscale layers.'],
  ['person', ME, 112, 'Juno gets the bad drafts', 'Juno sees everything first. If Juno replies with one word it is good. If Juno replies with a paragraph, start over.'],
  ['person', TP, 58, 'Wren edits Tamarind', 'Wren Castellane-Iqbal edits the newsletter and cuts my captions in half. Always right, never gentle.'],
  ['person', ME, 21, 'The framer on Alder Street', 'The framer on Alder Street does museum glass at normal prices if you bring your own mount.'],

  ['fact', ME, 405, 'Left-handed', 'I am left-handed, so I notice every interface that puts the good button under my palm.'],
  ['fact', ME, 356, 'Screens are calibrated on the first', 'Both monitors get calibrated on the first of the month. If a colour looks off mid-month it is the file.'],
  ['fact', PT, 309, 'The tin is 74 by 110', 'The Pip and Tansy tin is 74mm wide and 110mm tall with a 9mm seam at the back. Nothing important goes within 6mm of the seam.'],
  ['fact', FD, 259, 'Fennimore blue', 'Fennimore blue is #2F6F8F on screen. On the sign it is a tile glaze, and the glaze is the true one. Match the screen to the tile.'],
  ['fact', NB, 198, 'Nightbus comes out four times a year', 'Nightbus comes out in February, May, August and November. Files are due with Tomasz three weeks before.'],
  ['fact', ME, 144, 'Laptop is the slow one', 'My laptop struggles past about 40 artboards. Split big files by section.'],
  ['fact', TP, 83, 'Tamarind goes out Sunday at 8', 'The newsletter goes out on Sunday at 8 in the morning. 6,400 readers, most of them on phones, most of them in bed.'],
  ['fact', ME, 37, 'Allergic to lilies', 'Allergic to lilies. Please stop putting them in moodboards as if I will ever photograph one.'],
  ['fact', LT, 7, 'Next firing is on the ninth', 'Next Low Tide firing comes out on the ninth. Forty two pieces, the new grey glaze, and one very ambitious jug.'],

  ['reference', ME, 374, 'Ferry timetables from the seventies', 'Ferry timetables from the seventies: dense, calm, one blue. Look at how the night crossings are shaded.'],
  ['reference', PT, 322, 'Seed packet drawings', 'Old seed packet drawings where the vegetable is heroic and the type is tiny. The direction for the tea tins came from here.'],
  ['reference', ME, 272, 'The lift buttons at the old library', 'The lift buttons at the old library. Big, concave, they glow from underneath, and you can use them with an elbow.'],
  ['reference', TP, 225, 'Letters pages in old magazines', 'Letters pages in old magazines. Three columns, tiny initials, and the editor\'s replies in italics. Tamarind\'s reader section should feel like that.'],
  ['reference', LT, 160, 'Tide charts', 'Printed tide charts. The curve is the whole design. Used it for the Low Tide mark and it still makes me happy.'],
  ['reference', NB, 107, 'Night photos through wet windows', 'Photos taken through a wet bus window at night, where every light turns into a soft hexagon. Cover direction for issue six.'],
  ['reference', FD, 69, 'Swimming pool signs', 'Swimming pool signs. Friendly, bossy, readable with water in your eyes. Good model for clinic wayfinding.'],
  ['reference', ME, 25, 'Kitchen timers', 'Mechanical kitchen timers. One control, you can feel the state of it, and it tells you when it is finished.'],
  ['reference', ME, 1, 'Moss on the north wall', 'The moss on the north wall behind the studio, six greens in one square foot. Photographed it for the colour diary.'],
];

// spare parts, used only when ?n= asks for more memories than the hand-written ones
const MORE = {
  'how-i-work': [['Start with the {thing}', 'I start with the {thing} and let everything else answer to it. It saves about a day.'], ['{n} minutes, then stop', 'First pass on a {thing} gets {n} minutes on a timer. After that I am only polishing the wrong idea.'], ['Turn the {thing} upside down', 'When I am stuck on a {thing} I turn it upside down and look at the weight of it.']],
  like: [['{Colour} on {colour2}', '{Colour} sitting on {colour2}, with very little of the first.'], ['A {thing} with nothing else on it', 'A {thing} with nothing else on it. Confidence.'], ['{Colour} in the evening', 'How {colour} looks at the end of the day, when it goes a step quieter.']],
  dislike: [['Any {thing} in {colour}', 'Any {thing} in {colour}. I have tried. It always looks borrowed.'], ['Too many weights', 'A {thing} with more than {few} weights on it.'], ['The busy {thing}', 'When the {thing} tries to do the job of the whole page.']],
  idea: [['A {thing} made of {stuff}', 'Make a {thing} out of {stuff}, photograph it in daylight, use the photo as the cover.'], ['Draw one {thing} a day', 'Draw one {thing} a day for {n2} days and keep only the ones I still like on the last day.'], ['A {thing} that changes with the weather', 'A {thing} that goes from {colour} to {colour2} when it rains.']],
  history: [['The {colour} {thing}', 'The {colour} {thing} from two summers ago. Nobody asked for it and it brought in the next three jobs.'], ['The week of the {thing}', 'Spent a whole week redrawing one {thing}. The client picked the first one. I still prefer mine.']],
  decision: [['{Colour} is out', '{Colour} is out for this one. {Colour2} does the same job and prints better.'], ['The {thing} goes first', 'The {thing} goes first, then the words. Agreed on the call.'], ['{Few} sizes of type', 'We use {few} sizes of type and no more.']],
  lesson: [['Test the {thing} on {stuff}', 'Test the {thing} on real {stuff} before approving it. The proof was kind, the {stuff} was cruel.'], ['{Colour} goes flat under office lights', '{Colour} goes flat under office lights. Check it by a window and in a corridor.']],
  person: [['{Who} from the {stuff} shop', '{Who} from the {stuff} shop knows everyone and will tell you which supplier is about to close.'], ['{Who} prefers calls', '{Who} prefers a call to a long message. Mornings, and never Mondays.']],
  fact: [['The {thing} is {n}cm', 'The {thing} is {n}cm wide. Measured twice.'], ['{Stuff} takes {few} days', '{Stuff} takes {few} days to arrive, longer before a holiday.']],
  reference: [['{Colour} {stuff}', 'A piece of {colour} {stuff} from the market. Keep for texture.'], ['A box of old {thing}s', 'A box of old {thing}s with better spacing than most of what I saw this year.']],
};
const WORDS = {
  thing: ['label', 'poster', 'menu', 'cover', 'button', 'ticket', 'map', 'receipt', 'sign', 'letterhead', 'calendar', 'form', 'header', 'postcard', 'stamp', 'bookmark'],
  colour: ['mustard', 'brick', 'pale mint', 'ink blue', 'oxblood', 'butter', 'slate', 'coral', 'moss', 'plum', 'chalk', 'rust', 'sky', 'tobacco'],
  stuff: ['linen', 'cork', 'wax paper', 'felt', 'tile', 'newsprint', 'glass', 'ribbon', 'clay', 'tracing paper', 'brass', 'card'],
  who: ['Ines', 'Callum', 'Priya', 'Teodor', 'Mabel', 'Sunny', 'Farida', 'Otis', 'Leocadia', 'Hugo', 'Amara', 'Wilf'], few: ['two', 'three', 'four', 'five', 'six'],
  n: ['12', '20', '25', '30', '40', '45', '60', '18'], n2: ['7', '10', '14', '30'],
};

function rng(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cap = s => s[0].toUpperCase() + s.slice(1);

function finish(list) {
  const first = Math.min(...list.map(m => +new Date(m.created))), span = Math.max(1, NOW - first);
  for (const m of list) { m.seed = hash(m.id); m.age = Math.min(1, Math.max(0, (NOW - new Date(m.created)) / span)); }
  return list.sort((a, b) => new Date(b.created) - new Date(a.created));
}
function row([type, project, ago, title, text], i) {
  const created = new Date(NOW - ago * DAY - (hash(title) % 36000) * 1000).toISOString();
  return { id: 'dev-' + hash(title + i).toString(36), title, text, type, project, tags: [], created, updated: created, by: 'you' };
}

/** n memories: the hand-written ones first, invented extras after that */
export function makeItems(n = RAW.length) {
  const r = rng(77);
  let rows = RAW;
  if (n < RAW.length) rows = [...RAW].sort((a, b) => hash(a[3]) - hash(b[3])).slice(0, n);
  else if (n > RAW.length) {
    rows = [...RAW]; const projects = [ME, ME, PT, FD, NB, LT, TP], pick = a => a[Math.floor(r() * a.length)];
    while (rows.length < n) {
      const type = pick(TYPES), [t, x] = pick(MORE[type]), w = {};
      for (const k in WORDS) w[k] = pick(WORDS[k]);
      w.colour2 = pick(WORDS.colour.filter(c => c !== w.colour));
      const fill = s => cap(s.replace(/\{(\w+)\}/g, (_, k) => { const v = w[k[0].toLowerCase() + k.slice(1)]; return /[A-Z]/.test(k[0]) ? cap(v) : v; }));
      rows.push([type, pick(projects), Math.floor(r() * 410), fill(t), fill(x)]);
    }
  }
  return finish(rows.map(row));
}

export const ITEMS = makeItems();
export const BOARDS = makeBoards(NOW);
export const SOURCES = [
  { id: 'src-1', kind: 'pinterest', url: 'https://www.pinterest.com/marlo-invented/rooms-with-good-light/', board: 'Rooms with good light', last_sync: new Date(NOW - 5 * 3600e3).toISOString(), count: 11 },
];
export const SETTINGS = {};
export const SETUP = {
  firstRun: false, platform: 'web',
  clients: [
    { id: 'claude-code', name: 'Claude Code', found: true, connected: true, note: '' },
    { id: 'claude-desktop', name: 'Claude desktop app', found: true, connected: false, note: '' },
    { id: 'codex', name: 'Codex', found: false, connected: false, note: '' },
  ],
  bypass: { on: false, previous: null },
  skills: [
    { id: 'design-rules', name: 'Design rules', installed: true }, { id: 'visuals', name: 'Visuals and motion', installed: true }, { id: 'plain-words', name: 'Plain words', installed: true },
  ],
  saving: { on: false, available: true }, login: true, shortcut: 'CommandOrControl+Shift+Y',
};
const S = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']];
export const WIDGETS = [
  { id: 'world', name: 'World', line: 'Your memory as a small living place behind a paper arch.', open: true, size: 'm', sizes: S, onTop: false, settings: {} },
  { id: 'teach', name: 'Teach', line: 'One field. Type it, it remembers it.', open: false, size: 's', sizes: S.slice(0, 2), onTop: true, settings: {} },
  { id: 'pin', name: 'Pin', line: 'One pin from your boards, a new one every day.', open: false, size: 'm', sizes: S, onTop: false, settings: {} },
  { id: 'palette', name: 'Palette', line: 'Five colours from a board. Click one to copy it.', open: false, size: 's', sizes: S.slice(0, 2), onTop: false, settings: {} },
  { id: 'memory', name: 'Memory', line: 'One thing it knows about you.', open: false, size: 's', sizes: S.slice(0, 2), onTop: false, settings: {} },
  { id: 'learned', name: 'Learned', line: 'What it picked up this week.', open: false, size: 'm', sizes: S, onTop: false, settings: {} },
  { id: 'husband', name: 'Husband', line: 'One line a day from your husband. You were warned.', open: true, size: 's', sizes: S.slice(0, 2), onTop: false, settings: {} },
];
export const TODAY = {
  memory: ITEMS[7], pin: BOARDS[0]?.pins?.[0] || null, palette: ['#C8452D', '#F1C9C4', '#2F6F8F', '#E9E2D3', '#2A2724'],
  learned: ITEMS.slice(0, 5), husband: 'I told the barista we were married. The barista did not ask.',
};
