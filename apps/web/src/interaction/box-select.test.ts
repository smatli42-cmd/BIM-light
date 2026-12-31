// Výběr rámečkem, Shift + rámeček a Ctrl+A pro všechny druhy z registru (revize 52-1, 50-5, 07-4).
import { boxSelect, buildSample, findSample, sequentialIds, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { openStorey } from '../session/sets.ts';
import { at, attachPlan } from '../testing/house-session.ts';
import { selectHint } from './tools/select/select-hint.ts';

type Plan = ReturnType<typeof attachPlan>;

/**
 * Scéna „registr-druhu“: místnost 9 × 6 m se schodištěm a zábradlím, volným zábradlím, svítidlem, 2D čarou,
 * kótou, výškovou kótou a stříškou vedle domu. Scéna je ve stylu Elektro (kóty skryté, svítidlo vidět);
 * `style` ji přepne (Studie: kóty této skupiny anotací vidět, elektro skryté).
 */
function scene(style?: string) {
  const sample = findSample('registr-druhu');
  if (!sample) throw new Error('Ukázka „registr-druhu“ chybí');
  const s = new Session(buildSample(sample, sequentialIds()));
  const styleId = Object.values(s.model.display.styles).find((x) => x.name === style)?.id;
  if (styleId) s.run('view.setStyle', { viewId: s.viewId, styleId });
  const stair = Object.values(s.model.stairs).find((x) => x.storeyId === s.storeyId)!;
  return { s, plan: attachPlan(s), stair: stair.id as Id };
}

/** Tažení rámečku mezi dvěma body modelu (mm). */
function drag(s: Session, plan: Plan, a: Vec2, b: Vec2, shift = false) {
  const p = (w: Vec2) => ({ ...at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y), shift });
  plan.controller.down(p(a));
  plan.controller.move(p(b));
  plan.controller.up(p(b));
}

const key = (plan: Plan, k: string, ctrl = false) =>
  plan.controller.key({ key: k, shift: false, ctrl, alt: false });

/** Volné zábradlí scény: (5000, 4500) – (8000, 4500). */
const RAILING: [Vec2, Vec2] = [
  { x: 4700, y: 4200 },
  { x: 8300, y: 4800 },
];
const ALL: [Vec2, Vec2] = [
  { x: -1500, y: -1500 },
  { x: 14500, y: 8000 },
];

describe('revize 52-1 / 50-5: rámeček a Ctrl+A vybírají všechny druhy z registru', () => {
  it('revize 52-1: Shift + rámeček nic neubere – vybrané schodiště zůstane a zábradlí se přidá', () => {
    const { s, plan, stair } = scene();
    s.selection.only('stairIds', [stair]);
    drag(s, plan, ...RAILING, true);
    expect(s.selection.stairs).toEqual([stair]);
    expect(s.selection.railings).toHaveLength(1);
    // Druhý rámeček přes totéž nic nezdvojí ani neubere.
    drag(s, plan, ...RAILING, true);
    expect(s.selection.byKind()).toMatchObject({ stairIds: [stair] });
    expect(s.selection.railings).toHaveLength(1);
  });

  it('revize 52-1: rámeček bez Shiftu vybere i střechu, schodiště, zábradlí, 2D kresbu a výškovou kótu', () => {
    const { s, plan, stair } = scene('Studie');
    drag(s, plan, ...ALL);
    const got = s.selection.byKind();
    expect(got.stairIds).toEqual([stair]);
    expect(got.railingIds).toHaveLength(2);
    expect(got.roofIds).toHaveLength(1);
    expect(got.draftIds).toHaveLength(1);
    expect(got.planLevelDimIds).toHaveLength(1);
    expect(got.dimensionIds).toHaveLength(1);
    expect(got.wallIds).toHaveLength(4);
    // Rámeček bez Shiftu nahrazuje: malý rámeček kolem zábradlí nechá jen zábradlí.
    drag(s, plan, ...RAILING);
    expect(Object.keys(s.selection.byKind())).toEqual(['railingIds']);
  });

  it('Rozhodl Code 5b: rámeček bere jen to, co jde vybrat i klikem – elektro ano (E2a), značky pohledů ne', () => {
    const { s, plan } = scene();
    const core = boxSelect(s.model, s.view, { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 }, false);
    expect(core.electroIds).toHaveLength(1);
    expect(core.sectionIds).toHaveLength(4);
    drag(s, plan, ...ALL);
    expect(s.selection.byKind().electroIds).toHaveLength(1);
    expect(s.selection.sections).toEqual([]);
    // Ruční řez přes místnost rámeček vybere.
    s.run('section.create', {
      points: [
        { x: 4000, y: -1000 },
        { x: 4000, y: 7000 },
      ],
    });
    drag(
      s,
      plan,
      ...([
        { x: -9000, y: -9000 },
        { x: 20000, y: 20000 },
      ] as const),
    );
    expect(s.selection.sections).toHaveLength(1);
    expect(s.selection.stairs).toHaveLength(1);
  });

  it('návrhy 12-30 / výběr z B2: Ctrl+A u dvou podlaží nechá značky řezů a řekne to, Shift+klik řez přidá', () => {
    const { s, plan } = scene();
    const points = [
      { x: 4000, y: -1000 },
      { x: 4000, y: 7000 },
    ];
    const r = s.run('section.create', { points });
    expect(r.ok).toBe(true);
    const cut = Object.values(s.model.sections).find((x) => x.kind === 'section')!.id;
    key(plan, 'a', true);
    expect(s.selection.sections).toEqual([]);
    expect(s.selection.stairs).toHaveLength(1);
    expect(selectHint(s)).toContain('kromě značek řezů a pohledů');
    const p = { ...at(s.viewport.toScreen(points[0]!).x, s.viewport.toScreen(points[0]!).y), shift: true };
    plan.controller.move(p);
    plan.controller.down(p);
    plan.controller.up(p);
    expect(s.selection.sections).toEqual([cut]);
    expect(s.selection.stairs).toHaveLength(1);
    expect(selectHint(s) ?? '').not.toContain('kromě značek');
  });

  it('návrhy 12-30 / A19: Ctrl+A a Delete v horním podlaží nechá schodiště zdola, klik ho vybere', () => {
    const { s, plan, stair } = scene();
    s.run('storey.duplicate', { storeyId: s.storeyId, name: 'Kopie' });
    const up = Object.values(s.model.storeys).find((x) => x.name === 'Kopie')!.id;
    openStorey(s, up);
    const lower = () => Object.values(s.model.railings).filter((x) => x.storeyId !== up).length;
    const railings = lower();
    drag(s, plan, { x: -9000, y: -9000 }, { x: 20000, y: 20000 });
    expect(s.selection.stairs).toContain(stair);
    key(plan, 'a', true);
    expect(s.selection.stairs).toHaveLength(1);
    expect(s.selection.stairs).not.toContain(stair);
    expect(s.selection.walls).toHaveLength(4);
    key(plan, 'Delete');
    expect(s.model.stairs[stair]).toBeDefined();
    expect(lower()).toBe(railings);
  });

  it('revize 07-4: filtr kategorií vypne stěny, nové druhy se vybírají dál; Izolovat popisy nechá jen kóty', () => {
    const { s, plan, stair } = scene('Studie');
    s.filter = { ...s.filter, walls: false };
    drag(s, plan, ...ALL);
    expect(s.selection.walls).toEqual([]);
    expect(s.selection.openings).toEqual([]);
    expect(s.selection.stairs).toEqual([stair]);
    s.filter = { ...s.filter, walls: true };
    s.screen = { ...s.screen, isolate: true };
    drag(s, plan, ...ALL);
    expect(Object.keys(s.selection.byKind())).toEqual(['dimensionIds']);
    key(plan, 'a', true);
    expect(Object.keys(s.selection.byKind())).toEqual(['dimensionIds']);
  });

  it('revize 50-5: Ctrl+A vybere všechny druhy pohledu a Delete je smaže jedním krokem Zpět', () => {
    const { s, plan, stair } = scene('Studie');
    const count = () =>
      [s.model.stairs, s.model.railings, s.model.drafts, s.model.planLevelDims, s.model.elements].map(
        (part) => Object.keys(part).length,
      );
    const before = count();
    key(plan, 'a', true);
    const got = s.selection.byKind();
    expect(got.stairIds).toEqual([stair]);
    expect(got.railingIds).toHaveLength(2);
    expect(got.roofIds).toHaveLength(1);
    expect(got.draftIds).toHaveLength(1);
    expect(got.planLevelDimIds).toHaveLength(1);
    const steps = s.editor.history.length;
    key(plan, 'Delete');
    expect(s.model.stairs[stair]).toBeUndefined();
    expect(count()).not.toEqual(before);
    expect(s.selection.empty).toBe(true);
    expect(s.editor.history.length).toBe(steps + 1);
    s.undo();
    expect(count()).toEqual(before);
  });
});
