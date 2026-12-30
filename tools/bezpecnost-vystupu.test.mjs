// Text z cizího projektu nesmí ve výstupech přestat být textem (bezpečnost 2026-12-30): obrázek výkresu je jen kresba,
// v IFC nepřibude vlastní záznam a tabulka CSV nespustí vzorec. Stránku hlídá bezpecnost-webu.test.mjs.
import { describe, expect, it } from 'vitest';
import {
  buildSample,
  computeSchedule,
  defaultPenTable,
  drawingToSvg,
  drawSection,
  drawView,
  findSample,
  scheduleToCsv,
  sequentialIds,
} from '../packages/core/src/index.ts';
import { exportIfcReport } from '../packages/ifc/src/export.ts';
import { unsafePart } from '../apps/web/src/ui/kit/svg-html.ts';

const B = 'bezpečnost 2026-12-30';
const TEXTS =
  /^(name|note|notes|text|label|title|number|mark|description|code|value|caption|author|client|tag|manufacturer|article|comment)$/;
/** Znaky, které v obrázku, IFC a CSV něco znamenají. */
const SIGNS = `"'><b x="1">\\X\\n'#1);\n#9=IFCWALL('`;

const foreign = (key) =>
  JSON.parse(
    JSON.stringify(buildSample(findSample(key), sequentialIds()), (k, v) => {
      if (typeof v !== 'string') return v;
      if (/^#[0-9a-f]{6}$/i.test(v)) return `${v}"><b>`;
      return TEXTS.test(k) ? `=1+1${v}${SIGNS}` : v;
    }),
  );
const box = { min: { x: -50_000, y: -50_000 }, max: { x: 50_000, y: 50_000 } };

describe(`${B}: výstupy`, () => {
  for (const key of ['dum', 'vykres-linky', 'elektro']) {
    const m = foreign(key);
    it(`${B}: ${key} – výkres jako obrázek je jen kresba`, () => {
      const drawings = [
        ...Object.keys(m.views).map((id) => drawView(m, id)),
        ...Object.keys(m.sections).map((id) => drawSection(m, id)),
      ].filter((d) => d.primitives.length);
      expect(drawings.length).toBeGreaterThan(0);
      for (const d of drawings) {
        const { svg } = drawingToSvg({ ...d, scale: 100 }, { pens: defaultPenTable(), widthPx: 600, box });
        expect(unsafePart(svg)).toBeNull();
      }
    }, 30_000);

    it(`${B}: ${key} – v IFC nepřibude záznam z textu, v CSV není vzorec`, () => {
      const { text } = exportIfcReport(m);
      expect(text).toContain('=1+1');
      const data = text.slice(text.indexOf('DATA;')).split('\n').filter(Boolean);
      expect(data.filter((l) => !/^(DATA;|ENDSEC;|END-ISO.*|#\d+=\s*[A-Z0-9]+\(.*\);)\r?$/.test(l))).toEqual(
        [],
      );
      const cells = Object.values(m.schedules).flatMap((s) =>
        scheduleToCsv(computeSchedule(m, s)).split(/;|\r\n/),
      );
      expect(cells.filter((c) => /^"?[=@]/.test(c))).toEqual([]);
    }, 30_000);
  }
});
