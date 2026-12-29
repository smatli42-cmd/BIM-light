// Typ střešního okna jde jen do střechy (Rozhodl Code 48, připomínka uživatele 2026-12-12 „střešní okna jdou
// vložit jen do stěny“): window.place ani záměna typu okna ve stěně ho nepřijmou – z každé cesty (nástroj
// Okno, info box, AI). Do střechy ho vloží roofWindow.place.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, room } from '../../testing/fixture.ts';
import { windowTypeInstanceIds } from '../../window/describe.ts';

const N = 'STAV-okna-dvere RC 48';

function setup() {
  const f = fixture();
  const walls = room(f, 6000, 4000);
  const roofTypeId = Object.values(f.model.roofTypes)[0]?.id;
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: roofTypeId,
    rect: { a: vec(0, 0), b: vec(6000, 4000) },
    shape: 'gable',
    slope: 40,
  });
  const [, typeId] = f.run('roofWindow.place', {
    roofId,
    point: vec(3000, 1000),
    template: 'stresni-kyvne-78x118',
  });
  const fails = (name: string, params: unknown) => {
    const r = f.editor.execute(name, params);
    return r.ok ? null : r.error.message;
  };
  return { f, walls, typeId: typeId as string, fails };
}

describe(`${N}: střešní typ jen do střechy`, () => {
  it(`${N}: window.place odmítne typ střešního okna a řekne, kam patří`, () => {
    const { f, walls, typeId, fails } = setup();
    const before = Object.keys(f.model.openings).length;
    expect(fails('window.place', { wallId: walls[1], typeId, center: vec(3000, 4000) })).toMatch(
      /jen do střechy/,
    );
    expect(Object.keys(f.model.openings)).toHaveLength(before);
  });

  it(`${N}: záměna typu okna ve stěně (opening.setFill) střešní typ nepřijme`, () => {
    const { f, walls, typeId, fails } = setup();
    const [o] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', center: vec(3000, 4000) });
    expect(fails('opening.setFill', { openingIds: [o], typeId })).toMatch(/jen do střechy/);
    expect(f.model.windowTypes[f.model.openings[o as string]?.fill?.typeId ?? '']?.roof).toBeUndefined();
  });

  it(`${N}: roofWindow.place typ přijme – okno je ve střeše`, () => {
    const { f, typeId } = setup();
    const roofWins = Object.values(f.model.slabOpenings).filter((o) => o.fill?.typeId === typeId);
    expect(roofWins).toHaveLength(1);
    expect(roofWins[0]?.roofPlace).toBeTruthy();
  });

  it(`${N}: instance typu = i střešní okna (editor typů: počet, Vybrat instance, Smazat typ)`, () => {
    const { f, typeId, fails } = setup();
    const ids = windowTypeInstanceIds(f.model, typeId);
    expect(ids).toHaveLength(1);
    expect(f.model.slabOpenings[ids[0] as string]?.roofPlace).toBeTruthy();
    expect(fails('windowType.delete', { typeId })).toMatch(/instanc/);
  });

  it(`${N}: povolený sklon je 0–90° a nejmenší není větší než největší (kontrola editorů 2026-12-29)`, () => {
    const { f, typeId, fails } = setup();
    expect(fails('windowType.update', { typeId, roof: { slopeMax: 100 } })).toMatch(/90/);
    expect(fails('windowType.update', { typeId, roof: { slopeMin: 80, slopeMax: 30 } })).toMatch(
      /Nejmenší sklon/,
    );
    f.run('windowType.update', { typeId, roof: { slopeMin: 20, slopeMax: 85 } });
    expect(f.model.windowTypes[typeId]?.roof).toMatchObject({ slopeMin: 20, slopeMax: 85 });
  });
});
