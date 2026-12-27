// Nálezy ovládání oken z docs/fronta-nalezu.md: zoom a rámeček v řezu, výběr materiálu, hláška hranice chyb.
import { sectionShapes } from '@bim-light/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { activeSection } from '../../interaction/section/surface.ts';
import { confirmMaterialPick, startMaterialPick } from '../../session/material-pick.ts';
import { Session } from '../../session/session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';
import { driveSection, sampleSession } from '../../testing/section-driver.ts';
import { must } from '../../testing/tiny-dom.ts';
import { Guard } from '../guard/Guard.tsx';
import { ZoomGroup } from './groups.tsx';

beforeAll(installPanelDom);

/** Řez kuchyní s vlastní čárou a výškovou kótou; stejná čára i v půdorysu. */
function section() {
  const s = sampleSession('kuchyn');
  const sec = must(Object.values(s.model.sections).find((x) => x.kind === 'section'));
  const drive = driveSection(s, sec.id);
  const line = make(s, 'draft.create', {
    ...{ sectionId: sec.id, pen: 3, lineType: 'solid' },
    shape: { kind: 'line', a: { x: 1000, y: 30000 }, b: { x: 3000, y: 30000 } },
  });
  const wall = must(sectionShapes(s.model, sec).find((x) => x.category === 'wall')).id;
  const level = make(s, 'levelDim.create', {
    ...{ sectionId: sec.id, at: 9000 },
    ref: { kind: 'edge', elementId: wall, edge: 'top' },
  });
  const storey = make(s, 'draft.create', {
    storeyId: s.storeyId,
    shape: { kind: 'line', a: { x: 1000, y: 30000 }, b: { x: 3000, y: 30000 } },
  });
  return { s, sec, line, level, storey, drive, surface: must(activeSection(s)) };
}

describe('fronta nálezů: okno řezu, spodní lišta, výběr materiálu', () => {
  it('fronta R1222-2: spodní lišta v aktivním řezu přibližuje řez a ukazuje jeho procento, půdorys stojí', () => {
    const { s, surface, sec } = section();
    const plan = { ...s.viewport };
    const p = panel(() => <ZoomGroup s={s} />);
    const [before, shown] = [surface.viewport.s, p.text('zoom-menu')];
    must(p.all());
    surface.zoomTo(false);
    const fitted = surface.viewport.s;
    surface.viewport.zoomAt({ x: 100, y: 100 }, 2);
    p.show();
    expect(p.text('zoom-menu')).not.toBe(shown);
    p.click('zoom-menu');
    p.click('zoom-all');
    expect(surface.viewport.s).toBeCloseTo(fitted, 9);
    p.click('zoom-menu');
    p.click('zoom-100');
    expect(p.text('zoom-menu')).toContain('100 %');
    expect(surface.viewport.s * sec.scale).toBeGreaterThan(0);
    expect([s.viewport.s, s.viewport.ox, s.viewport.oy]).toEqual([plan.s, plan.ox, plan.oy]);
    expect(before).toBeGreaterThan(0);
  });

  it('fronta R1222-2: kolečko nad řezem ohlásí nové procento; Přiblížit oknem pracuje v řezu', () => {
    const { s, surface } = section();
    const heard: string[] = [];
    s.subscribe((kind) => heard.push(kind));
    // Už první přiblížení na celý řez po jeho otevření, jinak lišta ukazuje procento půdorysu.
    surface.zoomTo(false);
    expect(heard).toEqual(['cursor']);
    heard.length = 0;
    surface.viewport.zoomAt({ x: 10, y: 10 }, 1.3);
    surface.changed('cursor');
    expect(heard).toContain('cursor');
    expect(surface.offers('zoomwin')).toBe(true);
    s.setTool('zoomwin');
    const at = (x: number, y: number) => ({
      ...{ world: { x, y }, screen: surface.viewport.toScreen({ x, y }) },
      ...{ button: 0, shift: false, ctrl: false, alt: true },
    });
    const { tool } = surface;
    const was = surface.viewport.s;
    for (const q of [at(1000, 1000), at(2000, 2000)]) {
      tool.move(q);
      tool.down(q);
    }
    expect(surface.viewport.s).toBeGreaterThan(was);
    expect(s.tool.id).toBe('select');
  });

  it('fronta R1222-1: rámeček v řezu vybere i 2D kresbu a kóty řezu; zleva jen celé, zprava i protnuté', () => {
    const { s, sec, line, level, storey, drive } = section();
    const { move, press, release } = drive;
    const box = (x0: number, y0: number, x1: number, y1: number) => {
      s.selection.clear();
      move(x0, y0);
      press();
      move(x1, y1);
      release();
      return s.selection.ids();
    };
    expect(box(500, 29500, 3500, 30500)).toEqual([line]);
    expect(box(500, 29500, 2000, 30500)).toEqual([]);
    expect(box(2000, 30500, 500, 29500)).toEqual([line]);
    must(activeSection(s)).selectAll();
    const all = s.selection.ids();
    expect(all).toContain(line);
    expect(all).toContain(level);
    expect(all).not.toContain(storey);
    // Prvek, ze kterého v řezu nic není vidět, se nevybere (Delete by ho smazal).
    const seen = new Set(sectionShapes(s.model, sec).flatMap((x) => (x.shapes.length ? [x.id] : [])));
    expect(all.filter((id) => id !== line && id !== level && !seen.has(id))).toEqual([]);
  });

  it('fronta 13-4: změní-li se typ během výběru materiálu, Použít nic nezapíše a řekne proč', () => {
    const s = new Session();
    const typeId = s.wallTypeId;
    const [mat] = Object.keys(s.model.materials) as [string];
    const applied: string[] = [];
    s.typeEditor = typeId;
    startMaterialPick(s, null, 'vrstva 1', (id) => applied.push(id));
    confirmMaterialPick(s, mat);
    expect(applied).toEqual([mat]);
    startMaterialPick(s, null, 'vrstva 1', (id) => applied.push(id));
    s.run('wallType.rename', { typeId, name: 'Jiný typ' });
    confirmMaterialPick(s, mat);
    expect(applied).toEqual([mat]);
    expect(s.toasts.at(-1)?.text).toContain('Materiál se nepoužil');
    expect(s.typeEditor).toBe(typeId);
  });

  it('fronta 05-5: spadlá horní lišta nabídne záchranné stažení projektu přímo v hlášce', () => {
    let saved = 0;
    const Broken = () => {
      throw new Error('zkouška');
    };
    const p = panel(() => (
      <Guard name="Horní lišta" onRescue={() => (saved += 1)}>
        <Broken />
      </Guard>
    ));
    p.show();
    p.click('guard-rescue');
    expect(saved).toBe(1);
  });
});
