// AI scénář: návrhy z 30. 12. 2026, balíček 4 (dům, krov, panely) – jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

describe('AI scénář: návrhy 12-30, balíček 4', () => {
  it('návrhy 12-30 / A15: místnosti podlaží dostanou čísla v řadě a výpis je ukáže', () => {
    const c = start();
    room(c);
    c.ai.call('room.create', { storeyId: c.storeyId, point: { x: 1000, y: 2000 }, number: '1.07' });
    c.ai.call('room.renumber', { storeyId: c.storeyId, start: '101' });
    const rows = c.ai.call<{ number: string }[]>('room.list', { storeyId: c.storeyId });
    expect(rows.map((r) => r.number)).toEqual(['101']);
  });

  it('návrhy 12-30 / B2: celý dům se otočí bez výběru a plocha místnosti zůstane', () => {
    const c = start();
    room(c);
    c.ai.call('room.create', { storeyId: c.storeyId, point: { x: 1000, y: 2000 } });
    c.ai.call('building.transform', { angleDeg: 15, center: { x: 0, y: 0 } });
    const [r] = c.ai.call<{ area: number; outline: { x: number; y: number }[] }[]>('room.list', {});
    expect(r?.area).toBe(24);
    expect(r?.outline.some((p) => Math.hypot(p.x - 5795.6, p.y - 1552.9) < 1)).toBe(true);
  });

  it('návrhy 12-30 / A20: volné zábradlí jde do skupiny a kopie na další podlaží ho má', () => {
    const c = start();
    const [upper] = c.ai.call<string[]>('storey.create', {
      name: '3.NP',
      elevation: 6000,
      height: 3000,
    });
    const segments = [
      {
        kind: 'free',
        points: [
          { x: 0, y: 0 },
          { x: 2600, y: 0 },
        ],
      },
    ];
    const [railing] = c.ai.call<string[]>('railing.create', {
      storeyId: c.storeyId,
      segments,
    });
    const [groupId] = c.ai.call<string[]>('group.create', { memberIds: [railing] });
    c.ai.call('group.copyToStoreys', { groupId, storeyIds: [upper] });
    const list = c.ai.call<{ storeyId: string }[]>('railing.list', {});
    expect(list.map((r) => r.storeyId)).toEqual([c.storeyId, upper]);
  });

  it('návrhy 12-30 / B6: slunce podle data čte AI od skutečného severu i v síti S-JTSK', () => {
    const c = start();
    c.ai.call('project.setGeoreference', {
      sjtskY: 742000,
      sjtskX: 1043000,
      rotationDeg: 0,
      elevationBpv: 200,
    });
    const views = () => c.ai.call<{ id: string }[]>('view3d.list', {});
    const sun = { shadows: true, mode: 'time', date: '2026-06-21', time: '13:00' };
    c.ai.call('view3d.setSun', { viewId: views()[0]?.id, sun });
    expect(views()[0]).toMatchObject({ sunAzimuth: 177.9, sunGridAzimuth: 185.7 });
  });

  it('návrhy 12-30 / A17: AI najde v knihovně křížový přepínač, vloží ho a výpis ho ukáže', () => {
    const c = start();
    const [wallId] = room(c);
    const types = c.ai.call<{ id: string; description: string }[]>('electroType.list', {});
    const typeId = types.find((t) => /křížový/.test(t.description))?.id;
    c.ai.call('electro.create', { typeId, wallId, point: { x: 100, y: 1000 } });
    const list = c.ai.call<{ typeName: string; slots: string[] }[]>('electro.list', {});
    expect(list).toMatchObject([{ typeName: 'Přepínač č. 7', slots: ['switch7'] }]);
  });

  it('STAV-rezy / místní úpravy u stylu: AI přepne styl tam a zpět a skrytá vrstva zůstane skrytá', () => {
    const c = start();
    interface Info {
      style: { id: string };
      overridesInStyles: string[];
      layers: { id: string; visible: boolean }[];
    }
    const info = () => c.ai.call<Info>('view.info', { viewId: c.viewId });
    const layerId = info().layers.find((l) => l.visible)?.id;
    const shown = () => info().layers.find((l) => l.id === layerId)?.visible;
    const own = info().style.id;
    const styles = c.ai.call<{ styles: { id: string }[] }>('style.summary', {}).styles;
    c.ai.call('view.setLayerState', { viewId: c.viewId, layerId, visible: false });
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId: styles.find((s) => s.id !== own)?.id });
    expect(info().overridesInStyles).toEqual([own]);
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId: own });
    expect([shown(), info().overridesInStyles]).toEqual([false, []]);
  });
});
