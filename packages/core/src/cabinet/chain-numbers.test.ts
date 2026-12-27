// VK2612-1: čísla automatických kót kusu se nesmějí krýt – z „20“ a „18“ vedle sebe bylo „2018“, takový výkres nejde
// dát truhláři. Měřítka výkresu kusu 1 : 10, 1 : 20, 1 : 25, vodorovné i svislé řetězy.
import { describe, expect, it } from 'vitest';
import { textWidth } from '../drawing/text-width.ts';
import { composeSheet } from '../sheet/compose.ts';
import { effectiveFrame } from '../section/frame.ts';
import {
  dimNumbers as numbers,
  numberClashes as clashes,
  type DimText as Text,
} from '../testing/dim-numbers.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { drawCabinetSectionDims } from './section-dims.ts';

const T = 'fronta-nalezu VK2612-1';

describe(`${T}: čísla řetězu po dílcích`, () => {
  const { editor, run } = sceneEditor('vykres-kusu');
  const piece = Object.values(editor.model.sections).filter((s) => s.piece);

  it.each([10, 20, 25])(`${T}: v žádném pohledu kusu se čísla nekryjí v měřítku 1 : %i`, (scale) => {
    expect(piece.length).toBeGreaterThan(5);
    for (const s of piece) {
      const f = effectiveFrame(editor.model.sectionPresets, s);
      const ps = drawCabinetSectionDims(editor.model, { ...s, scale }, f);
      expect(numbers(ps).length).toBeGreaterThan(3);
      expect([s.name, clashes(ps, scale)]).toEqual([s.name, []]);
    }
  });

  it.each([10, 20, 25])(
    `${T}: ani u skříní s řadou kót po čelech (ukázky atyp a paleta-c), 1 : %i`,
    (scale) => {
      for (const key of ['atyp', 'paleta-c']) {
        const m = sceneEditor(key).editor.model;
        const chained = Object.values(m.sections).filter((s) => s.cabinetChains);
        expect(chained.length, key).toBeGreaterThan(0);
        for (const s of chained) {
          const ps = drawCabinetSectionDims(m, { ...s, scale }, effectiveFrame(m.sectionPresets, s));
          for (const cabinet of Object.keys(m.cabinets)) {
            const own = ps.filter((p) => p.source.dimensionId?.startsWith(`cabinet:${cabinet}/`));
            expect([s.name, clashes(own, scale)]).toEqual([s.name, []]);
          }
        }
      }
    },
  );

  it(`${T}: číslo, které se vejde, zůstane uprostřed; ostatní leží nad nebo pod svým úsekem`, () => {
    const s = piece.find((x) => x.piece?.side === 'front');
    if (!s) throw new Error('chybí čelo');
    const ps = drawCabinetSectionDims(editor.model, s, effectiveFrame(editor.model.sectionPresets, s));
    const lines = ps.filter((p) => p.kind === 'line' && p.source.role === 'kótovací čára');
    const own = (t: Text) => {
      const l = lines.find((p) => p.source.dimensionId === t.source.dimensionId);
      const [a, b] = l?.kind === 'line' ? [l.points[0], l.points.at(-1)] : [];
      return a && b ? { x: (a.x + b.x) / 2, len: Math.abs(b.x - a.x) } : { x: NaN, len: NaN };
    };
    const row = numbers(ps).filter((t) => t.source.dimensionId?.includes('dílce-š'));
    expect(row.map((t) => t.text)).toEqual([
      '60',
      '18',
      '102',
      '20',
      '18',
      '964',
      '18',
      '20',
      '480',
      '18',
      '282',
    ]);
    for (const t of row) expect(Math.abs(t.at.x - own(t).x), t.text).toBeLessThan(s.scale);
    const base = row.find((t) => t.text === '964')?.at.y;
    for (const t of row.filter((x) => Number(x.text) > 100)) expect(t.at.y, t.text).toBe(base);
    expect(new Set(row.map((t) => Math.round(t.at.y))).size).toBeGreaterThan(1);
  });

  it(`${T}: „2“ vedle „40“ se nečte jako „240“ – mezi čísly v řadě je mezera a k odsunutému vede čárka`, () => {
    const s = piece.find((x) => x.piece?.side === 'left');
    if (!s) throw new Error('chybí bok');
    const ps = drawCabinetSectionDims(editor.model, s, effectiveFrame(editor.model.sectionPresets, s));
    const row = numbers(ps).filter((t) => t.source.dimensionId?.includes('dílce-š'));
    const [two, forty] = ['2', '40'].map((x) => row.find((t) => t.text === x));
    if (!two || !forty) throw new Error('chybí úsek 2 nebo 40');
    const half = (t: Text) => (textWidth(t.text, t.heightMm) * s.scale) / 2;
    if (two.at.y === forty.at.y)
      expect(Math.abs(two.at.x - forty.at.x) - half(two) - half(forty)).toBeGreaterThan(s.scale);
    const leaders = (t: Text) =>
      ps.filter((p) => p.source.dimensionId === t.source.dimensionId && p.source.role === 'čárka k číslu');
    expect([leaders(two).length, leaders(forty).length]).toEqual([1, 0]);
  });

  it(`${T}: čárka odsunutého čísla k němu vede i po otočení kresby na listu`, () => {
    let seen = 0;
    for (const sheet of Object.values(editor.model.sheets))
      for (const rotation of [0, 90, 180, 270]) {
        for (const d of sheet.drawings) if (d.source.kind !== 'view3d') run('sheet.rotateDrawing', { sheetId: sheet.id, drawingId: d.id, rotation }); // prettier-ignore
        for (const { content } of composeSheet(editor.model, sheet.id)?.drawings ?? [])
          for (const l of content?.primitives ?? []) {
            if (!content || l.kind !== 'line' || l.source.role !== 'čárka k číslu') continue;
            const t = numbers(content.primitives).find((x) => x.source.dimensionId === l.source.dimensionId);
            const end = l.points.at(-1);
            if (!t || !end) throw new Error('čárka bez čísla');
            seen++;
            const far = Math.hypot(end.x - t.at.x, end.y - t.at.y) / content.scale;
            expect(far, `${t.text}, ${rotation}°`).toBeLessThan(t.heightMm);
          }
      }
    expect(seen).toBeGreaterThan(3);
  });

  it(`${T}: na listu se čísla nekryjí ani po otočení kresby`, () => {
    for (const sheet of Object.values(editor.model.sheets))
      for (const rotation of [0, 90, 180, 270]) {
        for (const d of sheet.drawings) if (d.source.kind !== 'view3d') run('sheet.rotateDrawing', { sheetId: sheet.id, drawingId: d.id, rotation }); // prettier-ignore
        for (const p of composeSheet(editor.model, sheet.id)?.drawings ?? [])
          if (p.content) expect(clashes(p.content.primitives, p.content.scale), `${rotation}°`).toEqual([]);
      }
  });
});
