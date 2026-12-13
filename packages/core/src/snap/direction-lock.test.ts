// Zámek směru má přednost před bodem na čáře (připomínka uživatele 2026-12-13, docs/standard-rucni-kresleni.md;
// AutoCAD Ortho / polární úhel): když čára drží směr a dojede na jinou čáru, přichycení dá průsečík zamčeného
// směru s tou čárou – bod „na čáře“ mimo směr se nenabízí. Platí v půdorysu i na papíře (resolveSnap).
import { describe, expect, it } from 'vitest';
import { resolveSnap } from './resolve.ts';
import type { SnapDraft } from './draft-snap.ts';

const T = 'standard-rucni-kresleni / zámek směru (připomínka uživatele 2026-12-13)';

const vertical: SnapDraft = {
  ownerId: 'L',
  segments: [{ kind: 'line', start: { x: 20, y: 0 }, end: { x: 20, y: 40 } }],
  points: [
    { x: 20, y: 0 },
    { x: 20, y: 40 },
  ],
  centers: [],
};
const from = { x: 0, y: 10 };

describe('zámek směru před bodem na čáře', () => {
  it(`${T}: vodorovně držená čára dojede na svislou čáru → průsečík, ne bod na čáře`, () => {
    const r = resolveSnap(
      [],
      { x: 19.8, y: 10.7 },
      { tolerance: 1.5, roundStep: 0.5, from, drafts: [vertical] },
    );
    expect(r.point.x).toBeCloseTo(20, 9);
    expect(r.point.y).toBeCloseTo(10, 9);
  });

  it(`${T}: se Shiftem (jen 0 / 90°) totéž i při větší odchylce kurzoru`, () => {
    const r = resolveSnap(
      [],
      { x: 19.9, y: 11.4 },
      {
        tolerance: 1.5,
        roundStep: 0.5,
        from,
        orthoOnly: true,
        drafts: [vertical],
      },
    );
    expect(r.point).toEqual({ x: 20, y: 10 });
  });

  it(`${T}: polární krok 15° – průsečík se šikmým směrem`, () => {
    const r = resolveSnap(
      [],
      { x: 19.7, y: 15.6 },
      {
        tolerance: 1.5,
        roundStep: 0.5,
        from,
        angleStep: 15,
        drafts: [vertical],
      },
    );
    expect(r.point.x).toBeCloseTo(20, 9);
    expect(r.point.y).toBeCloseTo(10 + 20 * Math.tan(Math.PI / 12), 6);
  });

  it(`${T}: konec čáry (bod) má dál přednost i mimo směr`, () => {
    const r = resolveSnap(
      [],
      { x: 19.7, y: 0.6 },
      { tolerance: 1.5, roundStep: 0.5, from, drafts: [vertical] },
    );
    expect(r.point).toEqual({ x: 20, y: 0 });
  });

  it(`${T}: kolmice je pevný bod – nabídne se i 3° vedle zamčeného kroku (kontrola rozdílu)`, () => {
    // Čára pod úhlem 93° přes (100, 0): pata kolmice z (0, 0) leží ve směru 3° (do 4° od kroku 0°).
    const u = { x: Math.cos((93 * Math.PI) / 180), y: Math.sin((93 * Math.PI) / 180) };
    const a = { x: 100 - u.x * 50, y: -u.y * 50 };
    const b = { x: 100 + u.x * 50, y: u.y * 50 };
    const slanted: SnapDraft = {
      ownerId: 'S',
      segments: [{ kind: 'line', start: a, end: b }],
      points: [a, b],
      centers: [],
    };
    const t = 100 * Math.cos((3 * Math.PI) / 180);
    const foot = { x: t * Math.cos((3 * Math.PI) / 180), y: t * Math.sin((3 * Math.PI) / 180) };
    const r = resolveSnap(
      [],
      { x: foot.x - 0.3, y: foot.y + 0.2 },
      {
        tolerance: 1.5,
        roundStep: 0.5,
        from: { x: 0, y: 0 },
        drafts: [slanted],
      },
    );
    expect(r.point.x).toBeCloseTo(foot.x, 6);
    expect(r.point.y).toBeCloseTo(foot.y, 6);
  });
});
