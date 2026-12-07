// The run in progress, kept on the phone so closing the app (or the phone killing it) doesn't lose it (zack,
// 2026-12-04: "continue where at the level they were last at instead of starting all over"). It's the run as it
// stood at the start of the floor it's on, the same snapshot a continue puts back: the floor and its road, the seed
// (every floor rebuilds from it), boons, board mods, gear wear, the deck's graphic, cash, the run's Stoken and score,
// continues left and the Heat carried in. Nothing inside a floor (traffic, chasers, the skater) is kept: a resumed run
// starts that floor over from its start.
// Written at every floor start, and again the moment a continue is spent, so quitting on the continue card can't
// dodge it; wiped when the run ends (a finish, a last bail, QUIT RUN). The run's Stoken only reaches the bank at the
// end, as ever. The title shows CONTINUE RUN while there's one (src/ui/title.ts).
import { addBoon, BOONS, type Held } from '../boons/defs';
import { MOD_DEFS, type Slots } from '../board/mods';
import type { DeckArt } from '../board/deck-art';
import type { Gear } from './gear';
import { GEAR_PARTS } from './gear';
import type { Road } from '../gen/roads';
import { isDeck, isSkaterId, type DeckId } from './meta';
import type { SkaterId } from '../render/skater-rig';
import { store } from '../net/portal';

export const RUN_KEY = 'gnar-run-run';
const VERSION = 1;

export interface RunSave {
  v: number;
  seed: number;
  skater: SkaterId;
  deck: DeckId;
  gnar: number;
  daily: string; // the day of a daily run (it's only resumed that day), '' for a normal one
  floor: number;
  road: Road; // what this floor is
  nextRoad: Road; // the road picked before an escape: what comes after it
  act3Retries: number;
  boons: Held[];
  board: Slots;
  gear: Gear;
  busted: Gear;
  deckArt: DeckArt;
  shopVisits: number;
  shoppedAfter: number;
  continuesLeft: number;
  carry: number;
  run: Record<string, number>; // RunScore's fields
  missions: number[]; // the run's mission counts (src/run/missions.ts live)
}

const num = (v: unknown, d = 0): number => (typeof v === 'number' && isFinite(v) ? v : d);
const ROAD_KINDS = ['boon', 'cash', 'hot', 'stash', 'shop', 'spot', 'escape'];
const isRoad = (r: unknown): r is Road => !!r && typeof r === 'object' && ROAD_KINDS.includes((r as Road).kind);
const isGear = (g: unknown): g is Gear => !!g && typeof g === 'object' && GEAR_PARTS.every((p) => typeof (g as Gear)[p] === 'number');

// the saved run, or null if there's none (or it's from an older build, or broken)
export function loadRun(today: string): RunSave | null {
  try {
    const raw = store.getItem(RUN_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<RunSave>;
    if (s.v !== VERSION || !isRoad(s.road) || !isRoad(s.nextRoad) || !isGear(s.gear) || !isGear(s.busted)) return null;
    if (!isSkaterId(s.skater) || !isDeck(s.deck) || num(s.floor) < 1 || !s.run || typeof s.run !== 'object') return null;
    if (s.daily && s.daily !== today) return null; // yesterday's daily run is over
    //a boon or mod a later build dropped is left out rather than crash the run
    let boons: Held[] = [];
    for (const b of Array.isArray(s.boons) ? s.boons : []) {
      if (!BOONS.some((d) => d.id === b?.id)) continue;
      for (let i = 0; i < Math.max(1, num(b.stacks, 1)); i++) boons = addBoon(boons, b.id);
    }
    const board = (Array.isArray(s.board) ? s.board : []).map((m) => (MOD_DEFS.some((d) => d.id === m) ? m : null));
    const run: Record<string, number> = {};
    for (const [k, v] of Object.entries(s.run)) if (typeof v === 'number' && isFinite(v)) run[k] = v;
    const art = s.deckArt;
    return {
      v: VERSION,
      seed: num(s.seed),
      skater: s.skater,
      deck: s.deck,
      gnar: num(s.gnar),
      daily: typeof s.daily === 'string' ? s.daily : '',
      floor: Math.floor(num(s.floor, 1)),
      road: s.road,
      nextRoad: s.nextRoad,
      act3Retries: num(s.act3Retries),
      boons,
      board,
      gear: s.gear,
      busted: s.busted,
      deckArt: art && typeof art.id === 'string' && Array.isArray(art.ink) ? art : { id: 'stock', name: 'Stock', shape: 'plain', base: 0xc8312b, ink: [] },
      shopVisits: num(s.shopVisits),
      shoppedAfter: num(s.shoppedAfter, -1),
      continuesLeft: Math.max(0, num(s.continuesLeft)),
      carry: num(s.carry),
      run,
      missions: Array.isArray(s.missions) ? s.missions.map((n) => num(n)) : [],
    };
  } catch {
    return null;
  }
}

export function writeRun(run: RunSave): void {
  try {
    store.setItem(RUN_KEY, JSON.stringify(run));
  } catch {
    //storage blocked: the run goes on, it just can't be picked up again
  }
}

export function clearRun(): void {
  try {
    store.removeItem(RUN_KEY);
  } catch {
    //nothing kept to clear
  }
}

