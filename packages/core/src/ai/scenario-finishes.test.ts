// AI scénář: skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08, základy 6, 8, 15). AI zjistí, že je
// omítka a dlažba zadaná dvakrát, opraví to (malba místo omítky, podlaha s nášlapnou vrstvou), doplní kód
// odstínu a přečte výpis povrchových úprav – jen JSON voláními, stejně jako info box a okno typů.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Warning {
  code: string;
  roomId: string;
  wallId?: string;
  message: string;
}
interface Row {
  kind: string;
  cells: Record<string, string | number>;
}

describe('AI scénář: skladba × úprava povrchu', () => {
  it('STAV-povrchy / skladba × úprava 2–5: upozornění, oprava, kód odstínu a výpis povrchových úprav', () => {
    const c = start();
    const types = c.ai.call<{ id: string; name: string }[]>('wallType.list');
    const typeId = must(types.find((t) => t.name === 'Nosná zeď 330')).id;
    c.ai.call('wall.rectangle', { storeyId: c.storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 4000, y: 3000 } });
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 2000, y: 1500 },
      name: 'Koupelna',
    });
    c.ai.call('covering.assign', { roomId, place: 'walls', typeId: 'cov-plaster' });
    c.ai.call('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
    const slabTypes = c.ai.call<{ id: string; name: string }[]>('slabType.list');
    const floorType = must(slabTypes.find((t) => t.name === 'Podlaha anhydrit 150')).id;
    const [slabId] = c.ai.call<string[]>('slab.create', { storeyId: c.storeyId, typeId: floorType, roomId });

    const warnings = c.ai.call<Warning[]>('covering.finishCheck', { roomId });
    expect(warnings.filter((w) => w.code === 'plaster-twice')).toHaveLength(4);
    expect(warnings.map((w) => w.code)).toContain('floor-no-top');
    const room = c.ai.call<{ warnings: Warning[] }>('covering.room', { roomId });
    expect(room.warnings).toHaveLength(5);

    // Oprava: omítka je ve skladbě, na stěny jen malba; podlaha dostane nášlapnou vrstvu z dlažby.
    c.ai.call('covering.assign', { roomId, place: 'walls', typeId: 'cov-paint-white' });
    const [own] = c.ai.call<string[]>('slabType.duplicate', {
      typeId: floorType,
      name: 'Podlaha s dlažbou 160',
      ownComposition: true,
    });
    const mats = c.ai.call<{ id: string; name: string; category: string }[]>('material.list');
    const tile = must(mats.find((m) => m.name === 'Dlažba keramická šedá'));
    expect(tile.category).toBe('Povrchové úpravy');
    c.ai.call('slabType.addLayer', {
      typeId: own,
      layer: { materialId: tile.id, thickness: 10, function: 'finish' },
    });
    c.ai.call('slab.update', { slabIds: [slabId], typeId: own });
    expect(c.ai.call<Warning[]>('covering.finishCheck', {})).toEqual([]);

    // Odstín je kód povrchu (Rozhodl Code 24): AI najde platný povrch typu (look) a změní ho.
    type Row0 = { id: string; shade: string; look: { id: string } | null };
    const paint = () => must(c.ai.call<Row0[]>('coveringType.list').find((t) => t.id === 'cov-paint-white'));
    c.ai.call('appearance.update', {
      appearanceId: must(paint().look ?? undefined).id,
      colorRef: 'NCS S 0502-Y',
    });
    expect(paint().shade).toBe('NCS S 0502-Y');

    const table = c.ai.call<{ rows: Row[] }>('schedule.table', { scheduleId: 'schedule-room-finishes' });
    const row = must(table.rows.find((r) => r.kind === 'item')).cells;
    expect(row).toMatchObject({
      name: 'Koupelna',
      floorTop: 'Dlažba keramická šedá 10 mm',
      floorFinish: 'Dlažba 600×600 šedá',
      shade: 'Malba bílá: NCS S 0502-Y',
      finishCheck: '',
    });
    expect(String(row['floorBuildup'])).toContain('Podlaha s dlažbou 160');
  });
});
