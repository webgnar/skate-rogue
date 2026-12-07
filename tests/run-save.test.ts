import { beforeEach, describe, expect, it } from 'vitest';
import { clearRun, loadRun, RUN_KEY, writeRun, type RunSave } from '../src/run/run-save';
import { freshGear } from '../src/run/gear';

const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
});

const run = (over: Partial<RunSave> = {}): RunSave => ({
  v: 1,
  seed: 4242,
  skater: 'webster',
  deck: 'popsicle',
  gnar: 0,
  daily: '',
  floor: 5,
  road: { kind: 'boon', boonType: 'POP', danger: 2 },
  nextRoad: { kind: 'cash', danger: 1 },
  act3Retries: 0,
  boons: [{ id: 'bigPop', stacks: 2 }],
  board: ['nope' as never, null],
  gear: freshGear(),
  busted: { deck: 0, shoes: 0, trucks: 0, wheels: 0, bearings: 0 },
  deckArt: { id: 'band', name: 'Belt', shape: 'band', base: 1, ink: [2] },
  shopVisits: 1,
  shoppedAfter: 4,
  continuesLeft: 2,
  carry: 12,
  run: { score: 900, cash: 140, stoken: 7.2, spins: 1 },
  missions: [0, 3, 1],
  ...over,
});

describe('the run kept on the phone', () => {
  beforeEach(() => mem.clear());

  it('comes back as it was kept', () => {
    writeRun(run());
    const r = loadRun('2026-12-07')!;
    expect(r.floor).toBe(5);
    expect(r.seed).toBe(4242);
    expect(r.boons).toEqual([{ id: 'bigPop', stacks: 2 }]);
    expect(r.run.cash).toBe(140);
    expect(r.continuesLeft).toBe(2);
    expect(r.carry).toBe(12);
  });

  it('drops what a later build no longer has rather than crash', () => {
    writeRun(run({ boons: [{ id: 'gone' as never, stacks: 1 }, { id: 'bigPop', stacks: 1 }] }));
    const r = loadRun('2026-12-07')!;
    expect(r.boons).toEqual([{ id: 'bigPop', stacks: 1 }]);
    expect(r.board).toEqual([null, null]);
  });

  it("forgets yesterday's daily run, a broken save and an old version", () => {
    writeRun(run({ daily: '2026-12-06' }));
    expect(loadRun('2026-12-07')).toBeNull();
    expect(loadRun('2026-12-06')).not.toBeNull();
    mem.set(RUN_KEY, '{oops');
    expect(loadRun('2026-12-07')).toBeNull();
    writeRun(run({ v: 0 }));
    expect(loadRun('2026-12-07')).toBeNull();
  });

  it('is gone once cleared', () => {
    writeRun(run());
    clearRun();
    expect(loadRun('2026-12-07')).toBeNull();
  });
});
