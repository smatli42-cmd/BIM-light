// Automatické kóty skříně v pohledu a řezu (návrh nábytku N2, vzor kap. 3a; E3 kóty): jen hlavní kóty
// (rozhodnutí uživatele 2026-12-11 – 5); v editoru celkové čela dělají kóty-políčka.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { drawSection } from '../section/draw.ts';

const P = 'navrh-nabytek-na-miru 3a / E3 kóty skříně';

const texts = (ps: readonly Primitive[], key: string) =>
  ps
    .filter((p) => p.kind === 'text' && String(p.source.dimensionId ?? '').includes(`:${key}/`))
    .map((p) => (p.kind === 'text' ? p.text : ''));

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    plinth: 80,
    shelves: 2,
    doors: 2,
  });
  return { f, id: id as string };
}

describe('E3 – automatické kóty skříně', () => {
  it(`rozhodnutí uživatele 2026-12-11 – 5: jen hlavní kóty – čelo v editoru žádné (šířka a výška jsou kóty-políčka), řez jen celková hloubka; bez řetězů, spár a úchytek`, () => {
    const { f, id } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { template: 'handleKnob' } });
    const front = drawCabinetEditorView(f.model, id, 'front').primitives;
    expect(front.filter((p) => String(p.source.dimensionId ?? '').startsWith(`cabinet:${id}/`))).toEqual([]);
    const d = drawCabinetEditorView(f.model, id, 'section').primitives;
    expect(texts(d, 'celková-š')).toEqual(['600']);
    expect(texts(d, 'celková-v')).toEqual([]);
    for (const k of ['dílce-š', 'dílce-v', 'čela-š', 'čela-v']) expect(texts(d, k)).toEqual([]);
    expect(d.some((p) => String(p.source.dimensionId ?? '').includes(':úchytka-'))).toBe(false);
  });

  it(`${P} / připomínka uživatele 2026-12-12 („chci si to okotovat sam“): v řezu projektu výchozí žádné automatické kóty; zapnutá položka stylu je kreslí, natočená o 30° k řezu ne`, () => {
    const { f, id } = cab();
    const [sid] = f.run('section.create', { start: vec(-500, -300), end: vec(1500, -300), depth: 2000 });
    const fine = () => {
      const sec = f.model.sections[sid as string]!;
      const m = {
        ...f.model,
        sections: {
          ...f.model.sections,
          [sec.id]: { ...sec, local: { ...sec.local, detail: 'fine' as const } },
        },
      };
      return drawSection(m, sec.id);
    };
    const dims = () =>
      fine().primitives.filter((p) => String(p.source.dimensionId).startsWith(`cabinet:${id}/`));
    expect(dims()).toEqual([]);
    for (const styleId of Object.keys(f.model.display.styles))
      f.run('display.setItems', { styleId, items: { 'cabinet.viewDims': { visible: true } } });
    expect(dims().length).toBeGreaterThan(0);
    f.run('cabinet.update', { cabinetId: id, angle: 30 });
    expect(dims()).toEqual([]);
  });

  it(`${P}: editor skříně má celkovou hloubku vždy (vlastní úprava pohledu), i když styl kóty skříní vypne`, () => {
    const { f, id } = cab();
    const depth = () => texts(drawCabinetEditorView(f.model, id, 'section').primitives, 'celková-š');
    expect(depth()).toEqual(['600']);
    for (const styleId of Object.keys(f.model.display.styles))
      f.run('display.setItems', { styleId, items: { 'cabinet.viewDims': { visible: false } } });
    expect(depth()).toEqual(['600']);
  });

  it(`připomínka uživatele (kóty 4): automatické kóty v celých mm i u desetinné hloubky (600,4)`, () => {
    const { f, id } = cab();
    f.run('cabinet.setCorpus', { cabinetId: id, depth: 600.4 });
    expect(texts(drawCabinetEditorView(f.model, id, 'section').primitives, 'celková-š')).toEqual(['600']);
  });
});

describe('chyba 2026-12-12 – kóty skříní v řezu uživatele', () => {
  it(`zadání I1 / 0: zaškrtnuté „Kóty skříní po dílcích“ kreslí kóty i v řezu ve střední podrobnosti (výchozí řez)`, () => {
    const { f, id } = cab();
    const [sid] = f.run('section.create', { start: vec(-500, -300), end: vec(1500, -300), depth: 2000 });
    const dims = () =>
      drawSection(f.model, sid as string).primitives.filter((p) =>
        String(p.source.dimensionId).startsWith(`cabinet:${id}/`),
      );
    f.run('cabinet.setViewChains', { sectionId: sid, chains: true });
    const ts = dims().filter((p) => p.kind === 'text');
    expect(ts.some((p) => String(p.source.dimensionId).includes(':dílce-'))).toBe(true);
    expect(ts.some((p) => String(p.source.dimensionId).includes(':celková-'))).toBe(true);
  });
});
