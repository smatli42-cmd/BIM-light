// Rychlé skládání (pokyn uživatele 2026-12-27) nesmí nic tiše zahodit: zámek, ruční tvar, obsah ubrané přihrádky,
// smazané police (nálezy kontroly rozdílu).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { fixture } from '../testing/fixture.ts';
import type { StepKind } from './inside-step.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

const P = 'pokyn uživatele 2026-12-27 / rychlé skládání';

function cabinet(panel: object) {
  const f = fixture();
  const cabinetId = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1836, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0 },
  })[0] as string;
  f.run('cabinet.setSpace', { cabinetId, path: [], ...panel });
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const tryStep = (kind: StepKind, remove = false, paths: GridPath[] = [[]]) => {
    const r = f.editor.execute('cabinet.stepInside', { cabinetId, kind, paths, ...(remove && { remove }) });
    return r.ok ? '' : r.error.message;
  };
  const by = (role: string) => c().boards.filter((b) => b.role === role);
  const panels = () => laidSpaces(c()).spaces.map((s) => s.panel);
  return { f, cabinetId, c, tryStep, by, panels };
}

describe(`${P}: nic se tiše neztratí`, () => {
  it(`${P} 8: zamčenou polici klik neposune ani neubere, řekne proč`, () => {
    const s = cabinet({ shelves: 2 });
    const id = s.by('shelfAdjustable')[1]?.id;
    s.f.run('cabinet.setBoard', { cabinetId: s.cabinetId, boardId: id, locked: true });
    const was = s.c();
    for (const kind of ['shelf', 'pullout'] as const) expect(s.tryStep(kind)).toContain('zamčená');
    expect(s.tryStep('shelf', true)).toContain('zamčená');
    expect(s.c()).toBe(was);
  });

  it(`${P} 8: posunutá příčka se srovná, příčka s ručně změněným tvarem zůstane a program řekne proč`, () => {
    const s = cabinet({});
    s.tryStep('divider');
    const bar = () => s.c().boards.find((b) => b.gen === 'bar:r:0');
    s.f.run('cabinet.setBoard', { cabinetId: s.cabinetId, boardId: bar()?.id, x: 500 });
    expect(bar()?.locked).toBe(true);
    expect(s.tryStep('divider')).toBe('');
    expect(new Set(laidSpaces(s.c()).spaces.map((x) => Math.round(x.rect.x1 - x.rect.x0))).size).toBe(1);
    s.f.run('cabinet.setBoard', { cabinetId: s.cabinetId, boardId: bar()?.id, width: 1500 });
    const was = s.c();
    expect(s.tryStep('divider')).toContain('upraveným tvarem');
    expect(s.c()).toBe(was);
  });

  it(`${P} 4: ubraná pevná police nechá police a tyče obou přihrádek`, () => {
    const s = cabinet({ shelves: 3 });
    s.tryStep('fixedShelf');
    // Pevná žádnou nastavitelnou nenahradí: po ubrání by jedna chyběla (nález koordinátora 2026-12-27).
    expect(s.panels().map((x) => x.shelves)).toEqual([2, 1]);
    s.tryStep('rail', false, [[1]]);
    const z = s.panels()[1]?.rails?.[0];
    expect(z).toBeDefined();
    s.tryStep('fixedShelf', true);
    expect(s.panels().map((x) => [x.shelves, x.rails?.length])).toEqual([[3, 1]]);
    expect(s.panels()[0]?.rails?.[0]?.z).toBeLessThan(1200);
  });

  it(`${P} 6: Rozdělit jen dvířka a zpět nechá počet zásuvek`, () => {
    const s = cabinet({ front: 'drawers', drawers: 4 });
    s.tryStep('frontSplit');
    expect(s.panels().map((x) => x.drawers)).toEqual([2, 2]);
    s.tryStep('frontSplit', true);
    expect(s.panels().map((x) => x.drawers)).toEqual([4]);
    expect(s.by('drawerFront')).toHaveLength(4);
  });

  it(`${P} 3: po ručně smazané polici klik přidá právě jednu`, () => {
    const s = cabinet({ shelves: 3 });
    const id = s.by('shelfAdjustable')[1]?.id;
    s.f.run('cabinet.deleteBoards', { cabinetId: s.cabinetId, boardIds: [id] });
    expect(s.by('shelfAdjustable')).toHaveLength(2);
    s.tryStep('shelf');
    expect(s.by('shelfAdjustable')).toHaveLength(3);
    s.tryStep('shelf', true);
    expect(s.by('shelfAdjustable')).toHaveLength(2);
  });

  it(`${P} 9: čelo nezávislé na přihrádkách příkaz nerozdělí naoko, řekne proč`, () => {
    const s = cabinet({ front: 'door' });
    s.f.run('cabinet.setFrontsIndependent', { cabinetId: s.cabinetId, on: true });
    expect(s.tryStep('frontSplit')).toContain('nezávislá');
  });
});
