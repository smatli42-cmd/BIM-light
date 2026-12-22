// Sokl na nožkách v sestavě (navrh-nozky 3.5, akceptační list 5–7): jedna lišta přes řadu 50 mm za čely,
// běžné metry a klipy, přerušení u myčky, druh soklu celé sestavy jedním krokem Zpět, kontrola nožek.
import { describe, expect, it } from 'vitest';
import { cabinetFittings } from '../cabinet/handles.ts';
import { cabinetLegs } from '../cabinet/legs.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { assemblyView } from './assembly-view.ts';
import { plinthFindings, railMeters } from './plinth-legs.ts';
import { dragPlinthSetback } from './shared-setback.ts';

const P = 'navrh-nozky 4';

function row(style = 'legs', plinths = [100, 100, 100, 100]) {
  const f = fixture();
  const ids = plinths.map(
    (plinth, i) =>
      f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: vec(i * 600, 0), width: 600, height: 820, depth: 560 },
        ...{ plinth, doors: 1, plinthStyle: style },
      })[0] as string,
  );
  const [aid] = f.run('assembly.create', { memberIds: ids });
  const [sid] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth', returns: 'none' });
  const cab = (id: string) => f.model.cabinets[id] as Cabinet;
  const sokl = () => cab(sid as string);
  /** Líc soklu za lícem čel (čela mají y = 0, natočení 0). */
  const face = () => sokl().position.y - cab(ids[0] as string).position.y;
  return { f, ids, aid: aid as string, sid: sid as string, cab, sokl, face };
}

describe('sokl na nožkách v sestavě', () => {
  it(`${P} / 5: 4 skříně 2400 → jedna lišta 2400 × 100 × 16, 50 za čely, „Soklová lišta 2,40 bm“, 16 nožek, 3 klipy`, () => {
    const r = row();
    expect(r.sokl().boards.map((b) => [b.length, b.width, b.thickness])).toEqual([[2400, 100, 16]]);
    expect(r.face()).toBeCloseTo(50, 3);
    expect(railMeters(r.f.model, r.sokl())).toBe('Soklová lišta 2,40 bm');
    const legs = r.ids.reduce((n, id) => n + (cabinetLegs(r.cab(id))?.points.length ?? 0), 0);
    expect(legs).toBe(16);
    const clips = (c: Cabinet) =>
      cabinetFittings(c, r.f.model).find((x) => x.kind === 'plinthClip')?.count ?? 0;
    expect(clips(r.sokl())).toBe(3);
    expect(clips(r.cab(r.ids[0] as string))).toBe(0);
  });

  it(`${P} / 6: myčka bez soklu v řadě → lišta přerušená v její šířce, dva díly; vyjmutá myčka ji spojí`, () => {
    const r = row('legs', [100, 0, 100, 100]);
    expect(r.sokl().boards).toHaveLength(1);
    const [item] = r.f.run('item.place', {
      template: 'dishwasher',
      mount: { kind: 'slot', cabinetId: r.ids[1], path: [] },
    });
    expect(r.sokl().boards.map((b) => [b.x, b.length])).toEqual([
      [0, 600],
      [1200, 1200],
    ]);
    expect(r.face()).toBeCloseTo(50, 3);
    r.f.run('item.delete', { itemIds: [item] });
    expect(r.sokl().boards).toHaveLength(1);
  });

  it(`${P} / 7: assembly.setPlinthStyle legs 120 přepne celou sestavu jedním příkazem, ruční zapuštění ustoupí`, () => {
    const r = row('recessed');
    expect(r.face()).toBeCloseTo(18, 3);
    r.f.run('assembly.updateSharedPart', { id: r.sid, overhang: 0, height: 80 });
    r.f.run('assembly.setPlinthStyle', { id: r.aid, style: 'legs', height: 120 });
    for (const id of r.ids) {
      expect(r.cab(id).corpus).toMatchObject({ plinthStyle: 'legs', plinth: 120, height: 820 });
      expect(cabinetLegs(r.cab(id))?.points).toHaveLength(4);
    }
    expect(r.sokl().boards[0]?.width).toBe(120);
    expect(r.face()).toBeCloseTo(50, 3);
    // Jeden krok Zpět vrátí všechny kusy i společný sokl.
    r.f.editor.undo();
    const back = r.ids.map((id) => r.cab(id).corpus!);
    expect(back.map((k) => [k.plinthStyle ?? 'recessed', k.plinth])).toEqual(
      r.ids.map(() => ['recessed', 100]),
    );
    expect(r.sokl().boards[0]?.width).toBe(80);
  });

  it(`${P} / 7: nožka před společnou lištou → nález s opravou, oprava ho odstraní`, () => {
    const r = row();
    const id = r.ids[0] as string;
    expect(plinthFindings(r.f.model, r.cab(id))).toEqual([]);
    r.f.run('assembly.updateSharedPart', { id: r.sid, overhang: 80 });
    const [w] = plinthFindings(r.f.model, r.cab(id));
    expect(w?.code).toBe('leg-before-plinth');
    r.f.run(w!.fix!.command, w!.fix!.params);
    expect(plinthFindings(r.f.model, r.cab(id))).toEqual([]);
  });

  it('navrh-nozky 3.5: různé výšky soklu v řadě → nález s opravou „sjednotit“ podle prvního kusu', () => {
    const r = row('legs', [100, 100, 120, 100]);
    const w = plinthFindings(r.f.model, r.cab(r.ids[2] as string)).find((x) => x.code === 'plinth-heights');
    r.f.run(w!.fix!.command, w!.fix!.params);
    expect(r.ids.map((id) => r.cab(id).corpus?.plinth)).toEqual([100, 100, 100, 100]);
  });

  it(`${P} / 8 (S6): společný sokl – zapuštěný v líci korpusu, předsazený v líci čel`, () => {
    expect(row('recessed').face()).toBeCloseTo(18, 3);
    expect(row('flush').face()).toBeCloseTo(0, 3);
  });

  it('navrh-nozky 3.7: tah zapuštění se přichytí 50 mm za líc čel', () => {
    const r = row();
    expect(dragPlinthSetback(r.f.model, r.sid, 47, { tol: 5 })?.snap?.label).toBe('50 mm za lícem čel');
  });

  it(`${P} / 5: editor sestavy dostane nožky kusů ve své soustavě (řez a volné místo bez lišty)`, () => {
    const r = row();
    const v = assemblyView(r.f.model, r.f.model.furnitureAssemblies[r.aid]!);
    const [first, second] = v.pieces;
    expect(first?.legs).toHaveLength(4);
    expect(second?.legs[0]).toMatchObject({ x0: 630, x1: 670, z0: 0, z1: 100 });
    expect(v.pieces.find((q) => q.shared)?.legs).toEqual([]);
  });

  it('navrh-nozky 3.5: výška společné lišty podle prvního kusu; setPlinthStyle nevrací hlášky z mezistavů', () => {
    const r = row('legs', [100, 100, 150, 100]);
    expect(r.sokl().boards[0]?.width).toBe(100);
    const res = r.f.editor.execute('assembly.setPlinthStyle', { id: r.aid, height: 120 });
    expect(res.ok && (res.notes ?? [])).toEqual([]);
  });

  it('navrh-nozky S10: zamčená lišta zůstane celá, vložená myčka přes ni nepřidá druhý díl', () => {
    const r = row('legs', [100, 0, 100, 100]);
    const boardId = r.sokl().boards[0]!.id;
    r.f.run('cabinet.setBoard', { cabinetId: r.sid, boardId, locked: true });
    const mount = { kind: 'slot', cabinetId: r.ids[1], path: [] };
    r.f.run('item.place', { template: 'dishwasher', mount });
    expect(r.sokl().boards.map((b) => b.length)).toEqual([2400]);
  });
});
