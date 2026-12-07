// Kontrola kolizí schodiště se stěnami a dveřmi (etapa K3; navrh-schodiste-ai-2 tabulka etap K3, fronta K0-1):
// nálezy s opravami jako voláními příkazů, které se nanečisto vyzkouší; oprava „prodloužit rameno“ nevede za
// líc stěny. Hala 2 600 × 5 200 mezi líci zdiva 300, dveře v dolní stěně u pravého rohu.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-ai-2 K3 kolize';

interface Fix {
  command: string;
  args: Record<string, unknown>;
  effect: string;
}
interface Finding {
  key: string;
  text: string;
  elementIds?: string[];
  fixes?: Fix[];
}

const flight = (x0: number, x1: number, y0: number, y1: number) => ({
  kind: 'flight',
  left: [
    { x: x0, y: y0 },
    { x: x0, y: y1 },
  ],
  right: [
    { x: x1, y: y0 },
    { x: x1, y: y1 },
  ],
});

/** Hala se stěnami a dveřmi (jako ukázka schodiste-ai-hala), nebo bez stěn. */
function hall(walls = true) {
  const ai = testEditor();
  const info = ai.call<{ wallTypes: { id: string; name: string }[] }>('project.info');
  const typeId = must(info.wallTypes.find((t) => t.name === 'Zdivo 300')).id;
  if (walls) {
    const ids = ai.call<string[]>('wall.rectangle', {
      storeyId: ai.storeyId,
      typeId,
      a: { x: 0, y: 0 },
      b: { x: 2600, y: 5200 },
    });
    ai.call('window.place', { wallId: ids[2], template: 'dvere-1k', center: { x: 1900, y: 0 }, sill: 0 });
  }
  const create = (f: object) =>
    must(ai.call<string[]>('stair.create', { storeyId: ai.storeyId, footprint: [f], height: 3100 })[0]);
  const findings = (id: string) =>
    must(ai.call<{ findings: Finding[] }[]>('stair.check', { stairId: id })[0]).findings;
  return { ai, create, findings };
}

describe(`${N}: stěny`, () => {
  it(`${N}: schodiště v líci stěny je bez kolize; posunuté do stěny hlásí hloubku a nabídne posun ven`, () => {
    const h = hall();
    const id = h.create(flight(0, 1000, 300, 5000));
    expect(h.findings(id).filter((f) => f.key === 'clash')).toEqual([]);
    h.ai.call('stair.setFootprint', { stairId: id, move: { x: -150, y: 0 } });
    const clash = h.findings(id).filter((f) => f.key === 'clash');
    expect(clash).toHaveLength(1);
    expect(clash[0]?.text).toMatch(/zasahuje do stěny \(Zdivo 300\) o 150 mm – stupně 1–/);
    expect(clash[0]?.elementIds).toHaveLength(1);
    const fix = must(clash[0]?.fixes?.[0]);
    expect(fix.args).toEqual({ stairId: id, move: { x: 151, y: 0 } });
    h.ai.call(fix.command, fix.args);
    expect(h.findings(id).filter((f) => f.key === 'clash')).toEqual([]);
  });

  it(`${N}: rameno do protější stěny nabídne zkrácení ramene u stěny (keep start)`, () => {
    const h = hall();
    const id = h.create(flight(0, 1000, 300, 5400));
    const clash = must(h.findings(id).find((f) => f.key === 'clash'));
    const short = must(clash.fixes?.find((f) => f.args['length'] !== undefined));
    expect(short.args).toMatchObject({ zone: 1, keep: 'start' });
    expect(short.args['length']).toBe(5100 - 201);
    h.ai.call(short.command, short.args);
    expect(h.findings(id).some((f) => f.key === 'clash')).toBe(false);
  });

  it(`${N} / fronta K0-1: oprava „prodloužit rameno“ za líc stěny se nenabídne (bez stěn ano)`, () => {
    const longer = (h: ReturnType<typeof hall>, id: string) =>
      h
        .findings(id)
        .flatMap((f) => f.fixes ?? [])
        .filter((f) => f.command === 'stair.setFootprint' && f.args['length'] !== undefined);
    const free = hall(false);
    const a = free.create(flight(0, 1000, 300, 4300));
    expect(longer(free, a).length).toBeGreaterThan(0);
    const walled = hall();
    const b = walled.create(flight(0, 1000, 300, 4300));
    expect(longer(walled, b)).toEqual([]);
    // Opravy, které půdorys nemění (o výšku méně), zůstanou.
    expect(walled.findings(b).flatMap((f) => f.fixes ?? []).length).toBeGreaterThan(0);
  });
});

describe(`${N}: dveře`, () => {
  it(`${N}: stupně v prostoru dveří = nález s posunem, který prostor uvolní a nevede do stěny`, () => {
    const h = hall();
    const id = h.create(flight(1600, 2600, 300, 3500));
    const door = must(h.findings(id).find((f) => f.key === 'door'));
    expect(door.text).toMatch(/^stupně 1–\d+ v prostoru dveře D\d+ \(hloubka 1000 mm/);
    const fix = must(door.fixes?.[0]);
    expect(fix.args['move']).toEqual({ x: 0, y: 701 });
    h.ai.call(fix.command, fix.args);
    const after = h.findings(id);
    expect(after.some((f) => f.key === 'door' || f.key === 'clash')).toBe(false);
  });

  it(`${N}: hloubka prostoru dveří je nastavitelná v sadě pravidel (doorClearance)`, () => {
    const h = hall();
    const id = h.create(flight(1600, 2600, 800, 4000));
    expect(h.findings(id).some((f) => f.key === 'door')).toBe(true);
    const rulesId = must(h.ai.model().stairTypes[must(h.ai.model().stairs[id]).typeId]).rulesId;
    h.ai.call('stairRules.update', { rulesId, doorClearance: 600 });
    expect(h.findings(id).some((f) => f.key === 'door')).toBe(false);
  });
});
