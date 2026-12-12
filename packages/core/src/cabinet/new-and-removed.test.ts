// Nová skříň od nuly a trvalé mazání dílců (připomínky uživatele 2026-12-11 – 1, 3): skříň v prázdném
// projektu s tloušťkou desek a bez zad; smazaný dílec zůstane smazaný i po dělení a sloučení přihrádky
// (ruční úprava se zámkem, základ 16), obnovit jde jen výslovně.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (skříně 2026-12-11)';

function cab(extra: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80 },
    ...extra,
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const role = (r: string) => c().boards.filter((b) => b.role === r);
  return { f, id: id as string, c, role };
}

describe('nová skříň od nuly a trvalé mazání dílců', () => {
  it(`${P} 1: nová skříň s tloušťkou desek 25 a bez zad`, () => {
    const { c, role, f, id } = cab({ thickness: 25, back: false });
    expect(role('carcass').every((b) => b.thickness === 25)).toBe(true);
    expect(role('back')).toHaveLength(0);
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    expect(role('back')).toHaveLength(0);
    expect(role('shelfFixed').concat(role('carcass')).length).toBeGreaterThan(4);
    expect(c().boards.length).toBeGreaterThan(0);
  });

  it(`${P} 3: smazaná dvířka po rozdělení přihrádky nevzniknou znovu`, () => {
    const { f, id, role } = cab({ doors: 1 });
    expect(role('door')).toHaveLength(1);
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: role('door').map((b) => b.id) });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    expect(role('door')).toHaveLength(0);
    f.run('cabinet.splitSpace', { cabinetId: id, path: [0], dir: 'rows' });
    expect(role('door')).toHaveLength(0);
    f.run('cabinet.mergeSpace', { cabinetId: id, path: [0, 0] });
    expect(role('door')).toHaveLength(0);
    // Přidaná police smazaná dvířka nevrátí; nové čelo přihrádky ano (výslovná volba).
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], shelves: 2 });
    expect(role('door')).toHaveLength(0);
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door' });
    expect(role('door')).toHaveLength(1);
  });

  it(`${P} 3: smazaný sokl a záda zůstanou smazané po změně korpusu; Obnovit smazané dílce je vrátí`, () => {
    const { f, id, role, c } = cab();
    const del = (r: string) =>
      f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: role(r).map((b) => b.id) });
    del('plinth');
    del('back');
    f.run('cabinet.setCorpus', { cabinetId: id, width: 900 });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows' });
    expect(role('plinth')).toHaveLength(0);
    expect(role('back')).toHaveLength(0);
    f.run('cabinet.restoreBoards', { cabinetId: id });
    expect(role('plinth')).toHaveLength(1);
    expect(role('back').length).toBeGreaterThan(0);
    expect(c().removed ?? []).toEqual([]);
  });

  it(`${P} 3 / kontrola: smazané třetí čelo zásuvky se po rozdělení nevrátí`, () => {
    const { f, id, role } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 4 });
    const fronts = () => role('drawerFront').sort((a, b) => a.z - b.z);
    const third = fronts()[2]!;
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [third.id] });
    expect(fronts()).toHaveLength(3);
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    expect(fronts().length).toBe(6);
  });

  it(`${P} 3 / kontrola: sloučení vezme smazané dílce jen z první přihrádky (nová dvířka v ní zůstanou)`, () => {
    const { f, id, role } = cab({ doors: 1 });
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: role('door').map((b) => b.id) });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door' });
    expect(role('door')).toHaveLength(1);
    f.run('cabinet.mergeSpace', { cabinetId: id, path: [0] });
    expect(role('door')).toHaveLength(1);
  });
});
