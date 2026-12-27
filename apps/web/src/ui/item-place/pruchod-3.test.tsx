// Průchod nábytkem 3, drobnosti (schválené návrhy 2026-12-27): vybraná sestava zvýrazní i své čalounění, řada skříní
// neoznačí cizí skříň, náhled v Uložit do knihovny ukáže šikminu a čísla kót mají mezeru po tisících. Data vymyšlená.
import {
  assemblyPickIds,
  assemblyRows,
  atypEntryPreview,
  buildSample,
  cabinetRow,
  findSample,
  gapsIn,
  itemPickId,
  sequentialIds,
  type AtypEntry,
  type Cabinet,
  type ClipPackage,
  type FurnitureAssembly,
  type Id,
  type Item,
  type Sample,
} from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { assemblyExtras } from '../../render/outlines.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { packForLibrary } from '../../session/atyp-library.ts';
import { Session } from '../../session/session.ts';
import { El, installDom } from '../../testing/tiny-dom.ts';
import { DimH } from '../cabinet-panel/draw.tsx';
import { FurniturePreview } from '../library/furniture/FurniturePreview.tsx';
import { RowPicture } from './RowStage.tsx';

installDom();
const P = 'průchod nábytkem 3 / drobnosti';
const nodes = (n: El): El[] => [n, ...n.childNodes.flatMap(nodes)];
const textOf = (n: El) => nodes(n).flatMap((x) => (x.data ? [x.data] : []));
const classes = (n: El) => nodes(n).map((x) => x.className || x.getAttribute?.('class') || '');

/** Dvě skříně v sestavě a sedák v mezeře mezi nimi. */
function niche() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const make = (x: number) => {
    const r = s.run('cabinet.create', {
      storeyId,
      point: { x, y: 0 },
      width: 1100,
      height: 2200,
      depth: 450,
    });
    return (r.ok ? r.created[0] : '') as Id;
  };
  const [a, b] = [make(0), make(2300)];
  s.run('assembly.create', { memberIds: [a, b], name: 'Nika' });
  const mount = { kind: 'between', cabinets: [a, b], level: 420 };
  const r = s.run('item.place', { template: 'cushionPanel', mount });
  const seat = s.model.items[(r.ok ? r.created[0] : '') as Id] as Item;
  const asm = Object.values(s.model.furnitureAssemblies)[0] as FurnitureAssembly;
  return { s, a, b, seat, asm };
}

describe(P, () => {
  it(`${P}: vybraná sestava zvýrazní i sedák a uvede ho mezi členy, jeden kus ne`, () => {
    const { s, a, seat, asm } = niche();
    s.selection.only('cabinetIds', assemblyPickIds(s.model, asm));
    expect(assemblyExtras(s.model, s.selection)).toEqual([seat.id]);
    expect(assemblyRows(s.model, asm.id).map((r) => r.id)).toContain(seat.id);
    s.selection.only('cabinetIds', [a]);
    expect(assemblyExtras(s.model, s.selection)).toEqual([]);
  });

  it(`${P}: řada skříní s vybraným sedákem neoznačí skříň a kóty píše „1 100“ a „3 400“`, () => {
    const { s, a, seat } = niche();
    pickBoard(s, a, itemPickId(s.model, seat));
    const c = s.model.cabinets[a] as Cabinet;
    const pieces = cabinetRow(s.model, c);
    const root = new El('div');
    const at = { x: 20, y: 300, k: 0.1 };
    const row = { pieces, gaps: gapsIn(pieces) };
    act(() => render(<RowPicture s={s} c={c} row={row} at={at} w={600} />, root as never));
    expect(classes(root).filter((x) => /d-hl|d-pick/.test(x))).toEqual([]);
    expect(textOf(root)).toEqual(expect.arrayContaining(['1\u00a0100', '1\u00a0200', '3\u00a0400']));
  });

  it(`${P}: číslo kóty má mezeru po tisících, napsaný text zůstane`, () => {
    const root = new El('div');
    const dim = (text: number | string) => {
      act(() => render(<DimH a={0} b={9} at={0} text={text} c="" />, root as never));
      return textOf(root);
    };
    expect([dim(2300), dim(900), dim('překrytí 20')]).toEqual([['2\u00a0300'], ['900'], ['překrytí 20']]);
  });

  it(`${P}: náhled v Uložit do knihovny ukáže skříň pod šikminou seříznutou`, () => {
    const s = new Session(buildSample(findSample('nabytek') as Sample, sequentialIds()));
    const c = Object.values(s.model.cabinets).find((x) => x.mark === 'A12') as Cabinet;
    const pack = packForLibrary(s, c.id);
    const entry = {
      ...{ id: '', name: 'Šikmá', kind: 'cabinet', category: '', version: 1, savedAt: '' },
      package: pack?.pkg as ClipPackage,
    } as AtypEntry;
    expect(atypEntryPreview(entry)[0]?.faces).toBeUndefined();
    const [p] = atypEntryPreview(entry, s.model);
    const front = (p?.faces ?? []).filter((f) => f.kind === 'front').flatMap((f) => f.points);
    expect(front.length).toBeGreaterThan(0);
    // Dvířka 2 120 končí pod střechou, celá skříň by měla 2 200.
    expect(Math.max(...front.map((q) => q.z))).toBeLessThan((p?.h ?? 0) - 50);
    const root = new El('div');
    act(() => render(<FurniturePreview entry={entry} view="front" model={s.model} />, root as never));
    expect(classes(root)).toContain('fp-front');
    expect(classes(root)).not.toContain('fp-side');
  });
});
