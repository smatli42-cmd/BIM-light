// Kóty z PDF bez hladin po testu obslužného pultu (fronta-nalezu-2 PK-3): otočené texty kót rozložené na
// jednotlivé znaky (každý znak s vlastní maticí, jak je vyvádí CAD) se slepí; měřítko z kót mimo 1:1–1:500
// se nenabízí; jiné měřítko v textu než z kót je rozpor. Vymyšlená data.
import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { sheetDims } from './dim-report.ts';
import { sheetLayout } from './regions.ts';
import { dimCol, dimRow, merge, outline, rect } from './test-dims.ts';
import { sheet, text, v } from './test-sheet.ts';
import type { RawText } from './types.ts';

const P = 'fronta-nalezu-2';

/** Text rozložený na znaky podél svého směru (jako CAD bez spojeného řetězce). */
function perChar(t: RawText): RawText[] {
  const a = (t.angle * Math.PI) / 180;
  const cw = t.width / t.str.length;
  return [...t.str].map((ch, k) => ({
    ...t,
    str: ch,
    width: cw,
    at: v(t.at.x + Math.cos(a) * cw * k, t.at.y + Math.sin(a) * cw * k),
  }));
}

function counter(split: boolean, label = 'POHLED 1:25', stray = false) {
  const col = dimCol([180, 204, 222], 160, -1, 25);
  const all = merge(
    { paths: [outline(rect(30, 180, 120, 42))], texts: [] },
    dimRow([30, 54, 102, 150], 172, 1, 25),
    { paths: col.paths, texts: split ? col.texts.flatMap(perChar) : col.texts },
    { paths: [], texts: [text(label, v(30, 230), 4)] },
    // Zbloudilá číslice nad samostatnou kótou: 5 ÷ 24 mm = 1:0,2.
    stray ? dimRow([30, 54], 160, 1, 25, [5]) : { paths: [], texts: [] },
  );
  return cleanSheet(sheet(all.paths, all.texts, []));
}

const report = (s: ReturnType<typeof counter>) => sheetDims(s, sheetLayout(s))[0];

describe(`${P}: kóty z PDF bez hladin`, () => {
  it(`${P} PK-3: otočený text kóty rozložený na číslice se slepí – kóty 600 a 450, ne 6, 0, 0`, () => {
    const r = report(counter(true));
    // Řada 600, 1200, 1200 a svislá 600, 450.
    expect(r?.dims.map((d) => d.value).sort((a, b) => a - b)).toEqual([450, 600, 600, 1200, 1200]);
    expect(r?.scale).toBe(25);
  });

  it(`${P} PK-3: měřítko z kót mimo 1:1–1:500 se nenabízí`, () => {
    const r = report(counter(false, 'POHLED', true));
    expect(r?.scale).toBe(25);
    expect(r?.candidates.every((c) => c.scale >= 1 && c.scale <= 500)).toBe(true);
  });

  it(`${P} PK-3: text s jiným měřítkem než kóty je rozpor`, () => {
    const r = report(counter(false, 'POHLED 1:20'));
    expect(r?.scale).toBe(25);
    expect(r?.conflict).toMatch(/1:25.*1:20/);
    expect(r?.summary).toContain('rozpor');
  });
});
