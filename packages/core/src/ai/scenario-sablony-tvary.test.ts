// AI scénář – tvary dílů šablony a zkouška rozsahů (docs/navrh-p2b-sablony.md PS3): AI jen JSON voláními
// vyzkouší kulatý stůl v mezích měr (itemTemplate.flex), uloží ho a vloží; stolek s nohami z trubky knihovny
// po dráze; šablona, která na krajní míře selže, se uloží s hláškou; průchodka a vanička vyříznou do pracovní
// desky kruh a osmiboký obrys. PS4: značka z dílů (item.symbol) a řez stolem jako obrázek (drawing.render).
import { describe, expect, it } from 'vitest';
import {
  FLEX_TABLE,
  GROMMET,
  OCTAGON_TRAY,
  ROUND_TABLE,
  tubeTable,
} from '../samples/item-template-shapes.ts';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-p2b-sablony / PS3';

interface ItemRow {
  id: string;
  size: { width: number; depth: number; height: number };
  cutouts?: { host: { worktop?: string }; shape: string; width: number; points?: unknown[] }[];
}
const items = (c: ReturnType<typeof start>) => c.ai.call<{ items: ItemRow[] }>('item.list', {}).items;
const row = (c: ReturnType<typeof start>, id: string) => must(items(c).find((r) => r.id === id));
const place = (c: ReturnType<typeof start>, template: string, extra: object = {}) =>
  must(
    c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x: 0, y: 0 }, ...extra })[0],
  );

describe(`AI scénář: ${P} – tvary dílů a zkouška rozsahů`, () => {
  it(`${P} / kulatý stůl: flex předem, create, place, změna průměru`, () => {
    const c = start();
    const flex = c.ai.call<{ ok: boolean; tried: number }>('itemTemplate.flex', { definition: ROUND_TABLE });
    expect(flex).toMatchObject({ ok: true, tried: 4 * 3 + 2 });
    const ev = c.ai.call<{ parts: { part: string; kind?: string }[] }>('itemTemplate.evaluate', {
      definition: ROUND_TABLE,
    });
    expect(ev.parts.find((p) => p.part === 'n')?.kind).toBe('cylinder');
    const made = c.ai.raw('itemTemplate.create', { definition: ROUND_TABLE });
    expect(made.notes).toBeUndefined();
    const st = place(c, must((made.result as string[])[0]));
    expect(row(c, st).size).toMatchObject({ width: 900, depth: 900, height: 750 });
    c.ai.call('item.update', { itemId: st, params: { průměr: 1200 } });
    expect(row(c, st).size.width).toBe(1200);
  });

  it(`${P} / stolek s nohami z trubky knihovny po dráze; neznámý profil = chyba s cestou`, () => {
    const c = start();
    const [tube] = c.ai.call<string[]>('profile.create', { template: 'tube-25' });
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: tubeTable(must(tube)) });
    const st = place(c, must(tid));
    expect(row(c, st).size).toMatchObject({ width: 600, depth: 500, height: 450 });
    // Kontrola rozdílu PS3: přepočet kusů po změně šablony zná profily projektu (jinak kus „zastará“).
    const higher = tubeTable(must(tube));
    const up = c.ai.raw('itemTemplate.update', {
      id: tid,
      definition: {
        ...higher,
        params: higher.params.map((q) => (q.key === 'výška' ? { ...q, default: 500 } : q)),
      },
    });
    expect(up.ok).toBe(true);
    expect(
      c.ai.call<{ items: { id: string; stale?: unknown }[] }>('item.list', {}).items.find((r) => r.id === st)
        ?.stale,
    ).toBeUndefined();
    const bad = c.ai.raw('itemTemplate.create', { definition: tubeTable('nic') });
    expect(bad.ok).toBe(false);
    expect(bad.error?.message).toMatch(/parts\[1\]\.shape\.profileId: profil nic/);
  });

  it(`${P} / selhání na krajní míře se uloží s hláškou, flex ukáže případ`, () => {
    const c = start();
    const flex = c.ai.call<{ ok: boolean; failed: { label: string }[] }>('itemTemplate.flex', {
      definition: FLEX_TABLE,
    });
    expect(flex.failed.map((f) => f.label)).toEqual(['výška = 300 (min)']);
    const made = c.ai.raw('itemTemplate.create', { definition: FLEX_TABLE });
    expect(made.ok).toBe(true);
    expect(made.notes?.join(' ')).toMatch(/Zkouška rozsahů: výška = 300 \(min\) – checks\[0\]/);
  });

  it(`${P} / průchodka vyřízne kruh, vanička osmiboký obrys do pracovní desky`, () => {
    const c = start();
    const [left] = room(c);
    const box = { width: 600, height: 870, depth: 600, plinth: 100 };
    const k = [700, 1300].map(
      (y) => c.ai.call<string[]>('cabinet.create', { wallId: left, point: { x: 200, y }, ...box })[0]!,
    );
    const [wt] = c.ai.call<string[]>('worktop.create', { cabinetIds: k });
    const [g] = c.ai.call<string[]>('itemTemplate.create', { definition: GROMMET });
    const [t] = c.ai.call<string[]>('itemTemplate.create', { definition: OCTAGON_TRAY });
    const on = (y: number) => ({ point: { x: 300, y }, mount: { kind: 'face', host: { worktop: wt } } });
    const pr = place(c, must(g), on(700));
    const va = place(c, must(t), on(1300));
    expect(row(c, pr).cutouts?.[0]).toMatchObject({ host: { worktop: wt }, shape: 'circle', width: 60 });
    const cut = must(row(c, va).cutouts?.[0]);
    expect(cut).toMatchObject({ shape: 'polygon', width: 360, depth: 260 });
    expect(cut.points).toHaveLength(8);
  });

  it(`navrh-p2b-sablony / PS4: značka stolu z dílů ve 3 podrobnostech a řez stolem jako obrázek`, () => {
    const c = start();
    const [tid] = c.ai.call<string[]>('itemTemplate.create', { definition: ROUND_TABLE });
    const st = place(c, must(tid));
    const typeId = must(
      c.ai.call<{ items: { id: string; typeId: string }[] }>('item.list', {}).items.find((r) => r.id === st),
    ).typeId;
    type Sym = { shapes: { kind: string; role?: string; closed?: boolean; points?: unknown[] }[] };
    const sym = (detail: string) => c.ai.call<Sym>('item.symbol', { typeId, detail }).shapes;
    const coarse = sym('coarse');
    expect(coarse).toHaveLength(1);
    expect(coarse[0]).toMatchObject({ kind: 'line', role: 'outline', closed: true });
    expect(must(coarse[0]!.points).length).toBeGreaterThanOrEqual(48);
    expect(sym('medium').map((x) => x.role)).toEqual(['outline']);
    expect(sym('fine').filter((x) => x.role === 'hidden')).toHaveLength(2);
    const [sid] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: -450 },
      end: { x: 1000, y: -450 },
      direction: 'left',
      kind: 'section',
    });
    const img = c.ai.call<{ svg: string; width: number }>('drawing.render', { viewId: sid });
    expect(img.svg).toMatch(/^<svg/);
    expect(img.width).toBeGreaterThan(0);
  });
});
