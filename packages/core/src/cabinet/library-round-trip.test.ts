// Uložení do knihovny a zpátky beze ztráty (kontrola editorů 2026-12-29): každá skříň ukázek se zásuvkami,
// posuvnými dveřmi, zkosením, rohem, čalouněním a grafikou jde do knihovny skříní i do Moje atypy (druhý projekt)
// a vložený kus má stejné dílce i kování.
import { describe, expect, it } from 'vitest';
import { atypEntryObject } from '../atyp-library/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import type { Cabinet } from './types.ts';

const P = 'základ 21 / kontrola editorů';
const SAMPLES = ['atyp-grafika', 'posuvne-dvere', 'calouneni', 'menu-desky', 'vyklopy-nohy', 'atyp-a1'];

const editorOf = (model: Editor['model'], from: number) =>
  new Editor(model, { registry: createCoreRegistry(), newId: sequentialIds(from) });

const data = <T>(r: { ok: true; data: unknown } | { ok: false; error: { message: string } }): T => {
  if (!r.ok) throw new Error(r.error.message);
  return r.data as T;
};
const made = (r: ReturnType<Editor['execute']>): readonly string[] => {
  if (!r.ok) throw new Error(r.error.message);
  return r.created;
};

/** Řádky dílců a kování kusu bez identifikátorů. */
function rows(ed: Editor, cabinetId: string): string[] {
  const [one] = data<{ parts: object[]; fittings: object[] }[]>(ed.query('cabinet.parts', { cabinetId }));
  const plain = (x: object) =>
    JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k]) => !/(id|ids|mark)$/i.test(k))));
  return [...(one?.parts ?? []), ...(one?.fittings ?? [])].map(plain).sort();
}

const single = (ed: Editor): Cabinet[] =>
  Object.values(ed.model.cabinets).filter(
    (c) => !c.shared && !Object.values(ed.model.furnitureAssemblies).some((a) => a.memberIds.includes(c.id)),
  );

describe(`${P}: do knihovny a zpátky`, () => {
  it.each(SAMPLES)(`${P}: ukázka %s – skříň z knihovny má stejné dílce a kování`, (key) => {
    const ed = editorOf(buildSample(findSample(key)!, sequentialIds()), 500000);
    const all = single(ed);
    expect(all.length).toBeGreaterThan(0);
    for (const c of all) {
      const was = rows(ed, c.id);
      const [typeId] = made(ed.execute('cabinetType.save', { cabinetId: c.id, name: `T ${c.id}` }));
      const at = { storeyId: c.storeyId, point: c.position, angle: c.angle };
      const [back = ''] = made(ed.execute('cabinetType.place', { typeId, ...at }));
      expect(rows(ed, back), `knihovna skříní, ${c.mark}`).toEqual(was);

      const { kind, package: pkg } = data<{ kind: 'cabinet'; package: never }>(
        ed.query('atypLibrary.pack', { id: c.id }),
      );
      const head = { id: c.id, name: 'Z', kind, category: 'x', version: 1, savedAt: '' };
      const entry = JSON.parse(JSON.stringify(atypEntryObject({ ...head, package: pkg }))) as object;
      const other = editorOf(createEmptyProject(sequentialIds(900000), 'Druhý projekt'), 950000);
      const storeyId = Object.keys(other.model.storeys)[0];
      made(other.execute('atypLibrary.place', { entry, storeyId, point: { x: 0, y: 0 } }));
      expect(rows(other, Object.keys(other.model.cabinets)[0]!), `Moje atypy, ${c.mark}`).toEqual(was);
    }
  });

  it(`${P}: co na skříni leží, typ nenese, a uložení to řekne`, () => {
    const ed = editorOf(buildSample(findSample('predmet-funkce')!, sequentialIds()), 500000);
    const table = Object.values(ed.model.cabinets).find((c) => c.kind === 'table')!;
    const r = ed.execute('cabinetType.save', { cabinetId: table.id, name: 'Stůl' });
    expect(r.ok && r.notes?.join()).toMatch(/neuložilo.*Výklopný blok zásuvek.*Moje atypy/);
  });
});
