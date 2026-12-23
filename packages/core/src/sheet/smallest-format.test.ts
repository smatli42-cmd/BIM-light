// Nejmenší formát (STAV-vykresy V3 bod 11): nejmenší formát z tabulky, do kterého se vejdou kresby, texty
// a razítko; poloha obsahu vůči pravému dolnímu rohu rámečku zůstane. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { composeSheet } from './compose.ts';
import { contentReach } from './fit-format.ts';
import { frameRect } from './formats.ts';

const T = 'navrh-vykresove-listy';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const [sheetId] = run('sheet.create', { name: 'Poznámky', format: { key: 'A0', landscape: true } });
  return { ...h, run, sheetId: sheetId as string };
}

/** Polohy obsahu vůči pravému dolnímu rohu rámečku. */
function fromCorner(h: ReturnType<typeof setup>) {
  const c = composeSheet(h.editor.model, h.sheetId);
  const right = (c?.frame.x ?? 0) + (c?.frame.w ?? 0);
  const texts = (c?.paper.primitives ?? []).flatMap((p) =>
    p.kind === 'text' && p.source.role !== 'titleBlock' ? [p] : [],
  );
  return texts.map((p) => ({ x: Math.round(p.at.x - right), y: Math.round(p.at.y) }));
}

describe('nejmenší formát', () => {
  it(`${T} / V3 bod 11: text u razítka na A0 → A4 naležato (dnešní orientace, razítko CZ 180 mm se vejde), poloha od rohu zůstane`, () => {
    const h = setup();
    h.run('draft.create', {
      sheetId: h.sheetId,
      shape: { kind: 'text', at: { x: 1100, y: 90 }, text: 'Pozn. 1', height: 3.5 },
    });
    const before = fromCorner(h);
    h.run('sheet.fitFormat', { sheetId: h.sheetId });
    const f = h.editor.model.sheets[h.sheetId]?.format;
    expect(f).toEqual({ key: 'A4', landscape: true }); // nejdřív dnešní orientace
    expect(fromCorner(h)).toEqual(before);
    h.editor.undo();
    expect(h.editor.model.sheets[h.sheetId]?.format.key).toBe('A0');
  });

  it(`${T} / V3 bod 11: obsah vyšší než A3 na šířku → A2; vše uvnitř rámečku nového formátu`, () => {
    const h = setup();
    h.run('draft.create', {
      sheetId: h.sheetId,
      shape: { kind: 'line', a: { x: 900, y: 40 }, b: { x: 900, y: 340 } },
    });
    h.run('sheet.fitFormat', { sheetId: h.sheetId });
    const f = h.editor.model.sheets[h.sheetId]?.format;
    expect(f?.key).toBe('A2');
    const reach = contentReach(h.editor.model, h.sheetId);
    const fr = frameRect(f ?? { key: 'A2', landscape: true });
    expect(reach?.up).toBeLessThanOrEqual(fr.h);
    expect(reach?.left).toBeLessThanOrEqual(fr.w);
  });

  it(`${T} / kontrola V3: výška textu se počítá – text, který by přečníval horní okraj A3 naležato, vede na A3 nastojato`, () => {
    const h = setup();
    // Rámeček A3 naležato je vysoký 277 mm (y 10–287): text 10 mm s kotvou na y 284 by nahoře přečníval.
    h.run('draft.create', {
      sheetId: h.sheetId,
      shape: { kind: 'text', at: { x: 1100, y: 284 }, text: 'X', height: 10 },
    });
    h.run('sheet.fitFormat', { sheetId: h.sheetId });
    expect(h.editor.model.sheets[h.sheetId]?.format).toEqual({ key: 'A3', landscape: false });
  });

  it(`${T} / kontrola V3: výkres, který už má nejmenší formát, se nezmění (žádný prázdný krok Zpět)`, () => {
    const h = setup();
    h.run('sheet.fitFormat', { sheetId: h.sheetId });
    expect(h.editor.execute('sheet.fitFormat', { sheetId: h.sheetId }).ok).toBe(false);
  });

  it(`${T} / V3 bod 11: posune se i značka 2D na výkrese (revize 2026-12-24 RV-1)`, () => {
    const h = setup();
    const [blockId] = h.run('block.create', { name: 'Sever', purpose: 'symbol', units: 'paper' });
    h.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 20 } } });
    const [symbolId] = h.run('symbol.place', { sheetId: h.sheetId, blockId, at: { x: 1100, y: 90 } });
    const right = () => {
      const c = composeSheet(h.editor.model, h.sheetId);
      const at = h.editor.model.symbols[symbolId as string]?.at;
      return (c?.frame.x ?? 0) + (c?.frame.w ?? 0) - (at?.x ?? 0);
    };
    const before = right();
    h.run('sheet.fitFormat', { sheetId: h.sheetId });
    expect(h.editor.model.sheets[h.sheetId]?.format.key).not.toBe('A0');
    expect(right()).toBeCloseTo(before, 6);
  });
});
