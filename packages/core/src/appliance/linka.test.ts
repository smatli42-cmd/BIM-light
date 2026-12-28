// Trouba a myčka v kuchyňské lince (docs/navrh-linka-spotrebice.md 4, akceptační list 1–8).
import { describe, expect, it } from 'vitest';
import { cabinetBox } from '../cabinet/frame.ts';
import { cabinetHandles } from '../cabinet/handles.ts';
import { openMoves } from '../cabinet/open.ts';
import { drawView } from '../view/draw-view.ts';
import { drawSection } from '../section/draw.ts';
import { cabinetParts } from '../cabinet/parts.ts';
import { assemblyView } from '../furniture-assembly/assembly-view.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { allApplianceFacts } from './facts.ts';
import { hostSlot } from './host.ts';
import { bayRefusal } from './arrange.ts';
import type { ApplianceFix } from './problems.ts';

const N = 'navrh-linka-spotrebice 4';

/** Linka na zemi bez horních skříněk; skříňky zleva, deska a sestava. */
function row(f: Fixture, more: Record<string, unknown> = {}) {
  const made = f.run('assembly.createRow', {
    ...{ kind: 'kitchen', storeyId: f.storeyId, point: { x: 0, y: 0 }, width: 2400, upper: false },
    ...more,
  });
  return { id: made[0]!, cabs: made.slice(1, -1), top: made.at(-1)! };
}
const put = (f: Fixture, template: string, cabinetId: string) =>
  f.run('item.place', { template, mount: { kind: 'slot', cabinetId } })[0]!;
const facts = (f: Fixture, id: string) => allApplianceFacts(f.model).find((x) => x.id === id)!;
const slot = (f: Fixture, cabinetId: string, path: number[] = []) => {
  const s = hostSlot(f.model, { cabinetId, path })!;
  return [s.width, s.height, s.depth];
};
const board = (f: Fixture, c: string, gen: string) => f.model.cabinets[c]!.boards.find((b) => b.gen === gen)!;
const size = (b: { length: number; width: number; thickness?: number }) => [b.length, b.width];
const fix = (f: Fixture, x: ApplianceFix | undefined) => x!.commands.forEach((c) => f.run(c.name, c.params));
const length = (f: Fixture, top: string) => {
  const p = worktopGeometry(f.model, f.model.worktops[top]!)!.outline.flatMap((x) => x.outer);
  return Math.max(...p.map((q) => q.x)) - Math.min(...p.map((q) => q.x));
};

describe(`${N}: trouba a myčka v lince`, () => {
  it(`${N}.1: trouba do 1. skříňky – nika 564 × 590 × 560 bez hlášky, zásuvka 600 × 151, dno a police 564 × 510`, () => {
    const f = fixture();
    const { cabs } = row(f);
    const c = cabs[0]!;
    const t = put(f, 'oven', c);
    expect(slot(f, c, [0])).toEqual([564, 590, 560]);
    expect(facts(f, t).problems).toEqual([]);
    expect(size(board(f, c, 'front:1:0'))).toEqual([600, 151]);
    expect(size(board(f, c, 'bottom'))).toEqual([564, 510]);
    expect(size(board(f, c, 'bar:r:0'))).toEqual([564, 510]);
    expect(board(f, c, 'top-rail-f')).toBeTruthy();
    expect(f.model.items[t]!.elevation).toBeCloseTo(254, 3);
    // Jeden krok Zpět vrátí původní skříňku.
    f.editor.undo();
    expect(board(f, c, 'back')).toBeTruthy();
    expect(Object.keys(f.model.items)).toEqual([]);
  });

  it('připomínka koordinátora 27. 12. 2026 / 4: upozornění nese číslo, které kus po přečíslování opravdu má', () => {
    const f = fixture();
    const { cabs } = row(f);
    const c = cabs[2]!;
    const was = f.model.cabinets[c]!.mark;
    const r = f.editor.execute('item.place', {
      template: 'dishwasher',
      mount: { kind: 'slot', cabinetId: c },
    });
    const now = f.model.cabinets[c]!.mark;
    expect(now).not.toBe(was);
    expect(r.ok && r.notes).toEqual([`Skříňku ${now} nahradilo místo pro myčku – zbylo jen čelo a sokl.`]);
  });

  it('navrh-linka-spotrebice 5: pohled na stěnu má u myčky značku sklopení a tělo čárkovaně ve všech stylech', () => {
    const f = fixture();
    const { cabs } = row(f);
    const c = cabs[2]!;
    const my = put(f, 'dishwasher', c);
    const [sid] = f.run('section.create', {
      start: { x: -500, y: -900 },
      end: { x: 3000, y: -900 },
      direction: 'left',
    });
    const seen = Object.values(f.model.display.styles).map((st) => {
      const m = {
        ...f.model,
        sections: { ...f.model.sections, [sid!]: { ...f.model.sections[sid!]!, styleId: st.id } },
      };
      const roles = (id: string) =>
        drawSection(m, sid!)
          .primitives.filter((p) => p.source?.elementId === id)
          .map((p) => p.source?.role);
      return [
        st.name,
        roles(c).filter((x) => x?.startsWith('otevírání')).length,
        roles(my).includes('skrytý spotřebič'),
      ];
    });
    expect(seen).toEqual(['Studie', 'Projekt', 'Elektro', 'Nábytek'].map((n) => [n, 1, true]));
  });

  it(`${N}.2: myčka do 2. skříňky – místo 600 × 862 × 560 bez hlášky, čelo 600 × 762 × 18, linka dál 2 400`, () => {
    const f = fixture();
    const { id, cabs, top } = row(f);
    const c = cabs[2]!;
    const d = put(f, 'dishwasher', c);
    expect(slot(f, c)).toEqual([600, 862, 560]);
    expect(facts(f, d)).toMatchObject({ problems: [], cabinet: expect.stringContaining('místo v lince') });
    expect(board(f, c, 'front:r:0')).toMatchObject({ length: 600, width: 762, thickness: 18, z: 100, y: 0 });
    expect(f.model.items[d]!.elevation).toBeCloseTo(42, 3);
    expect(cabinetBox(f.model.cabinets[c]!)).toMatchObject({ dx: 600, dy: 578, dz: 862 });
    expect(length(f, top)).toBe(2400);
    // Úchytka sklopných dveří vodorovně nahoře; v editoru patří kusu celé místo.
    const [h] = cabinetHandles(f.model.cabinets[c]!, f.model);
    expect(h!.box!.dx).toBeGreaterThan(h!.box!.dz);
    expect(h!.box!.z).toBeGreaterThan(700);
    const seen = assemblyView(f.model, f.model.furnitureAssemblies[id]!).pieces.find((p) => p.id === c)!;
    expect(seen.box).toMatchObject({ y0: 0, y1: 578, z0: 0, z1: 862 });
  });

  it(`${N}.3: výpis dílců – trouba nemá záda, myčka má jen čelo a sokl 600 × 100`, () => {
    const f = fixture();
    const { cabs } = row(f);
    put(f, 'oven', cabs[0]!);
    put(f, 'dishwasher', cabs[2]!);
    const parts = (i: number) => cabinetParts(f.model, f.model.cabinets[cabs[i]!]!);
    expect(parts(0).map((p) => p.role)).not.toContain('back');
    expect(parts(2).map((p) => [p.role, p.length, p.width])).toEqual([
      ['plinth', 600, 100],
      ['door', 600, 762],
    ]);
    expect(parts(2)[0]!.note).toBe('výřez podle návodu myčky');
  });

  it(`${N}.4: skříňka 800 a myčka – nic se nepřestaví, Nastavit 600 ji zúží a myčka se vejde; pod dřez nejde`, () => {
    const f = fixture();
    const { id, cabs, top } = row(f);
    const c = cabs[2]!;
    f.run('assembly.setSize', { assemblyId: id, memberId: c, width: 800 });
    const before = f.model;
    const say = 'Myčka potřebuje šířku 600, skříňka má 800';
    const place = (cabinetId: string) =>
      f.editor.execute('item.place', { template: 'dishwasher', mount: { kind: 'slot', cabinetId } });
    const r = place(c);
    expect(!r.ok && r.error.message).toBe(say);
    expect(f.model).toBe(before);
    f.run('appliance.library', {});
    const type = Object.values(f.model.itemTypes).find((t) => t.mark.startsWith('MY'))!;
    const no = bayRefusal(f.model, type, c)!;
    expect(no).toMatchObject({ message: say, fix: { label: 'Nastavit 600' } });
    fix(f, no.fix);
    expect(facts(f, put(f, 'dishwasher', c)).problems).toEqual([]);
    expect(length(f, top)).toBe(2400);
    const sink = place(cabs[1]!);
    expect(!sink.ok && sink.error.message).toContain('pod dřezem');
  });

  it(`${N}.5: trouba do starší linky 560 – nika 542 místo 550, Prohloubit linku na 578 ji spraví, záda stojí`, () => {
    const f = fixture();
    const { cabs } = row(f, { depth: 560 });
    const t = put(f, 'oven', cabs[0]!);
    const [p] = facts(f, t).problems;
    expect(p!.message).toContain('potřebuje niku hloubky aspoň 550 mm, má 542 mm');
    expect(p!.fix!.label).toBe('Prohloubit linku na 578');
    fix(f, p!.fix);
    expect(facts(f, t).problems).toEqual([]);
    for (const c of cabs) expect(f.model.cabinets[c]!.position.y + 578).toBeCloseTo(560, 3);
  });

  it(`${N}.6: myčka na volném konci – desku nemá co nést, Přidat krycí bok (18) prodlouží linku na 2 418`, () => {
    const f = fixture();
    const { cabs, top } = row(f);
    const d = put(f, 'dishwasher', cabs[3]!);
    const [p] = facts(f, d).problems;
    expect(p!.message).toContain('nemá co nést');
    expect(p!.fix!.label).toBe('Přidat krycí bok');
    fix(f, p!.fix);
    expect(facts(f, d).problems).toEqual([]);
    expect(length(f, top)).toBe(2418);
    const side = Object.values(f.model.cabinets).find((c) => c.shared?.kind === 'sideCover')!;
    expect(side.position.x).toBeCloseTo(2400, 3);
    expect(cabinetBox(side)).toMatchObject({ dx: 18, dy: 578, dz: 862 });
  });

  it(`${N}, ZN2812-5: myčka v lince 920 a 840 – nika nesedí na výšku, tlačítko nastaví výšku linky`, () => {
    for (const [height, label] of [
      [920, 'Snížit linku na 900'],
      [840, 'Zvýšit linku na 900'],
    ] as const) {
      const f = fixture();
      const { cabs } = row(f, { height, upper: true });
      const d = put(f, 'dishwasher', cabs[2]!);
      const [p] = facts(f, d).problems;
      expect(p!.message).toContain('potřebuje niku v 815–875');
      expect(p!.fix!.label).toBe(label);
      fix(f, p!.fix);
      expect(facts(f, d).problems).toEqual([]);
    }
  });

  it(`${N}.7: trouba v ostrůvku – hláška a Přidat krycí záda; u stěny nic`, () => {
    const f = fixture();
    const at = [
      { x: -2000, y: -2000 },
      { x: 5000, y: -2000 },
      { x: 5000, y: 3000 },
      { x: -2000, y: 3000 },
    ];
    f.run('wall.chain', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), points: at, closed: true });
    const { cabs } = row(f);
    const t = put(f, 'oven', cabs[0]!);
    const [p] = facts(f, t).problems;
    expect(p).toMatchObject({
      message: expect.stringContaining('zezadu'),
      fix: { label: 'Přidat krycí záda' },
    });
    fix(f, p!.fix);
    expect(facts(f, t).problems).toEqual([]);
  });

  it(`${N}.8: smazaná myčka nechá prázdné místo 600, Vrátit skříňku z něj udělá běžnou`, () => {
    const f = fixture();
    const { cabs, top } = row(f);
    const c = cabs[2]!;
    const d = put(f, 'dishwasher', c);
    const early = f.editor.execute('appliance.restoreCabinet', { cabinetId: c });
    expect(early.ok).toBe(false);
    f.run('item.delete', { itemIds: [d] });
    expect(f.model.cabinets[c]!.boards.map((b) => b.gen)).toEqual(['plinth']);
    expect(slot(f, c)).toEqual([600, 862, 560]);
    expect(length(f, top)).toBe(2400);
    // Trouba do prázdného místa: zásuvka pod ní dostane úchytku, kterou měla myčka.
    const mark = f.editor.mark();
    put(f, 'oven', c);
    const pull = cabinetHandles(f.model.cabinets[c]!, f.model).find(
      (h) => h.frontId === board(f, c, 'front:1:0').id,
    );
    expect(pull?.typeId).toBeTruthy();
    f.editor.rollback(mark);
    f.run('appliance.restoreCabinet', { cabinetId: c });
    const [is, like] = [f.model.cabinets[c]!, f.model.cabinets[cabs[3]!]!];
    const dims = (x: typeof is) => x.boards.map((b) => [b.gen, b.length, b.width, b.x, b.y, b.z]).sort();
    expect(dims(is)).toEqual(dims(like));
    expect(is.corpus).toEqual({ ...like.corpus });
  });
});

describe('navrh-linka-spotrebice 3 a 7: pravidla kolem', () => {
  it('3: čelo myčky se otevře dolů, ne doleva', () => {
    const f = fixture();
    const c = row(f).cabs[2]!;
    put(f, 'dishwasher', c);
    const b = board(f, c, 'front:r:0');
    const mv = openMoves(f.model, f.model.cabinets[c]!).get(b.id)!;
    const top = mv({ x: 1500, y: 0, z: 862 });
    expect(top.z).toBeLessThan(200);
    expect(top.y).toBeLessThan(-700);
    expect(top.x).toBeCloseTo(1500, 3);
  });

  it('7.1: mezera vzadu a vůle nad myčkou jdou nastavit', () => {
    const f = fixture();
    const { cabs } = row(f);
    put(f, 'oven', cabs[0]!);
    f.run('cabinet.setCorpus', { cabinetId: cabs[0]!, backGap: 20 });
    expect(board(f, cabs[0]!, 'bottom').width).toBe(540);
    const d = put(f, 'dishwasher', cabs[2]!);
    f.run('cabinet.setCorpus', { cabinetId: cabs[2]!, bayClearance: 10 });
    expect(f.model.items[d]!.elevation).toBeCloseTo(37, 3);
  });

  it('7.4: mikrovlnka, kompakt, kávovar a zásuvka na ohřev dostanou niku stejně, bez hlášky', () => {
    for (const template of ['microwave', 'compactOven', 'coffeeMachine', 'warmingDrawer']) {
      const f = fixture();
      const c = row(f).cabs[0]!;
      const t = put(f, template, c);
      expect([template, facts(f, t).problems]).toEqual([template, []]);
      expect(board(f, c, 'back')).toBeUndefined();
    }
  });

  it('sokl průběžně i pod myčkou: společný sokl ji nepřeruší', () => {
    const f = fixture();
    const { id, cabs } = row(f);
    put(f, 'dishwasher', cabs[2]!);
    const [p] = f.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth' });
    const rails = f.model.cabinets[p!]!.boards.filter((b) => b.gen === 'shared:plinth');
    expect(rails.map((b) => b.length)).toEqual([2400]);
    expect(board(f, cabs[2]!, 'plinth')).toBeUndefined();
  });

  it('rebuild: false a zadaná přihrádka nechají vnitřek být; místo pro myčku nejde dělit', () => {
    const f = fixture();
    const { cabs } = row(f);
    const mount = { kind: 'slot', cabinetId: cabs[0]!, path: [1] };
    f.run('item.place', { template: 'oven', mount });
    expect(board(f, cabs[0]!, 'back')).toBeTruthy();
    f.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: cabs[3]!, rebuild: false } });
    expect(board(f, cabs[3]!, 'back')).toBeTruthy();
    put(f, 'dishwasher', cabs[2]!);
    const r = f.editor.execute('cabinet.splitSpace', { cabinetId: cabs[2]!, path: [], dir: 'cols' });
    expect(!r.ok && r.error.message).toContain('nemá vnitřek');
  });

  it('kontrola rozdílu: starší skříňka 636 bez soklu, kam myčka sedí, se neodmítne ani nepřestaví', () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
    const [c] = f.run('cabinet.create', { ...at, width: 636, height: 870, depth: 600, plinth: 0 });
    const boards = f.model.cabinets[c!]!.boards.length;
    const d = put(f, 'dishwasher', c!);
    const type = f.model.itemTypes[f.model.items[d]!.typeId]!;
    expect(f.model.cabinets[c!]!.corpus!.bay).toBeUndefined();
    expect(f.model.cabinets[c!]!.boards.length).toBe(boards + 1);
    f.run('item.delete', { itemIds: Object.keys(f.model.items) });
    expect(bayRefusal(f.model, type, c!)).toBeNull();
  });

  it('kontrola rozdílu: posuvné dveře trouba nesundá, zamčený bok zůstane a ztracený vnitřek se ohlásí', () => {
    const f = fixture();
    const { id, cabs } = row(f);
    const [a, b] = [cabs[0]!, cabs[3]!];
    f.run('assembly.setSize', { assemblyId: id, memberId: a, width: 800 });
    f.run('cabinet.setSliding', { cabinetId: a, sliding: { leaves: 2 } });
    put(f, 'oven', a);
    expect(f.model.cabinets[a]!.sliding).toBeTruthy();
    f.run('cabinet.setBoard', { cabinetId: b, boardId: board(f, b, 'side-l').id, locked: true });
    const mount = { kind: 'slot', cabinetId: b };
    const r = f.editor.execute('item.place', { template: 'oven', mount });
    expect(r.ok && r.notes?.join()).toContain('Vnitřek skříňky');
    expect(board(f, b, 'side-l').locked).toBe(true);
  });

  it('kontrola rozdílu: myčka v otočeném rameni linky hlásí volný konec bez tlačítka na cizí konec', () => {
    const f = fixture();
    const { id, cabs, top } = row(f);
    const [side] = f.run('cabinet.createFromTemplate', {
      ...{ template: 'kitchen-base', storeyId: f.storeyId, point: { x: 3000, y: -100 }, angle: 270 },
      ...{ width: 600, depth: 578, height: 862 },
    });
    f.run('worktop.delete', { worktopIds: [top] });
    f.run('assembly.addMember', { assemblyId: id, memberIds: [side!] });
    f.run('worktop.create', { cabinetIds: [...cabs, side!] });
    const found = facts(f, put(f, 'dishwasher', side!)).problems.filter((p) => p.message.includes('konci'));
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((p) => !p.fix)).toBe(true);
  });

  it('kontrola rozdílu: po troubě sahá čelo zase k polici; bez přizpůsobení se čelo nezkrátí', () => {
    const f = fixture();
    const { cabs } = row(f);
    const t = put(f, 'oven', cabs[0]!);
    f.run('item.update', { itemId: t, mount: { kind: 'free' } });
    expect(board(f, cabs[0]!, 'front:1:0').width).toBe(154);
    const mount = { kind: 'slot', cabinetId: cabs[0]!, path: [0] };
    f.run('item.update', { itemId: t, mount });
    expect(board(f, cabs[0]!, 'front:1:0').width).toBe(154);
    f.run('item.update', { itemId: t, mount: { ...mount, rebuild: true } });
    expect(board(f, cabs[0]!, 'front:1:0').width).toBe(151);
  });

  it('kontrola rozdílu: prázdné místo nad společným soklem je v půdorysu vidět', () => {
    const f = fixture();
    const { id, cabs, top } = row(f);
    const d = put(f, 'dishwasher', cabs[2]!);
    f.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth' });
    f.run('item.delete', { itemIds: [d] });
    f.run('worktop.delete', { worktopIds: [top] });
    expect(f.model.cabinets[cabs[2]!]!.boards).toEqual([]);
    const drawn = drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === cabs[2]);
    expect(drawn.length).toBeGreaterThan(0);
  });
});
