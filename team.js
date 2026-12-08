/* Boundless Black 2 guide: "Team" tool.
   Compares the player's team with the opponents at a stop: type matchups from moves (not just types),
   abilities and held items on both sides, Mega Evolution, and a one-line verdict per team member.
   Rules: move legality, move data and abilities follow the main-series games (teamdata.json and
   learnsets.json come from Pokemon Showdown's data); species typings, Megas and enemy teams are BB2.
   Needs window.BB2API from index.html. */
(function () {
'use strict';
const API = () => window.BB2API;
const esc = s => API().esc(s);
const tid = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* ---------------------------------------------------------------- type chart (Gen 6+) */
const CH = {
 Normal:{Rock:.5,Ghost:0,Steel:.5},
 Fire:{Fire:.5,Water:.5,Grass:2,Ice:2,Bug:2,Rock:.5,Dragon:.5,Steel:2},
 Water:{Fire:2,Water:.5,Grass:.5,Ground:2,Rock:2,Dragon:.5},
 Electric:{Water:2,Electric:.5,Grass:.5,Ground:0,Flying:2,Dragon:.5},
 Grass:{Fire:.5,Water:2,Grass:.5,Poison:.5,Ground:2,Flying:.5,Bug:.5,Rock:2,Dragon:.5,Steel:.5},
 Ice:{Fire:.5,Water:.5,Grass:2,Ice:.5,Ground:2,Flying:2,Dragon:2,Steel:.5},
 Fighting:{Normal:2,Ice:2,Poison:.5,Flying:.5,Psychic:.5,Bug:.5,Rock:2,Ghost:0,Dark:2,Steel:2,Fairy:.5},
 Poison:{Grass:2,Poison:.5,Ground:.5,Rock:.5,Ghost:.5,Steel:0,Fairy:2},
 Ground:{Fire:2,Electric:2,Grass:.5,Poison:2,Flying:0,Bug:.5,Rock:2,Steel:2},
 Flying:{Electric:.5,Grass:2,Fighting:2,Bug:2,Rock:.5,Steel:.5},
 Psychic:{Fighting:2,Poison:2,Psychic:.5,Dark:0,Steel:.5},
 Bug:{Fire:.5,Grass:2,Fighting:.5,Poison:.5,Flying:.5,Psychic:2,Ghost:.5,Dark:2,Steel:.5,Fairy:.5},
 Rock:{Fire:2,Ice:2,Fighting:.5,Ground:.5,Flying:2,Bug:2,Steel:.5},
 Ghost:{Normal:0,Psychic:2,Ghost:2,Dark:.5},
 Dragon:{Dragon:2,Steel:.5,Fairy:0},
 Dark:{Fighting:.5,Psychic:2,Ghost:2,Dark:.5,Fairy:.5},
 Steel:{Fire:.5,Water:.5,Electric:.5,Ice:2,Rock:2,Steel:.5,Fairy:2},
 Fairy:{Fire:.5,Fighting:2,Poison:.5,Dragon:2,Dark:2,Steel:.5}
};
const TYPES = Object.keys(CH);
const e1 = (a, d) => (CH[a] && d in CH[a]) ? CH[a][d] : 1;
function typeMult(t, defTypes, o) {
 let m = 1;
 for (const d of defTypes) {
  let e = e1(t, d);
  if (e === 0 && o.scrappy && d === 'Ghost' && (t === 'Normal' || t === 'Fighting')) e = 1;
  if (o.move === 'Freeze-Dry' && d === 'Water') e = 2;
  if (o.move === 'Flying Press') e *= e1('Flying', d);
  if (o.move === 'Thousand Arrows' && d === 'Flying') e = 1;
  m *= e;
 }
 return m;
}

/* ---------------------------------------------------------------- abilities and items */
const ATE = {Pixilate:'Fairy', Aerilate:'Flying', Refrigerate:'Ice', Galvanize:'Electric'};
const BREAKER = new Set(['Mold Breaker', 'Teravolt', 'Turboblaze']);
const ABSORB = {
 'Levitate':['Ground','floats over Ground moves'], 'Earth Eater':['Ground','eats Ground moves to heal'],
 'Flash Fire':['Fire','absorbs Fire moves and powers up its own'], 'Well-Baked Body':['Fire','absorbs Fire moves (Defense up)'],
 'Water Absorb':['Water','absorbs Water moves to heal'], 'Storm Drain':['Water','absorbs Water moves (Sp. Atk up)'],
 'Dry Skin':['Water','absorbs Water moves to heal'], 'Volt Absorb':['Electric','absorbs Electric moves to heal'],
 'Lightning Rod':['Electric','absorbs Electric moves (Sp. Atk up)'], 'Motor Drive':['Electric','absorbs Electric moves (Speed up)'],
 'Sap Sipper':['Grass','absorbs Grass moves (Attack up)']
};
const FLAGIMM = {'Bulletproof':['b','blocks ball and bomb moves'], 'Soundproof':['s','blocks sound moves'],
 'Wind Rider':['w','absorbs wind moves (Attack up)'], 'Overcoat':['o','blocks powder moves']};
const REDUCE = {
 'Thick Fat': t => (t === 'Fire' || t === 'Ice') ? [.5, 'halves Fire and Ice damage'] : null,
 'Heatproof': t => t === 'Fire' ? [.5, 'halves Fire damage'] : null,
 'Water Bubble': t => t === 'Fire' ? [.5, 'halves Fire damage'] : null,
 'Purifying Salt': t => t === 'Ghost' ? [.5, 'halves Ghost damage'] : null,
 'Dry Skin': t => t === 'Fire' ? [1.25, 'takes extra Fire damage'] : null,
 'Fluffy': (t, mv) => t === 'Fire' ? [2, 'takes double Fire damage'] : (mv.f.includes('c') ? [.5, 'halves damage from contact moves'] : null),
 'Filter': (t, mv, m) => m >= 2 ? [.75, 'softens super-effective hits'] : null,
 'Solid Rock': (t, mv, m) => m >= 2 ? [.75, 'softens super-effective hits'] : null,
 'Prism Armor': (t, mv, m) => m >= 2 ? [.75, 'softens super-effective hits'] : null
};
const ONHIT = {
 'Justified': t => t === 'Dark' && 'Attack goes up when hit by Dark moves',
 'Steam Engine': t => (t === 'Fire' || t === 'Water') && 'Speed shoots up when hit by Fire or Water',
 'Water Compaction': t => t === 'Water' && 'Defense sharply rises when hit by Water',
 'Thermal Exchange': t => t === 'Fire' && 'Attack rises when hit by Fire',
 'Rattled': t => (t === 'Bug' || t === 'Ghost' || t === 'Dark') && 'Speed rises when hit by Bug, Ghost or Dark',
 'Stamina': () => 'Defense rises every time it is hit',
 'Weak Armor': (t, mv) => mv.c === 'P' && 'gets faster (but frailer) when hit physically',
 'Wind Power': (t, mv) => mv.f.includes('w') && 'charges its Electric moves when hit by wind',
 'Toxic Debris': (t, mv) => mv.c === 'P' && 'scatters Toxic Spikes when hit physically',
 'Cursed Body': () => 'may disable the move that hits it'
};
const CONTACT = {
 'Rough Skin':'damages you when you make contact', 'Iron Barbs':'damages you when you make contact',
 'Static':'may paralyze you on contact', 'Flame Body':'may burn you on contact', 'Poison Point':'may poison you on contact',
 'Effect Spore':'may poison, paralyze or sleep you on contact', 'Gooey':'lowers your Speed on contact',
 'Tangling Hair':'lowers your Speed on contact', 'Pickpocket':'steals your held item on contact',
 'Perish Body':'starts a Perish count on contact', 'Mummy':'replaces your ability on contact',
 'Lingering Aroma':'replaces your ability on contact', 'Wandering Spirit':'swaps abilities on contact'
};
const FIXED_ABIL = new Set(['Disguise','Multitype','Zen Mode','Stance Change','Schooling','Battle Bond','Power Construct',
 'Shields Down','RKS System','Comatose','Ice Face','Gulp Missile','As One (Glastrier)','As One (Spectrier)','Zero to Hero','Commander','Tera Shift']);
const BERRY = {'Occa Berry':'Fire','Passho Berry':'Water','Wacan Berry':'Electric','Rindo Berry':'Grass','Yache Berry':'Ice',
 'Chople Berry':'Fighting','Kebia Berry':'Poison','Shuca Berry':'Ground','Coba Berry':'Flying','Payapa Berry':'Psychic',
 'Tanga Berry':'Bug','Charti Berry':'Rock','Kasib Berry':'Ghost','Haban Berry':'Dragon','Colbur Berry':'Dark',
 'Babiri Berry':'Steel','Roseli Berry':'Fairy','Chilan Berry':'Normal'};
const FIELD = {
 'Drought':'sun', 'Orichalcum Pulse':'sun', 'Desolate Land':'harsh sun', 'Drizzle':'rain', 'Primordial Sea':'heavy rain',
 'Sand Stream':'sand', 'Sand Spit':'sand', 'Snow Warning':'snow', 'Delta Stream':'strong winds',
 'Electric Surge':'Electric Terrain', 'Hadron Engine':'Electric Terrain', 'Grassy Surge':'Grassy Terrain',
 'Misty Surge':'Misty Terrain', 'Psychic Surge':'Psychic Terrain', 'Seed Sower':'Grassy Terrain'
};
const PHAZE = new Set(['Haze','Clear Smog','Roar','Whirlwind','Dragon Tail','Circle Throw','Topsy-Turvy','Spectral Thief']);
const STATUS = { // enemy status moves that matter, and who is immune
 burn: {moves:['Will-O-Wisp'], immuneT:['Fire'], immuneA:['Water Veil','Water Bubble','Thermal Exchange','Flash Fire','Well-Baked Body','Comatose','Purifying Salt'], text:'can burn you (halves physical damage)'},
 para: {moves:['Thunder Wave','Glare','Stun Spore','Nuzzle','Zap Cannon'], immuneT:['Electric'], immuneA:['Limber','Comatose','Purifying Salt'], text:'can paralyze you'},
 poison: {moves:['Toxic','Poison Powder','Poison Gas','Toxic Thread','Toxic Spikes'], immuneT:['Poison','Steel'], immuneA:['Immunity','Pastel Veil','Comatose','Purifying Salt'], text:'can poison you'},
 sleep: {moves:['Spore','Sleep Powder','Hypnosis','Yawn','Sing','Grass Whistle','Lovely Kiss','Dark Void'], immuneT:[], immuneA:['Insomnia','Vital Spirit','Sweet Veil','Comatose','Purifying Salt'], text:'can put you to sleep'}
};
const POISON_MOVES = new Set(['Toxic','Poison Powder','Poison Gas','Toxic Thread']);

const ABIL_DESC = {
 'Disguise':'The first hit that would damage it is absorbed by its disguise (costs 1/8 HP). Mold Breaker attackers ignore it.',
 'Emergency Exit':'Switches out automatically when its HP falls below half.',
 'Tough Claws':'Contact moves hit 30% harder.',
 'Overgrow':'Grass moves are 50% stronger when HP is at 1/3 or less.',
 'Scrappy':'Normal and Fighting moves can hit Ghost types; immune to Intimidate.',
 'Corrosion':'Can poison Poison- and Steel-type Pokémon (Toxic works on them).',
 'Toxic Debris':'Scatters Toxic Spikes on the foe’s side when hit by a physical move.',
 'Adaptability':'Same-type moves deal double instead of 1.5×.',
 'Blaze':'Fire moves are 50% stronger when HP is at 1/3 or less.',
 'Magician':'Steals the target’s item when it hits.',
 'Levitate':'Immune to Ground-type moves (Mold Breaker ignores this).',
 'Thermal Exchange':'Attack rises when hit by a Fire move; can’t be burned.',
 'Ice Body':'Heals 1/16 HP each turn in snow.',
 'Long Reach':'Moves don’t make contact (no Rough Skin, Rocky Helmet etc.).',
 'Intimidate':'Lowers the foes’ Attack when it enters battle.',
 'Sturdy':'Survives any hit from full HP with 1 HP left.',
 'Multiscale':'Takes half damage while at full HP.',
 'Shadow Shield':'Takes half damage while at full HP.',
 'Pressure':'Your moves use 2 PP instead of 1.',
 'Mold Breaker':'Its moves ignore abilities like Levitate and Disguise.',
 'Unaware':'Ignores the target’s stat boosts.',
 'Prankster':'Status moves go first (they fail on Dark types).',
 'Magic Bounce':'Reflects status moves like Toxic back at the user.',
 'Poison Heal':'Heals when poisoned instead of taking damage.',
 'Guts':'Attack rises 50% when it has a status condition.',
 'Huge Power':'Doubles its Attack.', 'Pure Power':'Doubles its Attack.',
 'Speed Boost':'Speed rises every turn.', 'Moxie':'Attack rises when it knocks out a Pokémon.',
 'Beast Boost':'Its best stat rises when it knocks out a Pokémon.',
 'Regenerator':'Heals 1/3 HP when it switches out.', 'Natural Cure':'Status is cured when it switches out.',
 'Technician':'Moves with 60 power or less are 50% stronger.', 'Sheer Force':'Moves with added effects hit 30% harder.',
 'Swift Swim':'Doubles Speed in rain.', 'Chlorophyll':'Doubles Speed in sun.', 'Sand Rush':'Doubles Speed in sand.', 'Slush Rush':'Doubles Speed in snow.',
 'Protean':'Changes to the type of the move it is about to use.', 'Libero':'Changes to the type of the move it is about to use.',
 'Contrary':'Stat changes are reversed.', 'Defiant':'Attack sharply rises when its stats are lowered.', 'Competitive':'Sp. Atk sharply rises when its stats are lowered.',
 'Berserk':'Sp. Atk rises when it falls below half HP.', 'Iron Fist':'Punching moves hit 20% harder.', 'Strong Jaw':'Biting moves hit 50% harder.',
 'Sharpness':'Slicing moves hit 50% harder.', 'Skill Link':'Multi-hit moves always hit the maximum number of times.',
 'Serene Grace':'Doubles the chance of added effects.', 'Synchronize':'Passes burn, poison or paralysis back to the attacker.',
 'Inner Focus':'Can’t flinch; immune to Intimidate.', 'Own Tempo':'Can’t be confused; immune to Intimidate.',
 'Clear Body':'Other Pokémon can’t lower its stats.', 'Infiltrator':'Ignores Substitute and screens.',
 'Justified':'Attack rises when hit by a Dark move.', 'Weak Armor':'Physical hits lower Defense and raise Speed.',
 'Rough Skin':'Damages attackers that make contact.', 'Iron Barbs':'Damages attackers that make contact.',
 'Static':'May paralyze attackers that make contact.', 'Flame Body':'May burn attackers that make contact.',
 'Cursed Body':'May disable a move that hits it.', 'Wonder Guard':'Only super-effective moves can hit it.'
};
Object.keys(ABSORB).forEach(a => { if (!ABIL_DESC[a]) ABIL_DESC[a] = 'Immune to ' + ABSORB[a][0] + ' moves: ' + ABSORB[a][1] + '.'; });
Object.keys(REDUCE).forEach(a => { if (!ABIL_DESC[a]) ABIL_DESC[a] = ({ 'Thick Fat':'Halves Fire and Ice damage.', 'Heatproof':'Halves Fire damage.', 'Water Bubble':'Halves Fire damage; doubles its Water moves.', 'Purifying Salt':'Can’t get status conditions; halves Ghost damage.', 'Fluffy':'Halves contact damage but takes double from Fire.', 'Filter':'Super-effective hits deal 25% less.', 'Solid Rock':'Super-effective hits deal 25% less.', 'Prism Armor':'Super-effective hits deal 25% less.', 'Dry Skin':'Absorbs Water; takes extra Fire damage.' })[a]; });
Object.keys(FIELD).forEach(a => { if (!ABIL_DESC[a]) ABIL_DESC[a] = 'Sets ' + FIELD[a] + ' when it enters battle.'; });

const ITEM_DESC = {
 'Red Card':'When the holder is hit, the attacker is forced to switch out (one use).',
 'Focus Sash':'Survives one hit from full HP with 1 HP left. Multi-hit moves get past it.',
 'Leftovers':'Heals 1/16 HP each turn.', 'Life Orb':'Moves hit 30% harder; loses 1/10 HP per attack.',
 'Choice Band':'Attack ×1.5, locked into one move.', 'Choice Specs':'Sp. Atk ×1.5, locked into one move.', 'Choice Scarf':'Speed ×1.5, locked into one move.',
 'Assault Vest':'Sp. Def ×1.5, can’t use status moves.', 'Rocky Helmet':'Damages attackers that make contact.',
 'Weakness Policy':'A super-effective hit sharply raises its Attack and Sp. Atk.', 'Sitrus Berry':'Heals 1/4 HP below half HP.',
 'Lum Berry':'Cures one status condition.', 'Expert Belt':'Super-effective moves hit 20% harder.', 'Heavy-Duty Boots':'Ignores entry hazards.',
 'Air Balloon':'Floats over Ground moves until it is hit.', 'Eviolite':'Def and Sp. Def ×1.5 if it can still evolve.',
 'Black Sludge':'Heals Poison types each turn.', 'Light Clay':'Screens last 8 turns.', 'Booster Energy':'Boosts its best stat (Paradox Pokémon).'
};
Object.keys(BERRY).forEach(b => { ITEM_DESC[b] = 'Halves the first super-effective ' + BERRY[b] + ' hit' + (BERRY[b] === 'Normal' ? ' (any Normal hit)' : '') + '.'; });

/* ---------------------------------------------------------------- example team (the guide author's own run, 2026-12-07).
   New visitors start with an empty team; the editor can load this one as an example. */
const EXAMPLE_TEAM = [
 {s:'Mimikyu', ab:'Disguise', it:'Red Card', mv:['Play Rough','Destiny Bond','Phantom Force','Thunderbolt']},
 {s:'Golisopod', ab:'Emergency Exit', it:'Golisopite', mv:['Liquidation','Leech Life','Iron Head','Swords Dance']},
 {s:'Hisuian Decidueye', ab:'Overgrow', it:'Focus Sash', mv:['Leaf Blade','Dual Wingbeat','Brick Break','Roost']},
 {s:'Glimmora', ab:'Corrosion', it:'Glimmoranite', mv:['Sludge Wave','Power Gem','Earth Power','Toxic']},
 {s:'Delphox', ab:'Blaze', it:'Delphoxite', mv:['Heat Wave','Psychic','Foul Play','Safeguard']},
 {s:'Baxcalibur', ab:'Thermal Exchange', it:'Baxcalibrite', mv:['Outrage','Icicle Crash','Earthquake','Dragon Dance']}
];
const loadTeam = () => { try { const t = JSON.parse(API().load('team', '')); if (Array.isArray(t)) return t; } catch (e) {} return []; };
let TEAM = null, MEGA_SLOT = -1;

/* ---------------------------------------------------------------- data */
let TD = null, MV = null, SP = null, SPL = null, LS = null, tdPromise = null, lsPromise = null;
function loadTD() {
 if (!tdPromise) tdPromise = fetch('teamdata.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
  TD = d; MV = new Map(); SP = new Map(); SPL = new Map();
  d.moves.forEach((m, i) => MV.set(tid(m[0]), {i, n:m[0], t:m[1], c:m[2], p:m[3], f:m[4]}));
  Object.entries(d.alias || {}).forEach(([a, b]) => { if (MV.has(b)) MV.set(a, MV.get(b)); });
  d.species.forEach((r, i) => { const o = {i, n:r[0], types:r[1].split('/'), g:r[2], ab:r[3] ? r[3].split('|') : [], sd:r[4], base:r[5], sdn:r[6] || ''}; SP.set(r[0], o); SPL.set(r[0].toLowerCase(), o); });
  TEAM = loadTeam();
  MEGA_SLOT = +API().load('mega', '-1');
 });
 return tdPromise;
}
function loadLS() {
 if (!lsPromise) lsPromise = fetch('learnsets.json').then(r => r.json()).then(d => { LS = d; });
 return lsPromise;
}
const move = n => MV.get(tid(n)) || null;
const species = n => SPL.get(String(n || '').trim().toLowerCase()) || null;
function megaFor(name, item) {
 const r = TD.megas[item]; if (r == null) return null;
 const row = TD.species[r], sp = species(name);
 return sp && row[5] === sp.base ? SP.get(row[0]) : null;
}
const abilClean = a => String(a || '').replace(/\*$/, '').replace(/\s*\(hidden\)$/, '').trim();
const isDamaging = m => m && (m.c === 'P' || m.c === 'S');

/* ---------------------------------------------------------------- one hit: move from atk into def */
// atk/def: {name, types[], ab, item}; returns {t, m (multiplier after abilities), block, mods[], onhit, contact[]}
function hit(mv, atk, def) {
 let t = mv.t;
 if (ATE[atk.ab] && t === 'Normal') t = ATE[atk.ab];
 if (atk.ab === 'Normalize') t = 'Normal';
 if (atk.ab === 'Liquid Voice' && mv.f.includes('s')) t = 'Water';
 let m = typeMult(t, def.types, {scrappy: atk.ab === 'Scrappy' || atk.ab === "Mind's Eye", move: mv.n});
 const r = {t, m, block:null, mods:[], onhit:null, contact:[]};
 const ignore = BREAKER.has(atk.ab);
 const ab = ignore ? '' : def.ab;
 if (ab && m > 0) {
  const a = ABSORB[ab];
  if (a && a[0] === t && mv.n !== 'Thousand Arrows') { r.block = {by:ab, text:a[1]}; r.m = 0; return r; }
  const f = FLAGIMM[ab];
  if (f && mv.f.includes(f[0])) { r.block = {by:ab, text:f[1]}; r.m = 0; return r; }
  if (ab === 'Wonder Guard' && m < 2) { r.block = {by:ab, text:'only super-effective moves hit it'}; r.m = 0; return r; }
  const red = REDUCE[ab] && REDUCE[ab](t, mv, m);
  if (red) { r.m = m * red[0]; r.mods.push({by:ab, text:red[1]}); }
  const oh = ONHIT[ab] && ONHIT[ab](t, mv);
  if (oh) r.onhit = {by:ab, text:oh};
 }
 const contact = mv.f.includes('c') && atk.ab !== 'Long Reach' && atk.item !== 'Protective Pads' && m > 0;
 if (contact && ab && CONTACT[ab]) {
  const immune = (ab === 'Flame Body' && (atk.types.includes('Fire') || ['Thermal Exchange','Water Veil','Water Bubble','Flash Fire'].includes(atk.ab)))
   || (ab === 'Static' && (atk.types.includes('Electric') || atk.ab === 'Limber'))
   || (ab === 'Poison Point' && (atk.types.includes('Poison') || atk.types.includes('Steel') || atk.ab === 'Immunity'))
   || (ab === 'Effect Spore' && (atk.types.includes('Grass') || atk.ab === 'Overcoat'))
   || (ab === 'Pickpocket' && (atk.ab === 'Sticky Hold' || (TD && TD.megas[atk.item] != null)))
   || (['Mummy','Lingering Aroma','Wandering Spirit'].includes(ab) && FIXED_ABIL.has(atk.ab));
  if (!immune) r.contact.push({by:ab, text:CONTACT[ab]});
 }
 if (contact && def.item === 'Rocky Helmet') r.contact.push({by:'Rocky Helmet', text:'damages you when you make contact'});
 return r;
}

/* ---------------------------------------------------------------- build combatants */
function mine(slot, i) {
 const sp = species(slot.s); if (!sp) return null;
 const mg = (i === MEGA_SLOT) ? megaFor(slot.s, slot.it) : null;
 const moves = (slot.mv || []).map(n => move(n)).filter(Boolean);
 return {slot:i, name: mg ? mg.n : sp.n, baseName: sp.n, types: (mg || sp).types, ab: mg ? abilClean(mg.ab[0]) : abilClean(slot.ab),
  baseAb: abilClean(slot.ab), item: slot.it || '', moves, mega: !!mg, megaAvail: !!megaFor(slot.s, slot.it), megaName: (megaFor(slot.s, slot.it) || {}).n,
  rawMoves: slot.mv || []};
}
function enemyFromSlot(m, trainer) {
 const abs = String(m[4] || '').split(' / ').map(abilClean).filter(a => a && a !== 'not listed');
 let o = {name:m[0], baseName:m[0], types:String(m[1] || '').split('/').filter(Boolean), abs, ab:abs[0] || '', item:m[3] || '', lv:m[2], trainer,
  moves:String(m[6] || '').split(' · ').map(s => move(s.trim())).filter(Boolean), mega:false, stab:false};
 const mg = TD && megaFor(m[0], m[3]);
 if (mg) { o = {...o, name:mg.n, types:mg.types, abs:mg.ab.map(abilClean), ab:abilClean(mg.ab[0]), mega:true}; }
 return o;
}
function enemyFromLegend(L) {
 const abs = String(L.ab || '').split(' / ').map(abilClean).filter(Boolean);
 const types = String(L.t || '').split('/').filter(Boolean);
 return {name:L.n, baseName:L.n, types, abs, ab:abs[0] || '', item:'', lv:L.lv, trainer:'wild',
  moves: types.map(t => ({n:t + '-type moves', t, c:'?', p:80, f:''})), mega:false, stab:true};
}

/* ---------------------------------------------------------------- matchups */
function bestHit(me, foe) {      // my best damaging move into foe
 let best = null;
 const tryAb = foe.ab;
 for (const mv of me.moves) {
  if (!isDamaging(mv)) continue;
  const h = hit(mv, me, {...foe, ab:tryAb});
  const score = h.m * (me.types.includes(h.t) ? (me.ab === 'Adaptability' ? 2 : 1.5) : 1) * (mv.p || 60) * (mv.f.includes('m') ? 2 : 1);
  if (!best || score > best.score) best = {mv, h, score};
 }
 return best;
}
// cautions merge by key: the same warning for several of your moves becomes one line listing them
function care(R, key, text, mvName) {
 let c = R.care.get(key);
 if (!c) { c = {text, moves:new Set()}; R.care.set(key, c); }
 if (mvName) c.moves.add(mvName);
}
function analyse(team, foes) {
 const rows = team.map(me => ({me, good:[], threats:[], walls:[], dodges:[], care:new Map(), status:[], toxic:[], foul:[], safeguard:[], unaware:[], phaze:[]}));
 for (const R of rows) {
  const me = R.me, physical = me.moves.filter(m => m.c === 'P').length > me.moves.filter(m => m.c === 'S').length;
  for (const foe of foes) {
   // offence
   const b = bestHit(me, foe);
   if (b && b.h.m >= 2) R.good.push({foe, mv:b.mv, m:b.h.m});
   const contactBy = new Map();   // text -> {bys:Set, moves:Set}
   for (const mv of me.moves) {
    if (!isDamaging(mv)) continue;
    const h = hit(mv, me, foe);
    for (const c of h.contact) {
     const key = /damages you/.test(c.text) ? 'dmg' : c.text;
     const g = contactBy.get(key) || {text:c.text, bys:new Set(), moves:new Set()};
     g.bys.add(c.by); g.moves.add(mv.n); contactBy.set(key, g);
    }
    if (h.block) care(R, `blk|${foe.name}|${h.block.by}`, `${foe.name}'s ${h.block.by} ${h.block.text}: your`, mv.n);
    if (h.m >= 2 && foe.item === 'Weakness Policy') care(R, `wp|${foe.name}`, `${foe.name}'s Weakness Policy sharply raises its attacks if you hit it super-effectively with`, mv.n);
    if (h.m >= 2 && BERRY[foe.item] === h.t) care(R, `berry|${foe.name}`, `${foe.name}'s ${foe.item} halves your first`, mv.n);
    if (h.t === 'Ground' && foe.item === 'Air Balloon' && h.m > 0) care(R, `bal|${foe.name}`, `${foe.name}'s Air Balloon: Ground moves miss until another hit pops it:`, mv.n);
    if (h.onhit) care(R, `oh|${foe.name}|${h.onhit.by}`, `${foe.name}'s ${h.onhit.by}: ${h.onhit.text}:`, mv.n);
    if (h.mods.length && b && b.mv === mv) h.mods.forEach(x => care(R, `mod|${foe.name}|${x.by}`, `${foe.name}'s ${x.by} ${x.text}:`, mv.n));
   }
   for (const [key, g] of contactBy) {
    const bys = [...g.bys], text = bys.length > 1 ? g.text.replace(/^damages/, 'damage') : g.text;
    for (const mvn of g.moves) care(R, `con|${foe.name}|${key}`, `${foe.name}'s ${bys.join(' and ')} ${text}:`, mvn);
   }
   for (const a of foe.abs.slice(1)) {          // other abilities it might have
    const alt = {...foe, ab:a};
    for (const mv of me.moves) { if (!isDamaging(mv)) continue; const h = hit(mv, me, alt); if (h.block) care(R, `alt|${foe.name}|${a}`, `If ${foe.name} has ${a}, it ${h.block.text}:`, mv.n); }
   }
   if (foe.ab === 'Sturdy' || foe.item === 'Focus Sash') {
    const multi = me.moves.find(m => isDamaging(m) && m.f.includes('m'));
    care(R, `sash|${foe.name}`, `${foe.name}'s ${foe.ab === 'Sturdy' ? 'Sturdy' : 'Focus Sash'} survives one big hit from full HP${multi ? ` (your ${multi.n} gets past it)` : ''}`);
   }
   if ((foe.ab === 'Multiscale' || foe.ab === 'Shadow Shield') && !BREAKER.has(me.ab)) care(R, `ms|${foe.name}`, `${foe.name}'s ${foe.ab} halves your first hit while it is at full HP`);
   if (foe.ab === 'Unaware' && me.moves.some(m => /Swords Dance|Dragon Dance|Nasty Plot|Calm Mind|Bulk Up|Quiver Dance|Shell Smash|Coil|Shift Gear|Agility|Iron Defense|Curse/.test(m.n))) R.unaware.push(foe);
   if (foe.moves.some(m => PHAZE.has(m.n)) && me.moves.some(m => /Swords Dance|Dragon Dance|Nasty Plot|Calm Mind|Bulk Up|Quiver Dance|Shell Smash/.test(m.n))) R.phaze.push({foe, mv:foe.moves.find(m => PHAZE.has(m.n))});
   // my status moves
   for (const mv of me.moves) {
    if (POISON_MOVES.has(mv.n)) {
     const typeImm = foe.types.includes('Poison') || foe.types.includes('Steel');
     if (typeImm && me.ab === 'Corrosion') R.toxic.push({foe, ok:true, text:`${foe.name} (Corrosion gets past its ${foe.types.includes('Steel') ? 'Steel' : 'Poison'} typing)`});
     else if (typeImm) R.toxic.push({foe, ok:false, text:`${foe.name} is immune (${foe.types.includes('Steel') ? 'Steel' : 'Poison'} type)`});
     else if (['Immunity','Pastel Veil','Purifying Salt','Comatose','Good as Gold'].includes(foe.ab)) R.toxic.push({foe, ok:false, text:`${foe.name}'s ${foe.ab} blocks it`});
     else if (foe.ab === 'Magic Bounce') R.toxic.push({foe, ok:false, text:`${foe.name}'s Magic Bounce reflects it`});
     else if (foe.ab === 'Poison Heal') R.toxic.push({foe, ok:false, text:`${foe.name}'s Poison Heal makes it heal`});
     else if (['Guts','Marvel Scale','Toxic Boost','Quick Feet'].includes(foe.ab)) R.toxic.push({foe, ok:false, text:`${foe.name}'s ${foe.ab} gets stronger when poisoned`});
     else if (foe.ab === 'Magic Guard') R.toxic.push({foe, ok:false, text:`${foe.name}'s Magic Guard takes no poison damage`});
    }
    if (mv.n === 'Foul Play' && foe.moves.filter(x => x.c === 'P').length >= 2) R.foul.push(foe);
    if (mv.n === 'Safeguard') {
     const st = foe.moves.filter(x => Object.values(STATUS).some(s => s.moves.includes(x.n)));
     if (st.length) R.safeguard.push({foe, moves:st});
    }
   }
   // defence
   let top = null, anyDamaging = false, allResisted = true;
   for (const mv of foe.moves) {
    if (!(isDamaging(mv) || mv.c === '?')) continue;
    anyDamaging = true;
    const h = hit(mv, foe, me);
    if (h.block) R.dodges.push({foe, mv, why:h.block});
    if (h.m >= 2 && (!top || h.m > top.m || (h.m === top.m && (mv.p || 0) > (top.mv.p || 0)))) top = {foe, mv, m:h.m};
    if (h.m >= 1) allResisted = false;
    if (h.onhit && me.ab === h.onhit.by) R.dodges.push({foe, mv, why:{by:me.ab, text:h.onhit.text}, boost:true});
   }
   if (top) R.threats.push(top);
   if (anyDamaging && allResisted) R.walls.push(foe);
   if (BREAKER.has(foe.ab) && ['Disguise','Levitate','Multiscale','Sturdy','Ice Face','Flash Fire','Water Absorb','Volt Absorb','Sap Sipper','Thick Fat'].includes(me.ab))
    care(R, `brk|${foe.name}`, `${foe.name}'s ${foe.ab} ignores your ${me.ab}`);
   if (foe.ab === 'Intimidate' && physical && !['Clear Body','Hyper Cutter','Inner Focus','Own Tempo','Oblivious','Scrappy','White Smoke','Full Metal Body','Guard Dog','Mirror Armor'].includes(me.ab))
    care(R, `int|${foe.name}`, `${foe.name}'s Intimidate lowers your Attack when it comes in`);
   for (const [k, s] of Object.entries(STATUS)) {
    const mvx = foe.moves.find(x => s.moves.includes(x.n));
    if (!mvx) continue;
    if (k === 'para' && mvx.n === 'Thunder Wave' && me.types.includes('Ground')) continue;
    if (k === 'poison' && foe.ab === 'Corrosion' ? false : (s.immuneT.some(t => me.types.includes(t)))) continue;
    if (s.immuneA.includes(me.ab)) { if (k === 'burn' && me.ab === 'Thermal Exchange') R.dodges.push({foe, mv:mvx, why:{by:me.ab, text:'can’t be burned'}}); continue; }
    if (k === 'burn' && !physical) continue;
    R.status.push({foe, mv:mvx, text:s.text});
   }
  }
 }
 const N = new Set(foes.map(f => f.name)).size;
 for (const R of rows) {
  const g = new Set(R.good.map(x => x.foe.name)).size, th = new Set(R.threats.map(x => x.foe.name)).size, wl = new Set(R.walls.map(x => x.name)).size;
  R.score = g + wl * .5 - th * 1.25;
  R.label = !N ? '' : (R.score >= Math.max(2, N * .4) && th <= g / 2) ? 'Strong pick' : R.score > 0 ? 'Good option'
   : (g >= N * .5 && th >= N * .5) ? 'Trades hits' : (th > g && th >= Math.max(2, N * .3)) ? 'Risky' : 'Situational';
  R.counts = {g, th, wl, N};
 }
 return rows;
}

/* ---------------------------------------------------------------- static team facts */
function defChart(me) {
 const out = [];
 for (const t of TYPES) {
  const h = hit({n:'', t, c:'P', p:80, f:''}, {name:'', types:[], ab:'', item:''}, me);
  if (h.m !== 1) out.push({t, m:h.m, by:h.block ? h.block.by : (h.mods[0] || {}).by});
 }
 return out;
}
function coverage(me) {
 const set = new Set();
 for (const mv of me.moves) { if (!isDamaging(mv)) continue; for (const t of TYPES) { if (hit(mv, me, {name:'', types:[t], ab:'', item:''}).m >= 2) set.add(t); } }
 return TYPES.filter(t => set.has(t));
}

/* ---------------------------------------------------------------- rendering */
const TYPECOL = () => API().TYPE;
const tpill = (t, extra) => `<i class="tpl" style="--c:${TYPECOL()[t] || '#777'}">${esc(t)}${extra ? `<small>${extra}</small>` : ''}</i>`;
const fmtM = m => m === 0 ? 'immune' : m === 4 ? '×4' : m === 2 ? '×2' : m === .5 ? '×½' : m === .25 ? '×¼' : '×' + (+m.toFixed(2));
const CAT = {P:'Phys', S:'Spec', X:'Status', '?':''};
function names(list, key, max) {
 const seen = new Map();
 for (const x of list) { const k = key(x); if (!seen.has(k.name)) seen.set(k.name, k.html); }
 const all = [...seen.values()];
 if (all.length <= max) return all.join(', ');
 return all.slice(0, max).join(', ') + ` <details class="more"><summary>+${all.length - max} more</summary>${all.slice(max).join(', ')}</details>`;
}
function uniq(arr) { return [...new Set(arr)]; }

function card(R, inBattle, k) {
 const me = R.me, slot = TEAM[me.slot];
 const dc = defChart(me), weak = dc.filter(x => x.m > 1).sort((a, b) => b.m - a.m), res = dc.filter(x => x.m < 1).sort((a, b) => a.m - b.m);
 const cov = coverage(me);
 const megaBtn = me.megaAvail ? `<button class="pbtn mega" data-mega="${me.slot}" aria-pressed="${me.mega}">${me.mega ? 'Mega on' : 'Mega'}</button>` : '';
 const mv = slot.mv.map(n => { const m = move(n); return m ? `<span class="mvp">${tpill(m.t)}${esc(m.n)}<small>${CAT[m.c]}${m.p ? ' ' + m.p : ''}</small></span>` : `<span class="mvp bad">${esc(n)}<small>unknown move</small></span>`; }).join('');
 const abilNote = ABIL_DESC[me.ab] ? ` — ${esc(ABIL_DESC[me.ab])}` : '';
 const itemNote = TD.megas[me.item] != null && me.megaAvail ? ` — Mega Evolves into ${esc(me.megaName)} (${esc(SP.get(me.megaName).types.join('/'))}, ${esc(abilClean(SP.get(me.megaName).ab[0]))})` : (ITEM_DESC[me.item] ? ` — ${esc(ITEM_DESC[me.item])}` : '');
 let here = '';
 if (inBattle) {
  const c = R.counts, lines = [];
  lines.push(`<div class="verdict v-${R.label.split(' ')[0].toLowerCase()}"><b>${esc(R.label)}</b> · super-effective on ${c.g} of ${c.N}${c.wl ? ` · walls ${c.wl}` : ''} · weak to ${c.th}</div>`);
  if (R.good.length) lines.push(`<div class="ln"><span class="k ok">Hits hard</span> ${names(R.good.sort((a, b) => b.m - a.m), x => ({name:x.foe.name, html:`${esc(x.foe.name)} <small>${esc(x.mv.n)} ${fmtM(x.m)}</small>`}), 6)}</div>`);
  if (R.threats.length) lines.push(`<div class="ln"><span class="k bad">Weak to</span> ${names(R.threats.sort((a, b) => b.m - a.m), x => ({name:x.foe.name, html:`${esc(x.foe.name)} <small>${esc(x.mv.n)} ${fmtM(x.m)}</small>`}), 6)}</div>`);
  if (R.walls.length) lines.push(`<div class="ln"><span class="k ok">Walls</span> ${names(R.walls, f => ({name:f.name, html:esc(f.name)}), 6)} <small class="dim">(resists all their attacks)</small></div>`);
  const edge = uniq(R.dodges.map(d => d.boost ? `Your ${d.why.by}: ${d.why.text} (${d.foe.name}'s ${d.mv.n})` : `Your ${d.why.by} ${d.why.text === 'can’t be burned' ? 'stops' : 'blocks'} ${d.foe.name}'s ${d.mv.n}`));
  const tox = R.toxic.filter(x => x.ok).map(x => x.text), toxNo = R.toxic.filter(x => !x.ok).map(x => x.text);
  if (tox.length) edge.push(`Toxic works on ${tox.slice(0, 4).join(', ')}${tox.length > 4 ? ` +${tox.length - 4}` : ''}`);
  if (R.foul.length) edge.push(`Foul Play uses the target's Attack: best vs ${uniq(R.foul.map(f => f.name)).slice(0, 4).join(', ')}`);
  if (R.safeguard.length) edge.push(`Safeguard shields the team from ${uniq(R.safeguard.flatMap(s => s.moves.map(m => `${s.foe.name}'s ${m.n}`))).slice(0, 4).join(', ')}`);
  if (edge.length) lines.push(`<div class="ln"><span class="k ok">Your edge</span> ${uniq(edge).slice(0, 6).map(esc).join(' · ')}</div>`);
  const careLines = uniq([...R.care.values()].map(c => c.moves.size ? `${c.text} ${[...c.moves].join(', ')}` : c.text)
   .concat(R.status.map(s => `${s.foe.name}'s ${s.mv.n} ${s.text}`))
   .concat(toxNo.map(t => `Toxic: ${t}`))
   .concat(R.unaware.map(f => `${f.name}'s Unaware ignores your stat boosts`))
   .concat(R.phaze.map(p => `${p.foe.name}'s ${p.mv.n} can undo your boosts`)));
  if (careLines.length) lines.push(`<div class="care"><span class="k warn">Careful</span><ul>${careLines.slice(0, 6).map(t => `<li>${esc(t)}</li>`).join('')}</ul>${careLines.length > 6 ? `<details class="more"><summary>+${careLines.length - 6} more</summary><ul>${careLines.slice(6).map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}</div>`);
  here = `<div class="here">${lines.join('')}</div>`;
 }
 return `<article class="tcard solo${here ? ' split' : ''}" id="tc-${k}-${me.slot}"><div class="th"><div><h5>${esc(me.name)}</h5><div class="ty2">${me.types.map(t => tpill(t)).join('')}</div></div>${megaBtn}</div>
  ${here}
  <dl class="tfacts">
   <dt>Weak to</dt><dd>${weak.length ? weak.map(x => tpill(x.t, fmtM(x.m))).join('') : '<span class="dim">nothing</span>'}</dd>
   <dt>Resists</dt><dd>${res.length ? res.map(x => tpill(x.t, fmtM(x.m) + (x.by ? ' · ' + esc(x.by) : ''))).join('') : '<span class="dim">nothing</span>'}</dd>
   <dt>Moves</dt><dd class="mvs">${mv}</dd>
   <dt>Hits hard</dt><dd>${cov.length ? cov.map(t => tpill(t)).join('') : '<span class="dim">no super-effective coverage</span>'}</dd>
   <dt>Ability</dt><dd><b>${esc(me.ab || 'none')}</b>${abilNote}${me.mega && me.baseAb !== me.ab ? ` <span class="dim">(${esc(me.baseAb)} before Mega)</span>` : ''}</dd>
   <dt>Item</dt><dd><b>${esc(me.item || 'none')}</b>${itemNote}</dd>
  </dl></article>`;
}

function summary(rows, foes) {
 if (!foes.length) return '';
 const ranked = [...rows].sort((a, b) => b.score - a.score);
 const best = ranked.filter(r => r.score > 0).slice(0, 3), worst = ranked.filter(r => r.label === 'Risky').slice(-2).reverse();
 const out = [];
 if (best.length) out.push(`<div class="ln"><span class="k ok">Bring</span> ${best.map(r => `<b>${esc(r.me.name)}</b> <small>(${r.counts.g} super-effective, weak to ${r.counts.th})</small>`).join(', ')}</div>`);
 const traders = ranked.filter(r => r.label === 'Trades hits');
 if (traders.length) out.push(`<div class="ln"><span class="k warn">Hits hard, takes hits</span> ${traders.map(r => `<b>${esc(r.me.name)}</b> <small>(${r.counts.g} super-effective, weak to ${r.counts.th}; go in first or with a boost)</small>`).join(', ')}</div>`);
 if (worst.length) out.push(`<div class="ln"><span class="k bad">Think twice</span> ${worst.map(r => `<b>${esc(r.me.name)}</b> <small>(weak to ${r.counts.th} of ${r.counts.N})</small>`).join(', ')}</div>`);
 const byFoe = new Map();
 for (const f of foes) if (!byFoe.has(f.name)) byFoe.set(f.name, f);
 const noAnswer = [...byFoe.keys()].filter(n => !rows.some(r => r.good.some(g => g.foe.name === n)));
 if (noAnswer.length) out.push(`<div class="ln"><span class="k warn">No super-effective answer</span> ${noAnswer.map(esc).join(', ')}</div>`);
 const heavy = [...byFoe.keys()].map(n => ({n, c:rows.filter(r => r.threats.some(t => t.foe.name === n)).length})).filter(x => x.c >= 3).sort((a, b) => b.c - a.c);
 if (heavy.length) out.push(`<div class="ln"><span class="k bad">Biggest threats</span> ${heavy.slice(0, 5).map(x => `${esc(x.n)} <small>(hits ${x.c} of your team super-effectively)</small>`).join(', ')}</div>`);
 const megas = uniq(foes.filter(f => f.mega).map(f => `${f.name} (${f.types.join('/')}, ${f.ab})`));
 if (megas.length) out.push(`<div class="ln"><span class="k warn">They Mega Evolve</span> ${megas.map(esc).join(', ')}</div>`);
 const field = uniq(foes.filter(f => FIELD[f.ab]).map(f => fieldNote(f, rows.map(r => r.me))));
 if (field.length) out.push(`<div class="ln"><span class="k warn">Field</span> ${field.map(esc).join(' · ')}</div>`);
 return `<div class="tsum">${out.join('')}</div>`;
}
function fieldNote(f, team) {
 const kind = FIELD[f.ab], has = (t) => team.filter(me => me.moves.some(m => isDamaging(m) && m.t === t)).map(me => me.name);
 const fire = has('Fire'), water = has('Water'), dragon = has('Dragon'), ground = has('Ground');
 const tox = team.filter(me => me.moves.some(m => POISON_MOVES.has(m.n))).map(me => me.name);
 let fx = '';
 if (kind === 'sun' || kind === 'harsh sun') fx = `Fire moves ×1.5, Water moves ${kind === 'harsh sun' ? 'fail' : '×0.5'}${water.length ? ` (your ${water.join(', ')})` : ''}`;
 else if (kind === 'rain' || kind === 'heavy rain') fx = `Water moves ×1.5, Fire moves ${kind === 'heavy rain' ? 'fail' : '×0.5'}${fire.length ? ` (your ${fire.join(', ')})` : ''}`;
 else if (kind === 'sand') fx = 'chips non-Rock/Ground/Steel Pokémon each turn; Rock types get +50% Sp. Def';
 else if (kind === 'snow') fx = 'Ice types get +50% Defense';
 else if (kind === 'Misty Terrain') fx = `halves Dragon moves against grounded targets${dragon.length ? ` (your ${dragon.join(', ')})` : ''} and blocks status${tox.length ? ` (your Toxic)` : ''}`;
 else if (kind === 'Grassy Terrain') fx = `halves Earthquake and Bulldoze${ground.length ? ` (your ${ground.join(', ')})` : ''}; heals grounded Pokémon`;
 else if (kind === 'Electric Terrain') fx = 'Electric moves ×1.3 for grounded users; no sleep';
 else if (kind === 'Psychic Terrain') fx = 'blocks priority moves on grounded targets; Psychic moves ×1.3';
 else if (kind === 'strong winds') fx = 'Flying types lose their weaknesses';
 return `${f.name}'s ${f.ab} sets ${kind}: ${fx}`;
}

/* ---------------------------------------------------------------- panel per stop */
const STATE = {};    // step key -> {against}
function foesFor(k, against) {
 const A = API(), D = A.D, s = D.steps.find(x => x.k === k);
 if (against === 'leg') return (s.leg || []).filter(L => L.t).map(enemyFromLegend);
 const ids = against === 'all' ? s.ids : [against];
 const out = [];
 for (const id of ids) {
  const x = D.battles[id]; if (!x) continue;
  const bs = A.branches(x), o = A.open[k];
  const tab = o && o.kind === 'b' && o.id === id ? Math.min(o.tab || 0, bs.length - 1) : 0;
  const b = bs[tab]; if (!b) continue;
  for (const m of b.m) out.push(enemyFromSlot(m, x.n));
 }
 return out;
}
function againstOptions(k) {
 const D = API().D, s = D.steps.find(x => x.k === k), opts = [];
 if (s.ids.length) opts.push(['all', `Everyone at this stop (${s.ids.length} trainer${s.ids.length > 1 ? 's' : ''})`]);
 const ids = [...s.ids].sort((a, b) => (D.battles[b].boss || 0) - (D.battles[a].boss || 0));
 for (const id of ids) { const x = D.battles[id]; opts.push([id, `${x.n} · ${x.c}${x.sub ? ' · ' + x.sub : ''}`]); }
 for (const id of s.later || []) { const x = D.battles[id]; opts.push([id, `${x.n} · ${x.c} (come back later)`]); }
 if ((s.leg || []).length) opts.push(['leg', `Legendary encounters (${s.leg.length})`]);
 return opts;
}
function teamFoesLabel(k, against) {
 const D = API().D;
 if (against === 'all') return 'everyone at this stop';
 if (against === 'leg') return 'the legendary encounters (their own-type moves assumed)';
 const x = D.battles[against]; return x ? `${x.n}${x.sub ? ' ' + x.sub : ''} (${x.c})` : '';
}
function renderTeam(k) {
 const row = document.getElementById('step-' + k), p = row.querySelector('.tpanel'), btn = row.querySelector('.teambtn');
 const st = STATE[k];
 btn.setAttribute('aria-expanded', String(!!st));
 if (!st) { p.hidden = true; p.innerHTML = ''; return; }
 p.hidden = false;
 if (!TD) { p.innerHTML = '<p class="dim">Loading team data…</p>'; loadTD().then(() => renderTeam(k)).catch(() => { p.innerHTML = '<p class="dim">The team data could not load. Reload the page to try again.</p>'; }); return; }
 if (!TEAM.length) {
  p.innerHTML = `<div class="ph"><div><h4>Your team here</h4><div class="info">Add your team first. Then this panel shows how each of your Pokémon matches up against the trainers at this stop.</div></div>
   <div class="tbtns"><button class="pbtn primary" data-editteam="1">Add your team</button><button class="pbtn" data-editteam="paste">Paste from Showdown</button><button class="pbtn" data-closeteam="${k}">Close</button></div></div>`;
  return;
 }
 const opts = againstOptions(k);
 if (!opts.some(o => o[0] === st.against)) st.against = opts.length ? opts[0][0] : 'all';
 const team = TEAM.map(mine).filter(Boolean);
 const foes = opts.length ? foesFor(k, st.against) : [];
 const rows = analyse(team, foes);
 const sel = opts.length ? `<label class="against">Against <select data-against="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === st.against ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : '<span class="dim">No battles at this stop.</span>';
 p.innerHTML = `<div class="ph"><div><h4>Your team here</h4><div class="info">Matchups against ${esc(teamFoesLabel(k, st.against))}, from your moves, both sides’ abilities and held items. Levels and Speed aren’t counted.</div></div>
  <div class="tbtns">${sel}<button class="pbtn" data-editteam="1">Edit team</button><button class="pbtn" data-closeteam="${k}">Close</button></div></div>
  ${summary(rows, foes)}
  ${memberButtons(k, rows, foes.length > 0, st.sel)}
  ${rows.filter(R => R.me.slot === st.sel).map(R => card(R, foes.length > 0, k)).join('')}`;
}
// one button per team member; clicking it opens that member's full card underneath
function memberButtons(k, rows, inBattle, sel) {
 const btn = R => {
  const me = R.me, open = me.slot === sel;
  const v = inBattle ? `<span class="mvd v-${R.label.split(' ')[0].toLowerCase()}"><b>${esc(R.label)}</b></span>` : '';
  return `<button type="button" class="mbtn" data-member="${me.slot}" data-k="${k}" aria-expanded="${open}" aria-controls="tc-${k}-${me.slot}">
   <span class="mnm">${esc(me.name)}</span><span class="ty2">${me.types.map(t => tpill(t)).join('')}</span>${v}</button>`;
 };
 return `<div class="mbtns" role="group" aria-label="Your team: pick one to see the details">${rows.map(btn).join('')}</div>`;
}
function toggle(k) {
 if (STATE[k]) { delete STATE[k]; renderTeam(k); return; }
 const o = API().open[k];
 STATE[k] = {against: o && o.kind === 'b' ? o.id : 'all', sel: -1};
 renderTeam(k);
}
function follow(k, id) { if (STATE[k] && id) { STATE[k].against = id; renderTeam(k); } }
function refresh() { Object.keys(STATE).forEach(renderTeam); }

document.addEventListener('click', e => {
 const t = e.target.closest('button'); if (!t) return;
 if (t.dataset.member !== undefined && t.dataset.k) {
  const k = t.dataset.k, i = +t.dataset.member; if (!STATE[k]) return;
  STATE[k].sel = STATE[k].sel === i ? -1 : i; renderTeam(k);
  document.querySelector(`#step-${k} .mbtn[data-member="${i}"]`)?.focus();
 }
 else if (t.dataset.closeteam) { const k = t.dataset.closeteam; delete STATE[k]; renderTeam(k); document.querySelector(`#step-${k} .teambtn`)?.focus(); }
 else if (t.dataset.mega !== undefined && t.closest('.tpanel')) {
  const i = +t.dataset.mega, row = t.closest('.row'); MEGA_SLOT = MEGA_SLOT === i ? -1 : i; API().save('mega', String(MEGA_SLOT)); refresh();
  row?.querySelector(`.pbtn.mega[data-mega="${i}"]`)?.focus();
 }
 else if (t.dataset.editteam) openEditor(t.dataset.editteam === 'paste');
});
document.addEventListener('change', e => {
 const s = e.target.closest('select[data-against]'); if (!s) return;
 STATE[s.dataset.against].against = s.value; renderTeam(s.dataset.against);
});

/* ---------------------------------------------------------------- team editor */
let dlg = null;
function decodeLS(key) {
 const s = LS && LS[key]; if (!s) return null;
 let prev = -1; const out = [];
 for (const p of s.split('.')) { prev += parseInt(p, 36); out.push(prev); }
 return out;
}
function legalMoves(sp) {
 if (!sp) return null;
 let ix = decodeLS(sp.sd);
 if (!ix) { const base = SP.get(sp.base); ix = base ? decodeLS(base.sd) : null; }
 return ix ? new Set(ix.map(i => TD.moves[i][0])) : null;
}
function slotHTML(i, s) {
 return `<fieldset class="eslot" data-slot="${i}"><legend>Slot ${i + 1}</legend>
  <label>Pokémon <input list="dl-sp" data-f="s" value="${esc(s.s || '')}" autocomplete="off"></label>
  <label>Ability <select data-f="ab"></select></label>
  <label>Item <input list="dl-it" data-f="it" value="${esc(s.it || '')}" autocomplete="off"></label>
  ${[0, 1, 2, 3].map(j => `<label>Move ${j + 1} <input list="dl-mv-${i}" data-f="mv${j}" value="${esc((s.mv || [])[j] || '')}" autocomplete="off"></label>`).join('')}
  <datalist id="dl-mv-${i}"></datalist><p class="ewarn" aria-live="polite"></p></fieldset>`;
}
function refreshSlot(fs) {
 const i = +fs.dataset.slot, spIn = fs.querySelector('[data-f=s]'), sp = species(spIn.value), abSel = fs.querySelector('[data-f=ab]');
 const cur = abSel.value || (TEAM[i] || {}).ab || '';
 const abs = sp ? sp.ab.map(a => [abilClean(a), a.endsWith('*')]) : [];
 abSel.innerHTML = abs.map(([a, h]) => `<option value="${esc(a)}"${a === cur ? ' selected' : ''}>${esc(a)}${h ? ' (hidden)' : ''}</option>`).join('') || '<option value="">—</option>';
 const legal = legalMoves(sp);
 fs.querySelector('datalist').innerHTML = legal ? [...legal].sort().map(n => `<option value="${esc(n)}">`).join('') : '';
 const warn = [];
 if (spIn.value.trim() && !sp) warn.push(`“${spIn.value}” isn’t a Pokémon name the guide knows.`);
 for (let j = 0; j < 4; j++) {
  const v = fs.querySelector(`[data-f=mv${j}]`).value.trim(); if (!v) continue;
  const m = move(v);
  if (!m) warn.push(`“${v}” isn’t a known move.`);
  else if (legal && !legal.has(m.n)) warn.push(`${m.n} isn’t learnable by ${sp.n} in the main-series games.`);
 }
 fs.querySelector('.ewarn').textContent = warn.join(' ');
}
/* ---- Pokémon Showdown team text (the format of Showdown's Import/Export and pokepast.es) */
let SDK = null;   // Showdown id -> species, for pasted names such as "Decidueye-Hisui"
function sdIndex() {
 if (SDK) return SDK;
 SDK = new Map();
 for (const o of SP.values()) {
  if (!o.sd || /[MP]/.test(o.g) || /^Gigantamax /.test(o.n)) continue;
  if (!SDK.has(o.sd) || tid(o.n) === o.sd) SDK.set(o.sd, o);
  if (o.sdn && !SDK.has(tid(o.sdn))) SDK.set(tid(o.sdn), o);
 }
 return SDK;
}
const speciesFromText = n => species(n) || sdIndex().get(tid(n)) || sdIndex().get(tid(String(n).replace(/-(Mega(-[XYZ])?|Gmax|Primal)$/i, ''))) || null;
const itemName = n => (TD.items.find(x => tid(x) === tid(n)) || String(n || '').trim());
function parseShowdown(text) {
 const team = [], unknown = [];
 for (const block of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
  const lines = block.split('\n').map(s => s.trim()).filter(Boolean);
  if (!lines.length || /^===/.test(lines[0])) { if (lines.length > 1 && /^===/.test(lines[0])) lines.shift(); else continue; }
  let head = lines[0], it = '';
  const at = head.lastIndexOf(' @ ');
  if (at >= 0) { it = itemName(head.slice(at + 3)); head = head.slice(0, at); }
  head = head.replace(/\s*\((M|F)\)\s*$/i, '').trim();
  const nick = head.match(/^(.*?)\s*\(([^()]+)\)$/);
  const name = nick ? nick[2].trim() : head;
  const sp = speciesFromText(name);
  if (!sp) { unknown.push(name); continue; }
  const slot = {s:sp.n, ab:'', it, mv:[]};
  for (const l of lines.slice(1)) {
   if (/^Ability\s*:/i.test(l)) slot.ab = l.replace(/^Ability\s*:\s*/i, '').trim();
   else if (/^[-~]/.test(l) && slot.mv.length < 4) { const v = l.replace(/^[-~]\s*/, '').replace(/\s*\[[^\]]*\]\s*$/, '').trim(); const m = move(v); if (v) slot.mv.push(m ? m.n : v); }
  }
  const abs = sp.ab.map(abilClean);
  slot.ab = abs.find(a => tid(a) === tid(slot.ab)) || abs[0] || slot.ab;
  team.push(slot);
  if (team.length === 6) break;
 }
 return {team, unknown};
}
function toShowdown(team) {
 return team.filter(s => s && s.s).map(s => {
  const sp = species(s.s), nm = (sp && sp.sdn) || s.s;
  return [`${nm}${s.it ? ' @ ' + s.it : ''}`, s.ab ? `Ability: ${s.ab}` : '', ...(s.mv || []).map(m => `- ${m}`)].filter(Boolean).join('\n');
 }).join('\n\n');
}

async function openEditor(paste) {
 await loadTD();
 const readSlots = () => [...dlg.querySelectorAll('.eslot')].map(fs => {
  const sp = species(fs.querySelector('[data-f=s]').value);
  return sp ? {s:sp.n, ab:fs.querySelector('[data-f=ab]').value, it:itemName(fs.querySelector('[data-f=it]').value),
   mv:[0, 1, 2, 3].map(j => { const v = fs.querySelector(`[data-f=mv${j}]`).value.trim(); const m = move(v); return m ? m.n : v; }).filter(Boolean)} : null;
 }).filter(Boolean);
 const say = msg => { const el = dlg.querySelector('.sdmsg'); if (el) el.textContent = msg; };
 if (!dlg) {
  dlg = document.createElement('dialog'); dlg.className = 'teamdlg';
  dlg.setAttribute('aria-labelledby', 'teamdlg-h');
  document.body.appendChild(dlg);
  dlg.addEventListener('input', e => { const fs = e.target.closest('.eslot'); if (fs && e.target.dataset.f !== 'ab') refreshSlot(fs); });
  dlg.addEventListener('click', e => {
   const b = e.target.closest('button'); if (!b) return;
   const act = b.dataset.act;
   if (act === 'cancel') dlg.close();
   if (act === 'example') fill(EXAMPLE_TEAM, false, 'Loaded the example team. Press Save team to use it.');
   if (act === 'clear') fill([], false, 'All six slots are empty. Press Save team to keep it that way.');
   if (act === 'sdin') {
    const {team, unknown} = parseShowdown(dlg.querySelector('[data-sd]').value);
    if (!team.length) { say(unknown.length ? `Couldn’t find these Pokémon: ${unknown.join(', ')}.` : 'Paste a team first: the text from Showdown’s Import/Export button.'); return; }
    fill(team, true, `Filled ${team.length} slot${team.length > 1 ? 's' : ''}${unknown.length ? `; couldn’t find ${unknown.join(', ')}` : ''}. Check them below, then press Save team.`);
   }
   if (act === 'sdout') {
    const text = toShowdown(readSlots());
    const box = dlg.querySelector('.sdbox'), ta = dlg.querySelector('[data-sd]');
    box.open = true; ta.value = text; ta.select();
    const done = () => say(text ? 'Copied. Paste it into Showdown’s Import/Export, a post or a message.' : 'There’s no team to copy yet.');
    if (text && navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => say('Select the text above and copy it (Ctrl+C).'));
    else done();
   }
   if (act === 'save') {
    const t = readSlots();
    TEAM = t; API().save('team', JSON.stringify(t));
    if (MEGA_SLOT >= t.length) { MEGA_SLOT = -1; API().save('mega', '-1'); }
    dlg.close(); refresh(); renderBar();
   }
  });
 }
 const fill = (team, openPaste, msg) => {
  const slots = [0, 1, 2, 3, 4, 5].map(i => team[i] || {s:'', ab:'', it:'', mv:[]});
  dlg.innerHTML = `<form method="dialog" class="eform"><h4 id="teamdlg-h">Your team</h4>
   <p class="dim">Type a Pokémon’s name and pick it from the list, or paste your whole team from Pokémon Showdown. Moves and abilities follow the main-series games; typings follow BB2. Your team is saved in this browser only.</p>
   <details class="sdbox"${openPaste ? ' open' : ''}><summary>Paste a team from Pokémon Showdown</summary>
    <p class="dim">In Showdown’s Teambuilder, open your team, press <b>Import/Export</b>, copy all the text and paste it here. Nicknames, EVs, IVs and natures are ignored.</p>
    <textarea data-sd rows="7" spellcheck="false" aria-label="Showdown team text" placeholder="Mimikyu @ Red Card&#10;Ability: Disguise&#10;- Play Rough&#10;- Shadow Claw&#10;&#10;Golisopod @ Golisopite&#10;…"></textarea>
    <div class="ebtns"><button type="button" class="pbtn" data-act="sdin">Fill the slots from this text</button></div>
   </details>
   <p class="sdmsg" aria-live="polite">${esc(msg || '')}</p>
   <div class="eslots">${slots.map((s, i) => slotHTML(i, s)).join('')}</div>
   <datalist id="dl-sp">${TD.species.filter(r => !/[MP]/.test(r[2]) && !/^Gigantamax /.test(r[0])).map(r => `<option value="${esc(r[0])}">`).join('')}</datalist>
   <datalist id="dl-it">${TD.items.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
   <div class="ebtns"><button type="button" class="pbtn" data-act="example">Load example team</button><button type="button" class="pbtn" data-act="clear">Clear all</button>
   <button type="button" class="pbtn" data-act="sdout">Copy as Showdown text</button><span></span>
   <button type="button" class="pbtn" data-act="cancel">Cancel</button><button type="button" class="pbtn primary" data-act="save">Save team</button></div></form>`;
  dlg.querySelectorAll('.eslot').forEach((fs, i) => { fs.querySelector('[data-f=ab]').innerHTML = `<option>${esc(slots[i].ab || '')}</option>`; refreshSlot(fs); });
  loadLS().then(() => dlg.querySelectorAll('.eslot').forEach(refreshSlot));
 };
 fill(TEAM, paste);
 dlg.showModal();
 if (paste) dlg.querySelector('[data-sd]').focus();
}

/* ---------------------------------------------------------------- "Your team" strip at the top of the page */
function renderBar() {
 const el = document.getElementById('myteam'); if (!el) return;
 if (!TD) { el.innerHTML = '<span class="dim">Loading the team tool…</span>'; return; }
 const team = TEAM.map(mine).filter(Boolean);
 if (!team.length) {
  el.innerHTML = `<p class="mt-empty"><b>Add your team</b> and the <b>Team</b> button at every stop checks it against the trainers there: who to bring, who to keep back, and what each opponent can do to you.</p>
   <span class="mt-btns"><button class="pbtn primary" data-editteam="1">Add your team</button><button class="pbtn" data-editteam="paste">Paste from Showdown</button></span>`;
  return;
 }
 el.innerHTML = `<span class="mt-l">Your team</span><span class="mt-list">${team.map(me => `<span class="mt-p"><b>${esc(me.name)}</b>${me.types.map(t => tpill(t)).join('')}</span>`).join('')}</span>
  <span class="mt-btns"><button class="pbtn" data-editteam="1">Edit team</button></span>`;
}
function initBar() { renderBar(); loadTD().then(renderBar).catch(() => { const el = document.getElementById('myteam'); if (el) el.innerHTML = '<span class="dim">The team tool could not load. Reload the page to try again.</span>'; }); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBar); else initBar();

window.TeamTool = {toggle, follow, refresh, _test: {hit, typeMult, defChart, coverage, analyse, mine, enemyFromSlot, loadTD, get TEAM() { return TEAM; }, species, move, parseShowdown, toShowdown}};
})();
