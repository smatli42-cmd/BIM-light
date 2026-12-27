// Sada Nábytek (navrh-vykres-interieru 4.3, STAV-interier 5).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { switcherStyles } from '../style/sets.ts';
import { fixture } from '../testing/fixture.ts';
import { FURNITURE_COLORS, FURNITURE_DISPLAY as F, withFurnitureDisplay } from './furniture-display.ts';

const P = 'navrh-vykres-interieru 4.3 / STAV-interier 5';

/** Barva obrysu skříně ve výchozím stylu (bez pravidel nábytku). */
const thickColor = (xs: readonly { kind: string; stroke?: { color?: string } }[]) =>
  xs.find((p) => p.kind === 'line')?.stroke?.color;

function scene() {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    shelves: 2,
    doors: 2,
  });
  const [sid] = f.run('section.create', { start: vec(500, 1000), end: vec(500, -1000), direction: 'left' });
  return { f, cid: cid as string, sid: sid as string };
}

describe(P, () => {
  it(`${P}: nový projekt má sadu Nábytek za Elektrem – jemně, 1:25, vlastní skupina anotací`, () => {
    const f = fixture();
    const names = switcherStyles(f.model.display).map((s) => s.name);
    expect(names.indexOf('Nábytek')).toBeGreaterThan(names.indexOf('Elektro'));
    const s = f.model.display.styles[F.style]!;
    expect([s.detail, s.defaultScale, s.defaultAnnotationLayerId]).toEqual(['fine', 25, F.annotations]);
  });

  it(`${P}: skupina anotací nábytku je skrytá ve Studii, Projektu i Elektru; v Nábytku značky řezů vidět (připomínka uživatele 2026-12-12), výškové kóty Projektu skryté`, () => {
    const d = fixture().model.display;
    for (const s of Object.values(d.styles)) {
      const states = d.layerCombinations[s.layerCombinationId]!.states;
      if (s.id === F.style) {
        expect(states[F.annotations]?.visible).toBe(true);
        // „kdyz si nakreslim rez tak jeho znacka neni videt“ – značky řezů vidět, v pohledu jdou skrýt.
        expect(states['ann-sections']?.visible).toBe(true);
        if (states['ann-levels']) expect(states['ann-levels']!.visible).toBe(false);
      } else expect(states[F.annotations]?.visible).toBe(false);
    }
  });

  it(`${P} / pokyn uživatele 2026-12-12: řez ve stylu Nábytek – skříň černě, stavba šedě, kóty modře, automatické kóty skříně vypnuté; 2026-12-27: řez nábytkem tlustě`, () => {
    const { f, cid, sid } = scene();
    const thick = drawSection(f.model, sid).primitives.filter(
      (p) => p.source.elementId === cid && p.source.role === 'obrys',
    );
    f.run('section.update', { sectionId: sid, styleId: F.style });
    const ps = drawSection(f.model, sid).primitives;
    const cut = ps.filter((p) => p.source.elementId === cid && p.source.role === 'obrys');
    expect(cut.length).toBeGreaterThan(0);
    // „cerne cary nabytku“: žádné pravidlo nábytku nepřebarvuje (černá z grafiky), stavba šedá.
    for (const p of cut) if (p.kind === 'line') expect(p.stroke.color).toBe(thickColor(thick));
    // Stavba šedě = stav Šedá vrstev v kombinaci Nábytek (H1b), ne pravidlo grafiky.
    expect(
      Object.values(f.model.display.rules).filter((r) => r.id.startsWith('rule-furniture')),
    ).toHaveLength(0);
    const states = f.model.display.layerCombinations[F.layerCombination]?.states ?? {};
    expect(Object.values(states).some((st) => st.halftone)).toBe(true);
    // „chci si to okotovat sam“: automatické kóty skříně v Nábytku výchozí nejsou.
    const auto = (xs: typeof ps) =>
      xs.filter((p) => String(p.source.dimensionId ?? '').startsWith(`cabinet:${cid}/`));
    expect(auto(ps)).toEqual([]);
    // „modre koty nabytku“: Barva kót stylu Nábytek, i u kót skříně po dílcích (volba pohledu).
    f.run('cabinet.setViewChains', { sectionId: sid, chains: true });
    const dimLines = drawSection(f.model, sid).primitives.filter(
      (p) => p.kind === 'line' && String(p.source.dimensionId ?? '').startsWith(`cabinet:${cid}/`),
    );
    expect(dimLines.length).toBeGreaterThan(0);
    for (const p of dimLines) if (p.kind === 'line') expect(p.stroke.color).toBe(FURNITURE_COLORS.dimensions);
    const pen = (xs: typeof cut) => Math.max(...xs.map((p) => (p.kind === 'line' ? p.stroke.pen : 0)));
    // „Ano, tlustý“: obrys řezu stejným perem jako v Projektu, ne perem pohledu.
    expect(pen(cut)).toBe(pen(thick));
    const seen = ps.filter((p) => p.source.elementId === cid && p.source.role === 'pohledová hrana');
    expect(pen(cut)).toBeGreaterThan(pen(seen));
  });

  it(`${P} / připomínka uživatele 2026-12-12 („text … je nastaveny jako sedy“): šedé pravidlo stavby nezasáhne text a popisku – barvu mají z grafiky kategorie nebo vlastní barvy`, () => {
    const { f, sid } = scene();
    const make = (shape: Record<string, unknown>) =>
      f.run('draft.create', { sectionId: sid, shape })[0] as string;
    const text = make({ kind: 'text', at: vec(0, 2500), text: 'Šatna' });
    const label = make({ kind: 'label', tip: vec(0, 1000), elbow: vec(400, 1400), text: 'police' });
    const colors = () => {
      const ps = drawSection(f.model, sid).primitives;
      const of = (id: string) =>
        ps
          .filter((p) => p.source.elementId === id)
          .map((p) =>
            p.kind === 'text'
              ? p.color
              : p.kind === 'line'
                ? p.stroke.color
                : p.kind === 'fill'
                  ? p.color
                  : '',
          );
      return { text: of(text), label: of(label) };
    };
    const before = colors();
    f.run('section.update', { sectionId: sid, styleId: F.style });
    const after = colors();
    expect(after.text).toEqual(before.text);
    expect(after.label).toEqual(before.label);
    for (const c of [...after.text, ...after.label]) expect(c).not.toBe(FURNITURE_COLORS.base);
    // Vlastní barva položky platí i v Nábytku.
    f.run('draft.update', { draftIds: [text, label], color: '#c00000' });
    for (const c of [...colors().text, ...colors().label]) expect(c).toBe('#c00000');
  });

  it(`${P}: doplnění sady je idempotentní (migrace 91 → 92 a nový projekt)`, () => {
    const d = fixture().model.display;
    expect(withFurnitureDisplay(d)).toBe(d);
  });
  it(`${P} / pokyn uživatele 2026-12-12: kóty skříně v Nábytku mají grafiku kót (ne barvu nábytku), pero kót stylu`, () => {
    const { f, cid, sid } = scene();
    f.run('section.update', { sectionId: sid, styleId: F.style });
    f.run('cabinet.setViewChains', { sectionId: sid, chains: true });
    const dims = drawSection(f.model, sid).primitives.filter(
      (p) => p.kind === 'line' && String(p.source.dimensionId ?? '').startsWith(`cabinet:${cid}/`),
    );
    expect(dims.length).toBeGreaterThan(0);
    for (const p of dims) if (p.kind === 'line') expect(p.stroke.color).toBe(FURNITURE_COLORS.dimensions);
    f.run('display.setItems', { styleId: F.style, items: { 'dimension.line': { pen: 4 } } });
    const line = drawSection(f.model, sid).primitives.find(
      (p) =>
        p.source.role === 'kótovací čára' && String(p.source.dimensionId ?? '').startsWith(`cabinet:${cid}/`),
    );
    expect(line?.kind === 'line' && line.stroke.pen).toBe(4);
  });
});
