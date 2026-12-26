// Nohy a luby stolu v levém panelu a v kresbě editoru (připomínka uživatele 2026-12-26 „Jak se přidávají nohy ke stolu?“):
// stránka Nastavit nohu, nástroj Přidat nohu, tah myší s mírami. Každá akce je příkaz, celý tah jeden krok Zpět.
import { viewMap, type Cabinet, type CabinetProfilePart, type Vec2 } from '@bim-light/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import type { PlaneDragHost } from '../../interaction/plane-drag.ts';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { legToolOf, setLegScope } from '../../session/cabinet-leg-tool.ts';
import { menuOf, pickKindOf } from '../../session/cabinet-menu.ts';
import { escapeEditorTool } from '../../session/cabinet-tools.ts';
import { byId, fire, installDom } from '../../testing/tiny-dom.ts';
import { menuRig } from '../../testing/menu-rig.tsx';
import { legToolClick } from '../cabinet-editor/leg-tool.ts';
import { tableLegDragHost } from '../cabinet-editor/table-leg-drag.ts';
import { hasPic } from './pics/index.ts';

const menu = vi.hoisted(() => ({ on: true }));
vi.mock('../../flags.ts', async (real) => ({
  ...(await real<typeof import('../../flags.ts')>()),
  flag: () => menu.on,
}));

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const P = 'nohy stolu';

beforeEach(() => void (menu.on = true));

/** Stůl 1800 × 900 s rámem z jeklu 40 × 40. */
function rig() {
  const r = menuRig(MenuPanel, 'stul');
  setLegScope(r.s, r.id, 'vsechny');
  const part = (gen: string) =>
    r.c().profileParts?.find((p) => p.gen === `table:${gen}`) as CabinetProfilePart;
  const v = new Viewport();
  v.s = 0.4;
  const px = (kind: 'plan' | 'front' | 'section', p: Vec2) =>
    v.toScreen(viewMap(r.s.model, r.c() as Cabinet, kind).to(p));
  return {
    ...{ ...r, part, v, px },
    xy: (gen: string) => [part(gen).path[0]?.x, part(gen).path[0]?.y],
    leg(gen: string) {
      pickBoard(r.s, r.id, `prof:${part(gen).id}`);
      menuOf(r.c());
      r.draw();
    },
    put(testid: string, value: number | string) {
      const input = byId(r.root, testid);
      const target = Object.assign(input, { value: String(value) });
      for (const e of ['input', 'change', 'blur']) fire(input, e, { currentTarget: target });
      r.draw();
    },
    drag(kind: 'plan' | 'front' | 'section', at: Vec2, d: Vec2, free = false) {
      const host = tableLegDragHost(r.s, r.id, kind, v, px(kind, at), () => undefined) as PlaneDragHost;
      host.begin();
      host.apply({ x: d.x / 2, y: d.y / 2 }, free);
      host.rollback();
      const step = host.apply(d, free);
      host.commit();
      return step;
    },
  };
}

describe(`${P} 2 – Nastavit nohu`, () => {
  it(`${P} 2: výchozí jsou všechny nohy – profil obrázkem, od konců a od boků zvlášť, natočení`, () => {
    const r = rig();
    r.leg('leg:fl');
    expect(byId(r.root, 'cm-leg-scope-vsechny').getAttribute('aria-pressed')).toBe('true');
    r.put('cm-leg-inset', 200);
    r.put('cm-leg-inset-side', 30);
    expect([r.xy('leg:fl'), r.xy('leg:br')]).toEqual([
      [220, 50],
      [1580, 850],
    ]);
    r.click('cm-profile-hranol-60x60');
    expect(r.xy('leg:fr')).toEqual([1570, 60]);
    r.click('cm-profile-all');
    r.click('cm-profile-flat-40x8');
    r.click('cm-leg-turn');
    expect(r.part('leg:bl').roll).toBe(90);
    expect(r.c().table?.legRoll).toBe(90);
    r.click('cm-leg-auto');
    expect(r.c().table?.legRoll).toBeUndefined();
  });

  it(`${P} 2: jen tahle – poloha k bližšímu kraji, materiál, vrátit automatickou`, () => {
    const r = rig();
    r.leg('leg:br');
    r.click('cm-leg-scope-jen');
    expect(r.ids()).not.toContain('cm-leg-auto');
    r.put('cm-leg-gap-x', 150);
    r.put('cm-leg-roll', 45);
    const mat = Object.keys(r.s.model.materials)[0] as string;
    r.put('cm-leg-mat', mat);
    expect(r.xy('leg:fl')).toEqual([70, 70]);
    expect(r.part('leg:br')).toMatchObject({ roll: 45, materialId: mat });
    r.put('cm-leg-roll', 0);
    r.put('cm-leg-gap-x', 150);
    expect(r.xy('leg:br')).toEqual([1630, 830]);
    r.click('cm-leg-auto');
    expect(r.xy('leg:br')).toEqual([1730, 830]);
    expect(r.part('leg:br').materialId).toBeUndefined();
    expect(r.ids()).not.toContain('cm-leg-auto');
  });

  it(`${P} 2: lub – profil lubů nohy nemění, obvodový polohu nemá`, () => {
    const r = rig();
    r.leg('rail:front');
    expect(pickKindOf(r.c())).toBe('lub');
    expect(r.ids()).not.toContain('cm-leg-gap-y');
    r.click('cm-profile-all');
    r.click('cm-profile-rhs-60x30');
    expect(r.part('rail:back').profileId).toBe(r.part('rail:left').profileId);
    expect(r.part('rail:back').profileId).not.toBe(r.part('leg:fl').profileId);
  });
});

describe(`${P} 3 – tah myší`, () => {
  it(`${P} 3: se všemi souměrně, celý tah je jeden krok Zpět`, () => {
    const r = rig();
    r.drag('plan', { x: 70, y: 70 }, { x: 103, y: 0 });
    expect([r.xy('leg:fl'), r.xy('leg:br')]).toEqual([
      [175, 70],
      [1625, 830],
    ]);
    expect(pickedBoardsOf(r.id)).toEqual([`prof:${r.part('leg:fl').id}`]);
    r.s.undo();
    expect(r.xy('leg:fl')).toEqual([70, 70]);
  });

  it(`${P} 3: jen tahle v čele i řezu, přichytí se souměrně k protější`, () => {
    const r = rig();
    setLegScope(r.s, r.id, 'jen');
    expect(r.drag('front', { x: 70, y: 300 }, { x: 130, y: 0 })?.label).toBeNull();
    expect([r.xy('leg:fl'), r.xy('leg:fr')]).toEqual([
      [200, 70],
      [1730, 70],
    ]);
    expect(r.drag('front', { x: 1730, y: 300 }, { x: -124, y: 0 })?.label).toMatch(/souměrně/);
    expect(r.xy('leg:fr')).toEqual([1600, 70]);
  });

  it(`${P} 3: obvodový lub ani deska se netáhne, bez přepínače nic`, () => {
    const r = rig();
    const host = (at: Vec2) => tableLegDragHost(r.s, r.id, 'plan', r.v, r.px('plan', at), () => undefined);
    expect(host({ x: 900, y: 70 })).toBeNull();
    expect(host({ x: 900, y: 450 })).toBeNull();
    expect(host({ x: 70, y: 70 })).not.toBeNull();
    menu.on = false;
    expect(host({ x: 70, y: 70 })).toBeNull();
  });
});

describe(`${P} 4 – přidat a smazat`, () => {
  it(`${P} 4: dlaždice zapne nástroj, klik do půdorysu nohu přidá a otevře Nastavit, koš ji smaže`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'podnoz');
    r.click('cm-fn-nohaPl');
    expect(r.ids()).toContain('cm-tool');
    expect(legToolClick(r.s, r.id, 'plan', r.v, r.px('plan', { x: 905, y: 455 }), false)).toBe(true);
    r.draw();
    expect(legToolOf(r.id)).toBeNull();
    expect(r.xy('leg:a1')).toEqual([900, 450]);
    expect([pickKindOf(r.c()), menuOf(r.c()).tab]).toEqual(['noha', 'nastavit']);
    r.click('cm-delete');
    expect(r.c().profileParts?.some((p) => p.gen === 'table:leg:a1')).toBe(false);
    r.leg('rail:left');
    r.click('cm-delete');
    expect(r.c().profileParts?.some((p) => p.gen === 'table:rail:left')).toBe(false);
  });

  it(`${P} 4: lub příčný a podélný, Esc nástroj vypne, v čele řekne, kam kliknout`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'podnoz');
    r.click('cm-fn-lubPod');
    expect(legToolOf(r.id)).toEqual({ kind: 'rail', across: false });
    legToolClick(r.s, r.id, 'front', r.v, { x: 0, y: 0 }, false);
    expect(r.c().table?.bars).toBeUndefined();
    legToolClick(r.s, r.id, 'plan', r.v, r.px('plan', { x: 700, y: 450 }), false);
    expect(r.part('rail:a1').path.map((q) => [q.x, q.y])).toEqual([
      [90, 450],
      [1710, 450],
    ]);
    r.show('nic', 'pridat', 'podnoz');
    r.click('cm-fn-lubPl');
    expect(escapeEditorTool(r.s, r.id)).toBe(true);
    expect(legToolOf(r.id)).toBeNull();
    for (const pic of ['nohaPl', 'lubPl', 'lubPod']) expect(hasPic(pic), pic).toBe(true);
  });
});

describe(`${P} 5 – podnož je hned vidět`, () => {
  it(`${P} 5: Přidat u stolu začíná druhem podnože, centrální noha další nohy nenabízí`, () => {
    const r = rig();
    r.show('nic', 'pridat');
    const at = r.ids();
    expect(at.indexOf('cm-fn-pod_frame')).toBeGreaterThan(-1);
    expect(at.indexOf('cm-fn-pod_frame')).toBeLessThan(at.indexOf('cm-group-deskaSt'));
    r.click('cm-fn-pod_pedestal');
    expect(r.c().table?.base).toBe('pedestal');
    r.show('nic', 'pridat', 'podnoz');
    expect(r.ids()).not.toContain('cm-fn-nohaPl');
  });

  it(`${P} 2: od konců a od boků i v Podnoži – jedno pole druhé nezmění`, () => {
    const r = rig();
    r.show('nic', 'pridat', 'podnoz');
    r.put('table-inset', 120);
    expect(r.c().table).toMatchObject({ inset: 120, insetSide: 50 });
    r.put('table-inset-side', 40);
    expect(r.xy('leg:fl')).toEqual([140, 60]);
  });
});
