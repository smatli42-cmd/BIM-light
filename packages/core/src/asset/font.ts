// Text jako plochy (atyp A6): obrysy písmen z font-data.ts. Stejné obrysy kreslí 3D, výkres i export, takže šířka textu
// nezávisí na písmech v počítači.
import type { Vec2 } from '../geometry/index.ts';
import { GLYPHS } from './font-data.ts';
import { fillRegion, shapesOf } from './regions.ts';
import type { Art, ArtShape } from './types.ts';

/** Výška verzálky v jednotkách písma. */
export const CAP = 996;
export const TEXT_MAX = 80;
const SPACE = 260;
const TOL_STEPS = 5;

/** Obrysy znaku: `m x y`, `l x y`, `q x y řídicí x y`. */
function ringsOf(o: string): Vec2[][] {
  const t = o.split(' ');
  const rings: Vec2[][] = [];
  let [cur, p]: [Vec2[], Vec2] = [[], { x: 0, y: 0 }];
  const pt = (i: number): Vec2 => ({ x: Number(t[i]), y: Number(t[i + 1]) });
  for (let i = 0; i < t.length;) {
    const cmd = t[i];
    if (cmd === 'm') rings.push((cur = [(p = pt(i + 1))]));
    else if (cmd === 'l') cur.push((p = pt(i + 1)));
    else if (cmd === 'q') {
      const [a, to, c] = [p, pt(i + 1), pt(i + 3)];
      for (let k = 1; k <= TOL_STEPS; k++) {
        const s = k / TOL_STEPS;
        const [u, v, w] = [(1 - s) ** 2, 2 * s * (1 - s), s * s];
        cur.push({ x: u * a.x + v * c.x + w * to.x, y: u * a.y + v * c.y + w * to.y });
      }
      p = to;
    } else return rings;
    i += cmd === 'q' ? 5 : 3;
  }
  return rings;
}

const cache = new Map<string, readonly ArtShape[]>();
function glyph(ch: string): readonly ArtShape[] {
  let g = cache.get(ch);
  if (!g) {
    const o = GLYPHS[ch]?.[1];
    g = o ? shapesOf('#000000', fillRegion(ringsOf(o), false)) : [];
    cache.set(ch, g);
  }
  return g;
}

/** Znaky, které písmo nemá (hláška místo tiše vynechaného písmene). */
export const missingChars = (text: string): string[] =>
  [...new Set(text)].filter((c) => c !== ' ' && !GLYPHS[c]);

const texts = new Map<string, Art>();

/** Text jako kresba: šířka od kraje prvního k okraji posledního písmene, výška = výška velkých písmen. */
export function textArt(text: string): Art {
  const known = texts.get(text);
  if (known) return known;
  let x = 0;
  const shapes: ArtShape[] = [];
  for (const ch of text) {
    for (const s of glyph(ch))
      shapes.push({ ...s, rings: s.rings.map((r) => r.map((v, i) => (i % 2 ? v : v + x))) });
    x += GLYPHS[ch]?.[0] ?? SPACE;
  }
  const xs = shapes.flatMap((s) => (s.rings[0] ?? []).filter((_, i) => i % 2 === 0));
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const art: Art = shapes.length
    ? {
        ...{ width: x1 - x0, height: CAP },
        shapes: shapes.map((s) => ({
          ...s,
          rings: s.rings.map((r) => r.map((v, i) => (i % 2 ? v : v - x0))),
        })),
      }
    : { width: CAP, height: CAP, shapes: [] };
  if (texts.size > 200) texts.clear();
  texts.set(text, art);
  return art;
}
