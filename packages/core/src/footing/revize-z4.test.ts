// Kontrola rozdílu základů Z4 (2026-12-25): značky po osamostatnění, otočení, zkrácení a sloučení, typy a označení
// popisek základů, vrácení poznámek jedním krokem.
import { describe, expect, it } from 'vitest';
import { isFootingLabel } from './label-place.ts';
import type { Id } from '../ids/index.ts';
import { spotTarget, type FootingSpot } from '../label/types.ts';
import { drawnFoundation } from '../testing/drawn-foundation.ts';
import { earthStripOf } from './earth.ts';
import { foldedDrawings } from './folded.ts';
import { solvedFooting } from './foundation.ts';

const N = 'navrh-zaklady Z4 / revize';

function house() {
  const h = drawnFoundation();
  const solved = (id: Id) => solvedFooting(h.model, id)!;
  const wallOf = (id: Id) => solved(id).wall!.id;
  const labelsOf = (id: Id) =>
    Object.values(h.model.drafts).flatMap((d) =>
      isFootingLabel(d) && d.shape.kind === 'label' && d.shape.link?.elementId === id ? [d] : [],
    );
  const linkOf = (id: Id) => {
    const s = h.model.drafts[id]?.shape;
    return s?.kind === 'label' ? s.link : undefined;
  };
  return Object.assign(h, { solved, wallOf, labelsOf, linkOf });
}

describe(N, () => {
  it(`${N}: osamostatněný pas jen se sklopeným řezem a vývody je nechá na místě`, () => {
    const h = house();
    h.run('footing.addFoldedSection', { footingId: h.south, at: 4000 });
    const marks = () => [
      ...foldedDrawings(h.model, h.solved(h.south)).map((x) => x.at),
      ...earthStripOf(h.model, h.solved(h.south))!.outlets,
    ];
    const before = marks();
    h.run('footing.update', { footingIds: [h.south], followWall: false });
    expect(h.solved(h.south).wall).toBeFalsy();
    marks().forEach((p, i) => {
      expect(Math.abs(p.x - before[i]!.x)).toBeLessThan(1);
      expect(Math.abs(p.y - before[i]!.y)).toBeLessThan(1);
    });
  });

  it(`${N}: řez a vývod za koncem zkráceného pasu se nekreslí a po prodloužení se vrátí`, () => {
    const h = house();
    h.run('footing.addFoldedSection', { footingId: h.south, at: 9000 });
    const f = h.model.footings[h.south]!;
    const far = {
      ...h.solved(h.south),
      footing: { ...f, foldedSections: [{ id: 'x', at: 99000 }], earthOutlets: [300, 99000] },
    };
    expect(foldedDrawings(h.model, far)).toEqual([]);
    expect(earthStripOf(h.model, far)!.outlets).toHaveLength(1);
    expect(foldedDrawings(h.model, h.solved(h.south))).toHaveLength(1);
  });

  it(`${N}: posunuté poznámky se se stěnami otočí a zrcadlí, vrátí je jeden krok Zpět`, () => {
    const h = house();
    h.run('footing.addOpening', { footingId: h.north, at: 6000, width: 250, height: 250, bottom: -1150 });
    const [o] = h.model.footings[h.north]!.openings!;
    const note = () => h.model.footings[h.north]!.openings![0]!.noteOffset;
    h.run('footing.setNoteOffset', { footingId: h.north, openingId: o!.id, offset: { x: 400, y: 100 } });
    h.run('footing.setNoteOffset', { footingId: h.north, offset: { x: 10, y: 20 } });
    const wallIds = [h.north, h.east, h.south, h.west, h.middle].map(h.wallOf);
    h.run('selection.transform', { wallIds, rotate: { center: { x: 0, y: 0 }, angleDeg: 180 } });
    expect(note()!.x).toBeCloseTo(-400, 3);
    expect(note()!.y).toBeCloseTo(-100, 3);
    h.run('footing.resetNotes', { footingId: h.north });
    expect(note()).toBeUndefined();
    expect(h.model.footings[h.north]!.noteOffset).toBeUndefined();
    h.editor.undo();
    expect(note()).toBeDefined();
    expect(h.model.footings[h.north]!.noteOffset).toBeDefined();
  });

  it(`${N}: nový typ z popisky dostane jen ona, ne ostatní popisky základu`, () => {
    const h = house();
    h.annotate(['labels']);
    const text = Object.values(h.model.drafts).find((d) => h.linkOf(d.id)?.spot === 'footing')!;
    const id = h.linkOf(text.id)!.elementId;
    expect(h.labelsOf(id).length).toBeGreaterThan(1);
    const [copy] = h.run('labelType.duplicate', { typeId: 'label-footing-text', labelIds: [text.id] });
    expect(
      h
        .labelsOf(id)
        .filter((d) => h.linkOf(d.id)?.typeId === copy)
        .map((d) => d.id),
    ).toEqual([text.id]);
  });

  it(`${N}: kopie výšek a pásku je po nastavení výchozí na svém místě, popis se nezmění`, () => {
    const h = house();
    for (const [from, spot] of [
      ['label-footing-level', 'footing.level'],
      ['label-footing-earth', 'footing.earth'],
      ['label-footing-text', 'footing'],
    ] as const satisfies readonly (readonly [string, FootingSpot])[]) {
      expect(spotTarget(spot)).toBe('footing');
      const was = h.model.display.labelDefaults ?? {};
      const [typeId] = h.run('labelType.duplicate', { typeId: from });
      h.run('labelType.setDefault', { typeId });
      expect(h.model.display.labelDefaults).toEqual({ ...was, [spot]: typeId });
    }
  });

  it(`${N}: přepis označení v popisce změní značku typu základu`, () => {
    const h = house();
    h.annotate(['labels']);
    const text = Object.values(h.model.drafts).find((d) => h.linkOf(d.id)?.spot === 'footing')!;
    h.run('label.setMark', { labelId: text.id, mark: 'ZP1' });
    const { typeId } = h.model.footings[h.linkOf(text.id)!.elementId]!;
    expect(h.model.footingTypes[typeId]!.mark).toBe('ZP1');
  });

  it(`${N}: úprava vazby popisky přes draft.update udrží místo na základu`, () => {
    const h = house();
    h.annotate(['labels']);
    const text = Object.values(h.model.drafts).find((d) => h.linkOf(d.id)?.spot === 'footing.level')!;
    const link = h.linkOf(text.id)!;
    h.run('draft.update', { draftIds: [text.id], link: { ...link } });
    expect(h.linkOf(text.id)).toEqual(link);
    h.run('draft.update', { draftIds: [text.id], link: { elementId: link.elementId } });
    expect(h.linkOf(text.id)?.spot).toBe('footing.level');
  });
});
