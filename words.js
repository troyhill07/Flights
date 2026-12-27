/* words.js: everything the app says about cabins, planes and what is usual on board. Kept apart so it can be checked or translated without touching code. */
window.Words = (() => {
/* ---- the classes, back to front ---- */
const CLASS = {
  Economy: { kind: 'slim', one: 'Where most people sit.', about: 'An upright seat in a row of two to four. The space for your knees comes from how far apart the rows are, and that differs from plane to plane.', get: ['Usually 71 to 81 cm from one row to the next, and 43 to 47 cm wide', 'On long flights: a screen, a pillow, a blanket and meals on most full-service airlines', 'On low-cost airlines: the seat and one small bag, and everything else is an extra'], suits: 'Short flights, and long ones where you would rather save it for the trip.' },
  Legroom: { kind: 'slim', pitch: .87, one: 'An Economy seat with more room in front.', about: 'The seat, food and service are Economy. Only the distance to the row in front changes, by about 8 to 15 cm. Exit rows are often sold this way.', get: ['Usually 84 to 94 cm from one row to the next', 'Often near the front, so you are off sooner', 'In an exit row you must be able to open the door and move quickly'], suits: 'Tall people on a flight of more than about three hours.' },
  Premium: { kind: 'prem', one: 'A wider seat in a small cabin of its own.', about: 'Closer to a very good Economy seat than to Business: you still sleep sitting up, with a leg rest and more recline. It is found on long-haul planes.', get: ['Usually 94 to 102 cm from one row to the next, and 46 to 50 cm wide', 'A bigger screen, a leg rest or foot rest, and nicer meals', 'Often more bags and earlier boarding'], suits: 'Day flights of seven hours or more, and anyone who finds Economy tight.' },
  Business: { kind: 'flat', one: 'On long flights, a seat that turns into a flat bed.', about: 'Most newer cabins put every seat on the aisle, so nobody climbs over you. Your feet go into a space beside the seat in front.', get: ['A bed of about 1.9 to 2.0 m', 'A lounge before the flight on most airlines, and early boarding', 'Restaurant-style meals, and more bags'], suits: 'Overnight flights where you need to arrive awake.' },
  'Business, short flights': { kind: 'slim', one: 'In Europe, usually an Economy seat with the one beside it left empty.', about: 'The seats at the front are the same as the ones behind the curtain. What changes is the empty middle seat, the food, the lounge and the bags. In North America the front cabin has proper armchairs instead, and is often called First.', get: ['Europe: the same seat, with the middle one kept free', 'North America: a wide armchair, two on each side of the aisle', 'A lounge, a meal and priority at the airport on most airlines'], suits: 'Connecting from a long flight, or when a quiet lounge matters more than the seat.' },
  First: { kind: 'suite', one: 'A small private room.', about: 'Only a few airlines still have it, on their biggest planes, with four to fourteen seats. Many have a door, and some have a bed that is separate from the armchair.', get: ['A bed of 2 m or more, and walls or a door around you', 'Food when you want it, and one of the crew for every few people', 'Its own lounge or a private terminal at the airline’s home airport'], suits: 'A flight you want to remember.' }
};
const ORDER = ['First', 'Business', 'Premium', 'Economy'];

/* ---- what is usual on board. kind: low (low-cost), full (full-service), prop (small regional). haul: short, mid, long ---- */
const BOARD = (kind, haul, sec) => {
  const low = kind === 'low', top = /First|Business/.test(sec), prem = sec === 'Premium', L = haul === 'long';
  return {
    Food: low ? 'Sold on board. The trolley usually takes cards only, and you can bring your own food.' : L ? top ? 'Several courses, served when you want them on many airlines, with a lighter meal before landing.' : prem ? 'A better version of the Economy meal, often with proper plates and a drink before take-off.' : 'A hot meal soon after take-off, drinks and snacks in between, and a smaller meal before landing.' : top ? 'A meal on a tray, with drinks. On very short hops it may be a cold plate.' : haul === 'mid' ? 'Varies the most here: some airlines serve a hot meal, others sell snacks.' : 'A drink and a small snack on many airlines. Some sell food instead.',
    Screens: low ? 'None. Download films before you leave home.' : L ? top ? 'A large screen, with headphones that cut the noise.' : prem ? 'Your own screen, bigger than in Economy.' : 'Your own screen in the seat in front on most planes.' : 'Most planes with one aisle have no seat screens. Some stream films to your phone.',
    'Wi-Fi': 'More planes get it every year, but not all have it. Look for a sticker by the door, and turn on flight mode first.',
    Power: L ? top || prem ? 'A socket and USB at your seat.' : 'USB at most seats, and often a socket shared between two or three seats.' : low ? 'Do not count on it. Charge your phone before you board.' : 'USB on newer planes, nothing on many older ones.',
    Bags: low ? 'A small bag that fits under the seat is always included. A wheeled cabin bag usually depends on your ticket.' : top ? 'Usually two cabin bags, and two or more in the hold.' : prem ? 'Usually a cabin bag and a small bag, and often two in the hold on long flights.' : 'Usually a cabin bag and a small bag. A bag in the hold depends on your ticket.',
    'At the airport': top ? 'A separate check-in desk and early boarding, and a lounge on most airlines.' : prem ? 'Often a separate check-in desk and earlier boarding.' : low ? 'Check in on your phone before you leave home. Some low-cost airlines charge for doing it at the airport.' : 'Check in on your phone, or at a desk or machine at the airport.'
  };
};

/* ---- wing tips, in words ---- */
const TIP = { shark: 'The tall curved tip is called a sharklet.', blend: 'The tip curves smoothly upwards. It is called a blended winglet.', max: 'The tip splits in two, one blade up and one down.', fence: 'The small arrowheads at the end are wingtip fences.', raked: 'The tip is swept back instead of turned up, which does the same job as a winglet.', neo330: 'The tip curves up and back in one smooth line.', a350: 'The tip curves up and back in one smooth line.', big747: 'The tall tip leans outwards. It is called a winglet.', small: 'A small winglet turns up at the end.', none: 'This wing has no winglet: the tip is plain.' };
const wingtip = t => TIP[t] || TIP.none;

/* ---- a walk round the plane: seven stops ---- */
const TOUR = (p, x = {}) => {
  const g = p.geo, prop = /propell/.test(p.eng), n = +(p.eng.match(/^\d/) || [2])[0], e = g.eng[0], fan = e ? (prop ? e.prop : e.r * 2 * .82) : 0, winglet = g.tip && g.tip !== 'none';
  return [
    ['nose', 'The nose', `Two pilots sit behind these windows.${/B7[47]|A3[3458]|B78/.test(p.code) ? ' On long flights a third or fourth pilot takes turns, so they can rest.' : ''} The rounded front hides a radar that looks for storms ahead.`],
    ['engine', prop ? 'The propellers' : 'The engines', prop ? `${n === 1 ? 'One propeller' : 'Each propeller'} is about ${fan.toFixed(1)} m across, turned by a small jet engine. That burns less fuel on short hops, but the plane flies lower and slower.` : `${n === 4 ? 'Four' : n === 3 ? 'Three' : 'Two'} jet engines. Each fan is about ${fan.toFixed(1)} m across. Most of the air it pulls in skips the hot middle and simply pushes the plane along.`],
    ['wing', 'The wings', `${p.span.toFixed(0)} m from tip to tip, with most of the fuel inside them. In flight they bend upwards, and they are built to. Seats beside the wing feel bumps the least.`],
    ['tip', winglet ? 'The winglet' : 'The wing tip', `${wingtip(g.tip)} ${winglet ? 'It calms the swirl of air that drags on the wing, and saves a few per cent of the fuel.' : 'Newer planes turn it up or sweep it back to save fuel.'}`],
    ['tail', 'The tail', `The fin keeps the plane pointing straight. The small wings beside it tip the nose up or down.${prop || p.L < 24 ? '' : ' The hole at the very end is a small extra engine that makes power on the ground.'}`],
    ['cabin', 'The cabin', `${x.seats ? x.seats + ' seats, ' : ''}${p.abreast} across${Layout.isWide(p.code) ? ', with two aisles' : ', with one aisle'}. Green is good, red is bad.${x.classes && x.classes.length > 1 ? ' From the front: ' + x.classes.join(', ') + '.' : ''}`],
    ['seat', 'The window', 'And this is the view from the window. Drag it to look around.']
  ];
};

/* ---- short answers ---- */
const ASK = [
  ['Where is it smoothest?', 'Beside the wing. A plane tips around that point, like a seesaw, so the ends move more than the middle.'],
  ['Where is it quietest?', 'Ahead of the engines. On most planes that means the front third of the cabin.'],
  ['What does 3-4-3 mean?', 'How many seats are in each group across the cabin. The dashes are the aisles, so 3-4-3 is ten seats and two aisles.'],
  ['Why does my seat not lean back?', 'Seats in front of an exit row are usually fixed, so the way out stays clear. The last row often has a wall behind it.'],
  ['Why is there a wall where my window should be?', 'Pipes for the air conditioning run up the side of some planes, so a panel covers one window. The seat maps here mark it when we know about it.'],
  ['Why do blinds go up for landing?', 'So that you and the crew can see outside straight away if everyone has to leave quickly.'],
  ['Why do the lights go down at night?', 'So your eyes are already used to the dark if the power goes off during take-off or landing.'],
  ['Why did my plane change?', 'Airlines swap planes when one needs a repair or a flight sells more or fewer seats. Check your seat again the day before.']
];
return { CLASS, ORDER, BOARD, TOUR, ASK, wingtip };
})();
