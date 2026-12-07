// AI scénář – atyp a kontrola, etapa K3 (navrh-schodiste-ai-2 část 3, ukázka U4; fronta K0-1, K0-2): AI si
// přečte nakreslený tvar dotazem input.shapes, předá ho stupni (setStep › shapeId), rozšíří stupeň slovy
// (extend / round), z kontroly vybere opravu kolize se stěnou a s prostorem dveří. Tvar nikdy nepřekresluje.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-schodiste-ai-2 K3';

interface Shape {
  id: string;
  closed: boolean;
  steps?: number[];
}
interface Finding {
  key: string;
  text: string;
  fixes?: { command: string; args: Record<string, unknown> }[];
}
interface Step {
  number: number;
  outline?: { x: number; y: number }[];
}

describe(`AI scénář: ${P} – tvar z 2D kresby, kolize s opravou`, () => {
  it(`${P} / U4: input.shapes → setStep shapeId → check → oprava dveří a stěny`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
    const walls = c.ai.call<string[]>('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      a: { x: 0, y: 0 },
      b: { x: 2600, y: 5200 },
    });
    c.ai.call('window.place', { wallId: walls[2], template: 'dvere-1k', center: { x: 1900, y: 0 }, sill: 0 });
    const flight = {
      kind: 'flight',
      left: [
        { x: 1700, y: 400 },
        { x: 1700, y: 5000 },
      ],
    };
    const [id] = c.ai.call<string[]>('stair.create', {
      storeyId: c.storeyId,
      footprint: [
        {
          ...flight,
          right: [
            { x: 2700, y: 400 },
            { x: 2700, y: 5000 },
          ],
        },
      ],
    });
    const stairId = must(id);
    const findings = () => must(c.ai.call<{ findings: Finding[] }[]>('stair.check', { stairId })[0]).findings;

    // Kontrola: stěna i dveře, opravy jako hotová volání; AI zavolá první opravu každého nálezu.
    for (const key of ['clash', 'door']) {
      const fix = must(findings().find((f) => f.key === key)?.fixes?.[0]);
      c.ai.call(fix.command, fix.args);
    }
    expect(findings().some((f) => f.key === 'clash' || f.key === 'door')).toBe(false);

    // Ukázat místo popsat: uživatel nakreslí tvar nad prvním stupněm, AI ho najde a předá id.
    const get = () => c.ai.call<{ steps: Step[] }>('stair.get', { stairId, detail: 'steps' });
    const s1 = must(must(get().steps[0]).outline);
    const xs = s1.map((p) => p.x);
    const ys = s1.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs) - 300, Math.max(...xs), Math.min(...ys) - 100, Math.max(...ys)];
    c.ai.call('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'circle', center: { x: 500, y: 4000 }, radius: 200 },
    });
    c.ai.call('draft.create', {
      storeyId: c.storeyId,
      shape: {
        kind: 'polyline',
        path: {
          points: [
            { x: x0, y: y0 },
            { x: x1, y: y0 },
            { x: x1, y: y1 },
            { x: x0, y: y1 },
          ],
          bulges: [0, 0, 0, 0],
          closed: true,
        },
      },
    });
    const shapes = c.ai.call<Shape[]>('input.shapes', { stairId, closedOnly: true });
    expect(shapes).toHaveLength(2);
    const mine = must(shapes.find((x) => x.steps?.includes(1)));
    c.ai.call('stair.setStep', { stairId, step: 1, shapeId: mine.id });
    expect(Math.min(...must(must(get().steps[0]).outline).map((p) => p.x))).toBeCloseTo(x0, 1);

    // Slovy: druhý stupeň rozšířit vlevo o 200 se zaoblením – nový nález kolize, pokud vede do zdi.
    c.ai.call('stair.setStep', { stairId, step: 2, extend: { left: 200 }, round: 100 });
    expect(must(get().steps[1]).outline?.length).toBeGreaterThan(4);
    const bad = c.ai.raw('stair.setStep', { stairId, step: 2, shapeId: mine.id, extend: { left: 1 } });
    expect(bad.error?.message).toMatch(/jen jedno z/);

    // K0-2: okolí bez oblasti se zkrátí a řekne, kolik toho je.
    const ctx = c.ai.call<{ walls: unknown[]; truncated?: { walls: number } }>('stair.context', {
      storeyId: c.storeyId,
      limit: 2,
    });
    expect(ctx.walls).toHaveLength(2);
    expect(ctx.truncated?.walls).toBe(4);
  });
});
