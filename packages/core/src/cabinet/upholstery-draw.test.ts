// Čalounění v kresbě (docs/STAV-calouneni.md 5): v pohledu švy a knoflíky, v řezu podklad, pěna a potah, hrubá
// podrobnost jen obrys, půdorys ze skutečného tvaru; výkres i výkaz ho znají.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { cabinetSectionCut, cabinetSectionProjection, sectionCabinets } from './section.ts';
import type { Cabinet } from './types.ts';

const P = 'STAV-calouneni 5';
type Detail = 'coarse' | 'medium' | 'fine';

/** Skříň 800 × 700 × 400 s kosočtverci na dvířkách a kanály nahoře, řezy zepředu a středem. */
function scene() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.create', { ...at, width: 800, height: 700, depth: 400, doors: 1 });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const add = (host: string, p: object) =>
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'upholstery', host, ...p });
  const flat = c()
    .boards.filter((b) => b.orientation === 'flat')
    .sort((a, b) => b.z - a.z)[0]!;
  const part = (template: string) => ({ part: { template }, params: { podklad: 12 } });
  add(c().boards.find((b) => b.role === 'door')!.id, part('upholstery-diamonds'));
  add(flat.id, part('upholstery-channels-v'));
  const cut = (start: Vec2, end: Vec2, kind: string) =>
    f.run('section.create', { start, end, direction: 'left', kind })[0] as string;
  const front = cut(vec(-500, -800), vec(1300, -800), 'elevation');
  const through = cut(vec(390, 1200), vec(390, -1200), 'section');
  const at_ = (detail: Detail): Model => {
    const set = <T extends { local?: object }>(v: T) => ({ ...v, local: { ...v.local, detail } });
    const all = <T extends { local?: object }>(r: Readonly<Record<string, T>>) =>
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, set(v)]));
    return { ...f.model, sections: all(f.model.sections), views: all(f.model.views) } as Model;
  };
  return { f, id: id as string, c, front, through, at: at_ };
}
/** Grafika skříně stejnou cestou jako kresba řezu. */
const gx = (m: Model, s: Section) => sectionCabinets(m, s)[0]?.g;
const own = (ps: readonly Primitive[], id: string, role = 'vlastní díl') =>
  ps.filter((p) => p.source.elementId === id && p.source.role.startsWith(role));

describe(`${P}: kresba čalounění`, () => {
  it(`${P}: v pohledu jsou švy a knoflíky, v hrubé podrobnosti jen obrys pole`, () => {
    const s = scene();
    const look = (detail: Detail) => {
      const m = s.at(detail);
      const sec = m.sections[s.front]!;
      const frame = effectiveFrame(m.sectionPresets, sec);
      const all = cabinetSectionProjection(m, s.c(), frame, sec, gx(m, sec)) as {
        marks?: readonly unknown[];
      }[];
      return { n: all.length, marks: all.flatMap((x) => x.marks ?? []).length };
    };
    const [coarse, medium, fine] = [look('coarse'), look('medium'), look('fine')];
    expect(coarse.marks).toBe(0);
    expect(medium.marks).toBeGreaterThan(20);
    expect(fine).toEqual(medium);
    // Potah a knoflíky dvířek, potah sedáku; pěna a podklad jsou schované.
    expect(medium.n).toBeGreaterThan(coarse.n);
  });

  it(`${P}: řez má podklad, pěnu a potah každý se svým materiálem, hrubá podrobnost jednu plochu`, () => {
    const s = scene();
    const names = (detail: Detail) => {
      const m = s.at(detail);
      const sec = m.sections[s.through]!;
      const frame = effectiveFrame(m.sectionPresets, sec);
      return cabinetSectionCut(m, s.c(), frame, sec, gx(m, sec))
        .map((p) => m.materials[p.materialId]?.name ?? '')
        .filter((n) => /Pěna|Překližka|Látka/.test(n));
    };
    expect(new Set(names('fine'))).toEqual(new Set(['Pěna PUR čalounická', 'Překližka', 'Látka potahová']));
    expect(names('coarse')).toEqual(['Pěna PUR čalounická', 'Pěna PUR čalounická']);
    expect(drawSection(s.at('fine'), s.through).primitives.length).toBeGreaterThan(20);
  });

  it(`${P}: půdorys kreslí švy sedáku jen v jemné podrobnosti, jinak obrys`, () => {
    const s = scene();
    const lines = (detail: Detail) => own(drawView(s.at(detail), s.f.viewId).primitives, s.id).length;
    expect(lines('coarse')).toBe(2);
    expect(lines('medium')).toBe(2);
    expect(lines('fine')).toBeGreaterThan(8);
  });

  it('STAV-calouneni 6: výkaz dílců má čalounění ve vlastní skupině s plochou potahu', () => {
    const s = scene();
    const [sid] = s.f.run('schedule.create', { source: 'cabinet-parts', name: 'Dílce' });
    const rows = computeSchedule(s.f.model, s.f.model.schedules[sid!]!).rows;
    const mine = rows.filter((r) => String(r.cells.name).startsWith('Čalounění'));
    expect(mine).toHaveLength(2);
    expect(mine.map((r) => r.cells.group)).toEqual(['8 čalounění', '8 čalounění']);
    expect(mine.every((r) => parseFloat(String(r.cells.area).replace(',', '.')) > 0.2)).toBe(true);
  });
});
