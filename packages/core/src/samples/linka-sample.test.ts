// Scéna linka (docs/maketa-menu-nabytku.md, etapa 6): kusy a deska stojí bez kolizí, spoje a roh desky jsou ve výpisu.
import { describe, expect, it } from 'vitest';
import { cabinetClashes } from '../cabinet/clash.ts';
import { boxOutline, cabinetBox, cabinetFrame } from '../cabinet/frame.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { hoodBlockers } from '../furniture-assembly/index.ts';
import { assemblyMembers, cabinetHeights } from '../furniture-assembly/members.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import { sequentialIds } from '../ids/index.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { worktopJunctionMarks } from '../worktop/index.ts';
import { buildSample, findSample } from './index.ts';

const P = 'maketa-menu-nabytku 6 / ukázka linka';

describe(P, () => {
  const m = buildSample(findSample('linka')!, sequentialIds());
  const tops = Object.values(m.worktops);

  it(`${P}: nic do sebe nenaráží a jsou to tři sestavy`, () => {
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
    expect(Object.values(m.furnitureAssemblies).map((a) => a.name)).toEqual([
      'Kuchyňská linka',
      'Kuchyňská linka',
      'Šatní stěna',
    ]);
  });

  it(`${P}: nad varnou deskou je místo digestoře volné`, () => {
    const hood = Object.values(m.items).find((x) => x.elevation > 1000)!;
    expect(hoodBlockers(m, Object.values(m.furnitureAssemblies)[0]!, hood)).toEqual([]);
  });

  it(`${P}: digestoř posunutá pod sousední horní skříňku do ní narazí, pod ní a nad ní ne`, () => {
    const set = Object.values(m.furnitureAssemblies)[0]!;
    const hood = Object.values(m.items).find((x) => x.elevation > 1000)!;
    const uppers = assemblyMembers(m, set).filter((c) => !c.shared && cabinetHeights(m, c).z0 > 1200);
    expect(uppers.length).toBeGreaterThan(0);
    const middle = (ring: readonly { x: number; y: number }[]) => ({
      x: ring.reduce((t, p) => t + p.x / ring.length, 0),
      y: ring.reduce((t, p) => t + p.y / ring.length, 0),
    });
    const [upper] = uppers;
    const to = middle(boxOutline(cabinetFrame(m, upper!), cabinetBox(upper!)));
    const from = middle(itemOutline(m, hood));
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5) });
    const vector = { x: to.x - from.x, y: to.y - from.y };
    expect(ed.execute('selection.move', { itemIds: [hood.id], vector }).ok).toBe(true);
    const placed = ed.model.items[hood.id]!;
    const { z0, z1 } = cabinetHeights(ed.model, upper!);
    const at = (elevation: number) => hoodBlockers(ed.model, set, { ...placed, elevation }).map((c) => c.id);
    const floor = m.storeys[hood.storeyId]!.elevation;
    // Horní hrana digestoře 100 mm nad spodkem skříňky = náraz; pod ní a nad ní ne.
    const tall = itemShape(ed.model, placed)!.height;
    expect(at(z0 - floor - tall + 100)).toContain(upper!.id);
    expect(at(z0 - floor - tall)).not.toContain(upper!.id);
    expect(at(z1 - floor)).not.toContain(upper!.id);
  });

  it(`${P}: rovná linka má dva kusy desky a zaoblený roh, linka do L jeden roh ke spojení`, () => {
    const [straight, corner] = tops;
    expect(worktopGeometry(m, straight!)!.pieces).toHaveLength(2);
    expect(straight!.corners).toHaveLength(1);
    expect(worktopJunctionMarks(m, corner!).map((k) => k.shape)).toEqual(['L']);
  });
});
