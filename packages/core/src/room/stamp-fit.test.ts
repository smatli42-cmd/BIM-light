// Razítko v úzké místnosti s podhledem: plocha a světlá výška na dvou řádcích (2026-12-27).
import { describe, expect, it } from 'vitest';
import { textWidth } from '../drawing/text-width.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { drawView } from '../view/draw-view.ts';
import { stampBoxInView } from './leader-view.ts';
import { roomGeometry } from './geometry.ts';

const P = 'navrh-podhledy / razítko v úzké místnosti';

const sample = () => {
  const m = buildSample(findSample('podhledy-rovne')!, sequentialIds());
  const view = Object.values(m.views)[0]!;
  const room = (number: string) => Object.values(m.rooms).find((r) => r.number === number)!;
  const texts = (number: string) =>
    drawView(m, view.id).primitives.flatMap((p) =>
      p.kind === 'text' && p.source.elementId === room(number).id ? [p] : [],
    );
  return { m, view, room, texts };
};

describe(P, () => {
  it(`${P}: chodba má výšku na druhém řádku a žádný řádek nepřesahuje stěny`, () => {
    const { m, view, room, texts } = sample();
    expect(texts('1.01').map((t) => t.text)).toEqual(['1.01', 'Chodba', '6,96 m²', 'sv. v. 2 400–2 800']);
    const xs = roomGeometry(m, room('1.01')).outline.map((p) => p.x);
    for (const t of texts('1.01')) {
      const half = (textWidth(t.text, t.heightMm) * view.scale) / 2;
      expect(t.at.x - half).toBeGreaterThan(Math.min(...xs));
      expect(t.at.x + half).toBeLessThan(Math.max(...xs));
    }
  });

  it(`${P}: v široké místnosti zůstane jeden řádek; razítko mimo místnost se nezalamuje`, () => {
    const { m, view, room, texts } = sample();
    expect(texts('1.02').at(-1)?.text).toBe('36,00 m²  sv. v. 2 650');
    const r = room('1.01');
    const out = { ...m, rooms: { ...m.rooms, [r.id]: { ...r, stampAt: { x: -9000, y: 0 } } } };
    const last = drawView(out, view.id).primitives.filter(
      (p) => p.kind === 'text' && p.source.elementId === r.id,
    );
    expect(last.map((p) => p.kind === 'text' && p.text)).toContain('6,96 m²  sv. v. 2 400–2 800');
  });

  it(`${P}: rámeček pro výběr a odkazovou čáru počítá se zalomeným řádkem`, () => {
    const { m, view, room, texts } = sample();
    const box = stampBoxInView(m, view, room('1.01'));
    const ys = texts('1.01').map((t) => t.at.y);
    expect(box.c.y + box.halfH).toBeGreaterThan(Math.max(...ys));
    expect(box.c.y - box.halfH).toBeLessThan(Math.min(...ys));
  });
});
