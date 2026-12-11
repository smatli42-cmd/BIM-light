// Automatické kóty skříně v pohledu a řezu (návrh nábytku N2, vzor kap. 3a; E3 kóty): řetěz po dílcích,
// čela se spárami a „1/2“, celkové, poloha úchytky; v editoru celkové čela dělají kóty-políčka.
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
  it(`${P} + připomínka uživatele (kóty 4): čelo – řetěz světlostí bez tlouštěk desek (964, ne 18), svisle sokl 80; dvě stejná dvířka „1/2“`, () => {
    const { f, id } = cab();
    const d = drawCabinetEditorView(f.model, id, 'front').primitives;
    expect(texts(d, 'dílce-š')).toEqual(['964']);
    expect(texts(d, 'dílce-v')).not.toContain('18');
    expect(texts(d, 'dílce-v')[0]).toBe('80');
    expect(texts(d, 'čela-š').filter((t) => t === '1/2')).toHaveLength(2);
    // Celkové rozměry čela kreslí editor sám (kóty-políčka), v kresbě editoru nejsou.
    expect(texts(d, 'celková-š')).toEqual([]);
  });

  it(`${P}: řez – celková hloubka a výška, řetěz hloubky po dílcích (záda, dvířka)`, () => {
    const { f, id } = cab();
    const d = drawCabinetEditorView(f.model, id, 'section').primitives;
    expect(texts(d, 'celková-š')).toEqual(['600']);
    expect(texts(d, 'celková-v')).toEqual(['2 000']);
    // Hloubka: světlost mezi zády a dvířky; tloušťky zad a dvířek se nekótují.
    expect(texts(d, 'dílce-š').length).toBeGreaterThanOrEqual(1);
    expect(texts(d, 'dílce-š')).not.toContain('18');
    expect(texts(d, 'čela-š')).toEqual([]);
  });

  it(`${P}: úchytka – kóta od horní hrany dvířek ke středu madla`, () => {
    const { f, id } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [], handle: { kind: 'knob' } });
    const d = drawCabinetEditorView(f.model, id, 'front').primitives;
    const h = d.filter((p) => p.kind === 'text' && String(p.source.dimensionId ?? '').includes(':úchytka-'));
    expect(h.length).toBe(2);
  });

  it(`${P}: kontrola – v řezu projektu (jemná) kóty má, natočená o 30° k řezu je nemá`, () => {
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
    expect(dims().length).toBeGreaterThan(0);
    f.run('cabinet.update', { cabinetId: id, angle: 30 });
    expect(dims()).toEqual([]);
  });

  it(`${P}: ve stylu jde položka Kóty skříně vypnout (display.setItems)`, () => {
    const { f, id } = cab();
    expect(texts(drawCabinetEditorView(f.model, id, 'front').primitives, 'dílce-š').length).toBeGreaterThan(
      0,
    );
    for (const styleId of Object.keys(f.model.display.styles))
      f.run('display.setItems', { styleId, items: { 'cabinet.viewDims': { visible: false } } });
    expect(texts(drawCabinetEditorView(f.model, id, 'front').primitives, 'dílce-š')).toEqual([]);
  });

  it(`připomínka uživatele (kóty 4): automatické kóty v celých mm i u desetinné šířky (1000,4)`, () => {
    const { f, id } = cab();
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1000.4 });
    const d = drawCabinetEditorView(f.model, id, 'front').primitives;
    const all = d.filter(
      (p) => p.kind === 'text' && String(p.source.dimensionId ?? '').startsWith(`cabinet:${id}/`),
    );
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) expect(p.kind === 'text' && /^(\d|\s|\/)+$/.test(p.text)).toBe(true);
  });
});
