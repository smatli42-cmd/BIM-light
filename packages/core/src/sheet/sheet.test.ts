// Výkresy V2 (návrh výkresových listů 3.3–3.7): složky a číslování, umístění pohledu, živá kresba, razítko
// z informací o projektu, přichycení a projekční vazba. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { composeSheet } from './compose.ts';
import { sheetFieldValue, sheetName } from './fields.ts';
import { SHEET_FOLDER_PRESETS, sheetNumber, sheetOfCount } from './folders.ts';
import { frameRect, paperSize, type Rect } from './formats.ts';
import { drawingRect } from './layout.ts';
import { snapDrawing } from './snap.ts';
import { TITLE_BLOCK_CZ_FIELDS } from './title-block.ts';

const T = 'navrh-vykresove-listy';

function setup() {
  const h = houseEditor();
  const ids = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const [folderId] = ids('sheetFolder.create', { preset: 'architektura' });
  const storeyOf = (viewId: string) => h.editor.model.views[viewId]?.storeyId as string;
  return { ...h, ids, folderId: folderId as string, storeyOf, m: () => h.editor.model };
}

const texts = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const sheet = (m: Model, id: string) => m.sheets[id] ?? (undefined as never);

describe('výkresy V2 – složky, číslování, umístění', () => {
  it(`${T} / 3.3: podlaží rovnou na výkres = uložený pohled + nový výkres ve složce, jeden krok Zpět`, () => {
    const s = setup();
    const [sheetId, viewId, drawingId] = s.ids('sheet.place', {
      folderId: s.folderId,
      source: { kind: 'storey', id: s.storeyOf(s.viewId) },
    });
    const m = s.m();
    expect(m.views[viewId as string]).toMatchObject({ saved: true });
    const sh = sheet(m, sheetId as string);
    expect(sh.drawings.map((d) => d.id)).toEqual([drawingId]);
    expect(sheetNumber(m, sh)).toBe('D.1.1.01');
    expect(sheetName(m, sh)).toBe(m.views[viewId as string]?.name);
    s.editor.undo();
    expect(s.m().sheets[sheetId as string]).toBeUndefined();
    expect(s.m().views[viewId as string]).toBeUndefined();
  });

  it('zkušební stavby 4-10: výkres s půdorysem a tabulkou se jmenuje podle půdorysu, i když je tabulka první', () => {
    const s = setup();
    const [sheetId] = s.ids('sheet.create', { folderId: s.folderId });
    const schedule = Object.values(s.m().schedules)[0]!;
    s.ids('sheet.place', { sheetId, source: { kind: 'schedule', id: schedule.id } });
    const name = () => sheetName(s.m(), sheet(s.m(), sheetId as string));
    expect(name()).toBe(schedule.name);
    s.ids('sheet.place', { sheetId, source: { kind: 'storey', id: s.storeyOf(s.viewId) } });
    const plan = sheet(s.m(), sheetId as string).drawings.find((d) => d.source.kind === 'view')!;
    expect(name()).toBe(s.m().views[plan.source.id]?.name);
  });

  it('zkušební stavby 4-11: nová kresba ani nadpis tabulky nepřekryjí titulek kresby, která už na výkrese je', () => {
    const s = setup();
    const [sheetId] = s.ids('sheet.create', { folderId: s.folderId });
    s.ids('sheet.update', { sheetId, format: { key: 'A2', landscape: true } });
    s.ids('sheet.place', { sheetId, source: { kind: 'storey', id: s.storeyOf(s.viewId) } });
    for (const x of Object.values(s.m().schedules).slice(0, 6))
      s.ids('sheet.place', { sheetId, source: { kind: 'schedule', id: x.id } });
    const c = composeSheet(s.m(), sheetId as string)!;
    const free = (a: Rect, b: Rect) =>
      a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h;
    const covered = c.drawings.flatMap((a) =>
      c.drawings.flatMap((b) =>
        a !== b && a.title && !(free(a.title.rect, b.rect) && (!b.title || free(a.title.rect, b.title.rect)))
          ? [`${a.title.text} × ${b.title?.text ?? ''}`]
          : [],
      ),
    );
    expect(covered).toEqual([]);
  });

  it('zkušební stavby 4-11: titulek širší než kresba nezasáhne do kresby ani titulku vedle', () => {
    const s = setup();
    const [sheetId] = s.ids('sheet.create', { folderId: s.folderId });
    for (let i = 0; i < 3; i++) {
      const [id] = s.ids('section.create', {
        kind: 'section',
        name: `Řez s hodně dlouhým názvem číslo ${i + 1}`,
        points: [
          { x: 1000 + i * 100, y: -500 },
          { x: 1000 + i * 100, y: 1500 },
        ],
      });
      // První leží ručně kousek od levého okraje: vlevo se vejde kresba, ne její titulek.
      s.ids('sheet.place', {
        sheetId,
        source: { kind: 'section', id },
        ...(i ? {} : { at: { x: 100, y: 220 } }),
      });
    }
    const all = composeSheet(s.m(), sheetId as string)!.drawings;
    const boxes = all.map((d) => [d.rect, d.title!.rect]);
    expect(all.some((d) => d.title!.rect.w > d.rect.w)).toBe(true);
    const free = (a: Rect, b: Rect) =>
      a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h;
    const hits = boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .flatMap((b, j) => (a.every((x) => b.every((y) => free(x, y))) ? [] : [[i, i + 1 + j]])),
    );
    expect(hits).toEqual([]);
  });

  it(`${T} / 3.4: pořadí ve složce číslo přepočítá, ruční číslo zůstane, titulní list se nečísluje`, () => {
    const s = setup();
    const [a] = s.ids('sheet.create', { folderId: s.folderId, name: 'A' });
    const [b] = s.ids('sheet.create', { folderId: s.folderId, name: 'B' });
    const num = (id?: string) => sheetNumber(s.m(), sheet(s.m(), id as string));
    expect([num(a), num(b)]).toEqual(['D.1.1.01', 'D.1.1.02']);
    s.ids('sheet.move', { sheetId: b, index: 0 });
    expect([num(a), num(b)]).toEqual(['D.1.1.02', 'D.1.1.01']);
    s.ids('sheet.update', { sheetId: a, number: 'D.1.1.99' });
    s.ids('sheet.move', { sheetId: a, index: 0 });
    expect([num(a), num(b)]).toEqual(['D.1.1.99', 'D.1.1.02']);
    const [title] = s.ids('sheet.create', { folderId: s.folderId, name: 'Titulní list' });
    s.ids('sheet.update', { sheetId: title, unnumbered: true });
    expect(num(title)).toBe('');
    expect(sheetOfCount(s.m(), sheet(s.m(), b as string))).toEqual({ index: 2, count: 2 });
    s.ids('sheetFolder.update', { folderId: s.folderId, prefix: 'A', digits: 3 });
    expect(num(b)).toBe('A.002');
  });

  it(`${T} / 3.4: ruční číslo, které už má jiný výkres, se odmítne s hláškou a číslo se nezmění`, () => {
    const s = setup();
    const [a] = s.ids('sheet.create', { folderId: s.folderId, name: 'A' });
    const [b] = s.ids('sheet.create', { folderId: s.folderId, name: 'B' });
    s.ids('sheet.update', { sheetId: a, number: 'D.1.1.10' });
    const before = s.m();
    const dup = s.editor.execute('sheet.update', { sheetId: b, number: ' d.1.1.10 ' });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error.message).toContain('D.1.1.10');
    expect(s.m()).toBe(before);
    // I automatické číslo jiného výkresu je obsazené (B má teď D.1.1.02, A ruční D.1.1.10).
    expect(s.editor.execute('sheet.update', { sheetId: a, number: 'D.1.1.02' }).ok).toBe(false);
    // Vlastní číslo znovu zapsat jde.
    expect(s.editor.execute('sheet.update', { sheetId: a, number: 'D.1.1.10' }).ok).toBe(true);
  });

  it('revize 2026-12-24 / 19: automatické číslo přeskočí číslo ručně zadané u jiného výkresu', () => {
    const s = setup();
    const add = (name: string) => s.ids('sheet.create', { folderId: s.folderId, name })[0] as string;
    const num = (id: string) => sheetNumber(s.m(), sheet(s.m(), id));
    const a = add('A');
    const b = add('B');
    s.ids('sheet.update', { sheetId: a, number: 'd.1.1.03' });
    const c = add('C');
    const d = add('D');
    // C by podle pořadí mělo 03, to má ručně A; D pokračuje za ním a nikdo nemá totéž.
    expect([a, b, c, d].map(num)).toEqual(['d.1.1.03', 'D.1.1.02', 'D.1.1.04', 'D.1.1.05']);
    s.ids('sheet.update', { sheetId: a, number: null });
    expect([a, b, c, d].map(num)).toEqual(['D.1.1.01', 'D.1.1.02', 'D.1.1.03', 'D.1.1.04']);
    // Ruční číslo za automatickým: první výkres ho přeskočí, třetí zůstane podle pořadí.
    s.ids('sheet.update', { sheetId: b, number: 'X' });
    s.ids('sheet.move', { sheetId: b, index: 0 });
    s.ids('sheet.update', { sheetId: b, number: 'D.1.1.01' });
    expect([b, a, c, d].map(num)).toEqual(['D.1.1.01', 'D.1.1.02', 'D.1.1.03', 'D.1.1.04']);
  });

  it(`${T} / 3.4: smazání složky nechá výkresy bez složky; předvolby mají i Atypy a Interiér (interiér 4.7)`, () => {
    const s = setup();
    const [a] = s.ids('sheet.create', { folderId: s.folderId });
    s.ids('sheetFolder.delete', { folderId: s.folderId });
    expect(sheet(s.m(), a as string).folderId).toBeNull();
    expect(sheetNumber(s.m(), sheet(s.m(), a as string))).toBe('01');
    expect(SHEET_FOLDER_PRESETS.map((p) => p.name)).toEqual(expect.arrayContaining(['Atypy', 'Interiér']));
  });

  it(`${T} / 3.3: stejný pohled dvakrát na jeden výkres nejde, chybějící pohled se odmítne`, () => {
    const s = setup();
    const [sheetId] = s.ids('sheet.create', {});
    s.ids('sheet.place', { sheetId, source: { kind: 'section', id: s.sectionId } });
    expect(
      s.editor.execute('sheet.place', { sheetId, source: { kind: 'section', id: s.sectionId } }).ok,
    ).toBe(false);
    expect(s.editor.execute('sheet.place', { sheetId, source: { kind: 'view', id: 'nic' } }).ok).toBe(false);
    // Pracovní okno podlaží není uložený pohled – umístit jde jen přes podlaží (uloží se).
    expect(s.editor.execute('sheet.place', { sheetId, source: { kind: 'view', id: s.viewId } }).ok).toBe(
      false,
    );
  });
});

describe('výkresy V2 – živá kresba a razítko', () => {
  it(`${T} / 3.5, Rozhodl Code 1–4: kresba je živá – měřítko pohledu změní velikost, smazaný pohled = „chybí pohled“`, () => {
    const s = setup();
    const [sheetId, viewId] = s.ids('sheet.place', { source: { kind: 'storey', id: s.storeyOf(s.viewId) } });
    const rect = () => drawingRect(s.m(), sheet(s.m(), sheetId as string).drawings[0] as never);
    const before = rect();
    s.ids('view.setScale', { viewId, scale: (s.m().views[viewId as string]?.scale ?? 50) * 2 });
    // Konstrukce se zmenší na polovinu; texty a odsazení kót jsou v mm papíru, proto jen přibližně.
    expect(rect().w).toBeGreaterThan(before.w * 0.4);
    expect(rect().w).toBeLessThan(before.w * 0.6);
    s.ids('view.delete', { viewId });
    const c = composeSheet(s.m(), sheetId as string);
    expect(c?.drawings[0]?.content).toBeNull();
    expect(texts(c?.paper.primitives ?? [])).toContain('chybí pohled');
  });

  it(`${T} / 3.6: Razítko CZ se vyplní z informací o projektu, údaje výkresu je přepíšou`, () => {
    const s = setup();
    s.ids('project.setInfo', {
      values: {
        projectName: 'Dům Vzor',
        drawnBy: 'J. Vzor',
        clientName: 'Pavla Vzorová',
        date: '2026-12-11',
      },
    });
    const [sheetId] = s.ids('sheet.place', {
      folderId: s.folderId,
      source: { kind: 'storey', id: s.storeyOf(s.viewId) },
    });
    const all = () => texts(composeSheet(s.m(), sheetId as string)?.paper.primitives ?? []);
    expect(all()).toEqual(
      expect.arrayContaining(['Dům Vzor', 'J. Vzor', 'Pavla Vzorová', '11. 12. 2026', 'D.1.1.01']),
    );
    expect(all()).toContain('Architektonicko-stavební řešení');
    s.ids('sheet.update', { sheetId, data: { drawnBy: 'K. Jiný' } });
    expect(all()).toContain('K. Jiný');
    s.ids('sheet.update', { sheetId, data: { drawnBy: null } });
    expect(all()).toContain('J. Vzor');
    const sh = sheet(s.m(), sheetId as string);
    for (const key of TITLE_BLOCK_CZ_FIELDS) expect(typeof sheetFieldValue(s.m(), sh, key)).toBe('string');
  });

  it(`${T} / 3.4: měřítko do razítka – jedno „1:50“, víc „dle výkresu“; titulek kresby jde přepsat a vypnout`, () => {
    const s = setup();
    const [sheetId, viewId, drawingId] = s.ids('sheet.place', {
      source: { kind: 'storey', id: s.storeyOf(s.viewId) },
    });
    s.ids('view.setScale', { viewId, scale: 50 });
    const value = () => sheetFieldValue(s.m(), sheet(s.m(), sheetId as string), 'sheetScale');
    expect(value()).toBe('1:50');
    s.ids('section.update', { sectionId: s.sectionId, scale: 100 });
    s.ids('sheet.place', { sheetId, source: { kind: 'section', id: s.sectionId } });
    expect(value()).toBe('dle výkresu');
    s.ids('sheet.setDrawingTitle', {
      sheetId,
      drawingId,
      title: '{Číslo kresby}  Půdorys přízemí  {Měřítko}',
    });
    const all = () => texts(composeSheet(s.m(), sheetId as string)?.paper.primitives ?? []);
    expect(all()).toContain('1  Půdorys přízemí  1:50');
    s.ids('sheet.setDrawingTitle', { sheetId, drawingId, showTitle: false });
    expect(all().some((t) => t.includes('Půdorys přízemí'))).toBe(false);
  });

  it(`${T} / 3.7: formát A4×3 je naležato 630 × 297, okraje 20 / 10 mm; pera listu z nastavení zobrazení`, () => {
    expect(paperSize({ key: 'A4x3', landscape: false })).toEqual({ width: 630, height: 297 });
    expect(frameRect({ key: 'A4', landscape: false })).toEqual({ x: 20, y: 10, w: 180, h: 277 });
    const s = setup();
    const [sheetId] = s.ids('sheet.create', {});
    const frame = () =>
      composeSheet(s.m(), sheetId as string)?.paper.primitives.find((p) => p.source.role === 'frame');
    const pen = () => {
      const f = frame();
      return f?.kind === 'line' ? f.stroke.pen : undefined;
    };
    expect(pen()).toBe(5);
    const m = s.m();
    const changed = { ...m, display: { ...m.display, sheetGraphics: { framePen: 6 } } };
    expect(
      composeSheet(changed, sheetId as string)?.paper.primitives.find((p) => p.source.role === 'frame'),
    ).toMatchObject({
      stroke: { pen: 6 },
    });
  });
});

describe('výkresy V2 – přichycení', () => {
  it(`${T} / 3.5: tah se přichytí k okraji rámečku, Alt (free) bez přichycení`, () => {
    const s = setup();
    const [sheetId, , drawingId] = s.ids('sheet.place', {
      source: { kind: 'storey', id: s.storeyOf(s.viewId) },
    });
    const sh = sheet(s.m(), sheetId as string);
    const d = sh.drawings[0] as never as { at: { x: number; y: number } };
    const r = drawingRect(s.m(), sh.drawings[0] as never);
    const frame = frameRect(sh.format);
    const near = { x: d.at.x - (r.x - frame.x) + 1.5, y: d.at.y };
    const snapped = snapDrawing(s.m(), sh, drawingId as string, near, 3);
    expect(snapped.at.x).toBeCloseTo(near.x - 1.5, 6);
    expect(snapped.guides[0]).toMatchObject({ axis: 'x', kind: 'frame' });
    expect(snapDrawing(s.m(), sh, drawingId as string, near, 3, true).at).toEqual(near);
  });

  it(`${T} / 3.5: projekční vazba – dva půdorysy stejného měřítka pod sebou mají stejné x modelu`, () => {
    const s = setup();
    const [sheetId, , first] = s.ids('sheet.place', {
      source: { kind: 'storey', id: s.storeyOf(s.viewId) },
      at: { x: 150, y: 200 },
    });
    const [, second] = s.ids('sheet.place', {
      sheetId,
      source: { kind: 'storey', id: s.storeyOf(s.otherViewId) },
      at: { x: 300, y: 80 },
    });
    const sh = sheet(s.m(), sheetId as string);
    const [a, b] = sh.drawings;
    if (!a || !b || a.id !== first) throw new Error('kresby chybí');
    const scale = s.m().views[a.source.id as string]?.scale ?? 1;
    const targetX = a.at.x - a.anchor.x / scale + b.anchor.x / scale;
    const res = snapDrawing(s.m(), sh, second as string, { x: targetX + 2, y: 80 }, 3);
    expect(res.at.x).toBeCloseTo(targetX, 6);
    expect(res.guides.find((g) => g.axis === 'x')?.kind).toBe('projection');
  });
});
