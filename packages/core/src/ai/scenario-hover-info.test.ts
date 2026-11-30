// AI scénář karty prvku (připomínka uživatele 2026-11-30, koncepce rozhraní 2 I): po najetí myší se ukáže
// informační okno o každém prvku – okno, dveře, trám, elektro, stěna, deska; AI vidí totéž dotazem
// `element.info` (základy 6, 15).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Info {
  kind: string;
  status: string;
  storeyName: string;
  [k: string]: unknown;
}

describe('AI scénář: karta prvku při najetí myší', () => {
  it('připomínky UI 2026-11-30 / 1: okno, dveře, trám a elektro mají kartu s rozměry, typem, podlažím a stavem', () => {
    const c = start();
    const walls = room(c);
    const info = (id: string) => c.ai.call<Info>('element.info', { elementId: id });

    const [win] = c.ai.call<string[]>('window.place', {
      wallId: must(walls[1]),
      template: 'okno-1k',
      center: { x: 3000, y: 4000 },
    });
    expect(info(must(win))).toMatchObject({
      kind: 'window',
      windowKind: 'window',
      mark: 'O1',
      width: 900,
      sill: 900,
      operation: '1 pole: otvíravě-sklopné',
      storeyName: '1.NP',
      status: 'new',
    });

    const [door] = c.ai.call<string[]>('window.place', {
      wallId: must(walls[0]),
      template: 'dvere-1k',
      center: { x: 0, y: 2000 },
    });
    const d = info(must(door));
    expect(d).toMatchObject({ kind: 'window', windowKind: 'door', mark: 'D1' });
    expect(d.height).toBeGreaterThan(1900);

    const [beam] = c.ai.call<string[]>('beam.create', {
      storeyId: c.storeyId,
      status: 'existing',
      role: 'rafter',
      start: { x: 0, y: 0, z: 800 },
      end: { x: 0, y: 4000, z: 4800 },
    });
    expect(info(must(beam))).toMatchObject({
      kind: 'beam',
      roleName: 'Krokev',
      profile: '80/160',
      length: 5656.9,
      slope: 45,
      status: 'existing',
    });

    const wall = info(must(walls[0]));
    expect(wall).toMatchObject({ kind: 'wall', status: 'new', storeyName: '1.NP' });
  });

  it('připomínky UI 2026-11-30 / 1: elektro prvek má kartu s typem, značkou a výškou', () => {
    const c = start();
    const [left] = room(c);
    const types = c.ai.call<{ id: string; name: string }[]>('electroType.list');
    const typeId = must(types.find((t) => t.name === 'Dvojzásuvka')).id;
    const [el] = c.ai.call<string[]>('electro.create', {
      typeId,
      wallId: left,
      point: { x: 100, y: 1000 },
      height: 1150,
      mark: 'Z1',
    });
    expect(c.ai.call<Info>('element.info', { elementId: must(el) })).toMatchObject({
      kind: 'electro',
      typeName: 'Dvojzásuvka',
      mark: 'Z1',
      height: 1150,
      groupName: 'Silnoproud',
    });
  });
});
