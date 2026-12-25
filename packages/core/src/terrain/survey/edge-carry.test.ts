// Rozhodnutí o hranách při Načíst znovu a meze hran ze souboru (kontrola rozdílu T2). Data jsou vymyšlená.
import { expect, it } from 'vitest';
import type { Breakline, BreakVertex } from '../breakline-types.ts';
import { breaklinesProblem } from '../valid-breakline.ts';
import { carryEdges } from './edge-carry.ts';
import { codeEdges } from './code-edges.ts';
import { breaklinesFrom, solidLines, type DrawnEdge } from './edge-lines.ts';
import type { SurveyPoint } from '../survey-types.ts';

const [E, N] = [-700_100, -1_060_100];
const at = (y: number, more: Partial<BreakVertex> = {}): BreakVertex[] => [0, 10].map((x) => ({ e: E + x, n: N + y, ...more })); // prettier-ignore
const edge = (id: string, vertices: readonly BreakVertex[], more: Partial<Breakline> = {}): Breakline => ({ id, kind: 'slope', name: 'Zídka', vertices, ...more }); // prettier-ignore
const point = (x: number, y: number, z: number): SurveyPoint => ({ no: '', e: E + x, n: N + y, z, from: 'text' }); // prettier-ignore

it('kontrola rozdílu T2: zídka ze dvou čar si hlavu i patu nechá, i když je pata v souboru první', () => {
  const old = edge('w', at(0, { z: 251, from: 'manual' }), { kind: 'wall', foot: at(-0.3) });
  const [next, ...rest] = carryEdges([edge('a', at(-0.3)), edge('b', at(0))], [old]);
  expect(rest).toEqual([]);
  expect(next).toMatchObject({ id: 'w', kind: 'wall', foot: at(-0.3) });
  expect(next!.vertices).toEqual(at(0, { z: 251, from: 'manual' }));
});

it('kontrola rozdílu T2: jméno hrany od uživatele Načíst znovu nepřepíše, číslo za hladinou ano', () => {
  const name = (was: string) => carryEdges([edge('a', at(0))], [edge('w', at(0), { name: was })])[0]!.name;
  expect(name('Opěrka u garáže')).toBe('Opěrka u garáže');
  expect(name('Zídka 2')).toBe('Zídka');
});

it('kontrola rozdílu T2: čára s příliš mnoha vrcholy se rozdělí a import neodmítne', () => {
  const many = Array.from({ length: 4500 }, (_, i) => ({ ...point(i, 0, 250), code: 'HR' }));
  const lines = breaklinesFrom(codeEdges(many, ['HR']), many);
  expect(lines.map((l) => l.vertices.length)).toEqual([2000, 2000, 502]);
  expect(lines[0]!.vertices.at(-1)).toEqual(lines[1]!.vertices[0]);
  expect(breaklinesProblem(lines)).toBeNull();
});

it('kontrola rozdílu T2: šrafa s jedním bodem hranou pro kontrolu výšek není', () => {
  const drawn = (y: number): DrawnEdge => ({ name: 'S', kind: 'slope', vertices: at(y).map(({ e, n }) => ({ e, n, z: null })) }); // prettier-ignore
  const points = [point(0, 0, 250), point(10, 0, 251), point(0, 5, 250)];
  expect(solidLines([drawn(0), drawn(5)], points)).toEqual([drawn(0).vertices]);
});
