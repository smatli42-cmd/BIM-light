import { describe, expect, it } from 'vitest';
import { COFFEE_TABLE } from '../example.ts';
import { SHELF_TABLE } from '../../samples/shelf-table-def.ts';
import { flexTemplate } from '../flex.ts';
import type { CustomTemplateDef } from '../custom-types.ts';
import { minus, plus, sameFormula, half } from './expr.ts';
import { flexMatrix } from './flex-matrix.ts';
import { formulaProblem } from './formula-problem.ts';
import { renameKey, useText } from './map-formulas.ts';
import { newPart, PART_KINDS } from './part-kinds.ts';
import { formulaAt, parsePath, withFormula } from './paths.ts';
import { placementsOf, placePatch } from './place.ts';
import { sizeExpr } from './size-expr.ts';

const P = 'navrh-p2b-sablony PS6';
const T = SHELF_TABLE;

describe(`${P}: cesty a vzorce`, () => {
  it(`${P}: cesta podle id dílu i podle pořadí z chyby vede na týž vzorec`, () => {
    const a = parsePath(T, 'parts.n.dz');
    expect(a).toEqual(parsePath(T, 'parts[1].dz'));
    expect(a && formulaAt(T, a)).toBe('výška - deska');
    expect(parsePath(T, 'parts.n.repeat.dy')).toMatchObject({ at: 'repeat', field: 'dy' });
    expect(parsePath(T, 'parts.x.dz')).toBeNull();
    expect(parsePath(T, 'parts.n.jiné')).toBeNull();
    expect(parsePath(T, 'derived.z_police')).toEqual({ at: 'derived', index: 0 });
  });

  it(`${P}: zápis null zruší podmínku kreslení a opakování`, () => {
    const when = parsePath(T, 'parts.p.when');
    const count = parsePath(T, 'parts.n.repeat.count');
    expect(when && withFormula(T, when, null).parts[2]).not.toHaveProperty('when');
    expect(count && withFormula(T, count, null).parts[1]).not.toHaveProperty('repeat');
  });

  it(`${P} / maketa A6: neznámá míra má větu a opravu celého vzorce`, () => {
    expect(formulaProblem(T, 'šířkaa - 2*(30 + noha)')).toEqual({
      message: 'Neznámá míra „šířkaa“. Myslel jste „šířka“?',
      start: 0,
      end: 6,
      fix: { name: 'šířka', formula: 'šířka - 2*(30 + noha)' },
    });
    expect(formulaProblem(T, 'šířka -')?.message).toMatch(/Vzorec končí/);
    expect(formulaProblem(T, '')?.message).toBe('Vzorec je prázdný.');
  });

  it(`${P}: i a n platí jen v opakovaném dílu`, () => {
    const inLeg = parsePath(T, 'parts.n.x') ?? undefined;
    const inTop = parsePath(T, 'parts.d.x') ?? undefined;
    expect(formulaProblem(T, '30 + i*10', inLeg)).toBeNull();
    expect(formulaProblem(T, '30 + i*10', inTop)?.message).toMatch(/Neznámá míra „i“/);
  });

  it(`${P}: přejmenování míry projde díly, vztahy, kontroly i body obrysu a nemění delší jména`, () => {
    const d: CustomTemplateDef = {
      ...T,
      parts: [
        ...T.parts,
        {
          ...{ id: 'o', name: 'Obrys', role: 'top', x: '0', y: '0', z: '0', dx: 'deska2', dy: '1', dz: '1' },
          shape: {
            kind: 'extrusion',
            axis: 'z',
            fit: 'stretch',
            contour: {
              points: [
                ['deska', 0],
                [1, 1],
                [0, 1],
              ],
            },
          },
        },
      ],
    };
    const r = renameKey(d, 'deska', 'tl');
    expect(r.parts[0]?.dz).toBe('tl');
    expect(r.checks?.[0]?.formula).toBe('z_police + tl/2 + 100 <= výška - tl');
    expect(r.parts[3]?.dx).toBe('deska2');
    expect(JSON.stringify(r.parts[3]?.shape)).toContain('["tl",0]');
  });

  it(`${P}: kde se míra používá`, () => {
    expect(useText(T, 'deska')).toBe('Deska, Noha, Police, kontrola');
    expect(useText(T, 'z_police')).toBe('Police, kontrola');
  });

  it(`${P}: skládání vzorců bez nul a zbytečných závorek`, () => {
    expect(minus('výška - deska', '0')).toBe('výška - deska');
    expect(minus('výška', 'a - b')).toBe('výška - (a - b)');
    expect(plus('0', 'noha')).toBe('noha');
    expect(minus('100', '30')).toBe('70');
    expect(half('šířka - 50')).toBe('(šířka - 50) / 2');
    expect(sameFormula('(šířka-50)/2', '(šířka - 50) / 2')).toBe(true);
    expect(sameFormula('a - (b - c)', 'a - b - c')).toBe(false);
  });
});

describe(`${P} / maketa S1: nabídka Umístit`, () => {
  it(`${P}: Na střed šířky zapíše (šířka - šířka dílu) / 2`, () => {
    const d = { ...T, parts: T.parts.map((p) => (p.id === 'p' ? { ...p, dx: '400' } : p)) };
    expect(placePatch(d, 'p', 'x', 'center')).toEqual({ x: '(šířka - 400) / 2' });
  });

  it(`${P}: Protáhnout nahoru až pod díl zapíše výšku „výška - deska“`, () => {
    expect(placePatch(T, 'n', 'z', 'stretchTo', 'd')).toEqual({ z: '0', dz: 'výška - deska' });
    expect(placePatch(T, 'n', 'z', 'stretchTo', 'p')).toEqual({ z: '0', dz: 'z_police' });
    expect(placePatch(T, 'n', 'z', 'stretchTo')).toBeNull();
  });

  it(`${P}: Položit na díl a Hned za díl berou vzdálenou hranu druhého dílu`, () => {
    expect(placePatch(T, 'd', 'z', 'after', 'n')).toEqual({ z: 'výška - deska' });
    expect(placePatch(T, 'p', 'x', 'after', 'n')).toEqual({ x: '30 + noha' });
  });

  it(`${P}: dnešní umístění je v nabídce označené (Noha stojí na podlaze, Police má stejný okraj)`, () => {
    const now = (id: string, axis: 'x' | 'y' | 'z') => placementsOf(T, id, axis).filter((x) => x.current);
    expect(now('n', 'z').map((x) => x.mode)).toEqual(['start']);
    expect(now('p', 'x').map((x) => x.mode)).toEqual(['equal']);
    expect(now('d', 'x').map((x) => x.mode)).toEqual(['start']);
  });

  it(`${P}: celková šířka = míra šířka, bez ní nejvzdálenější hrana dílu`, () => {
    expect(sizeExpr(T, 'x')).toBe('šířka');
    const d = renameKey(
      { ...T, params: T.params.map((p) => (p.key === 'výška' ? { ...p, key: 'vys', default: 421 } : p)) },
      'výška',
      'vys',
    );
    expect(sizeExpr(d, 'z')).toBe('vys');
  });
});

describe(`${P}: nový díl`, () => {
  it.each(PART_KINDS.map((k) => [k.key, k] as const))('PS6 přidat díl: %s stojí uprostřed kusu', (_, k) => {
    const p = newPart(T, k, { role: 'top', profileId: 'x' });
    expect(p.x).toBe('(šířka - 600) / 2');
    expect(p.z).toBe('0');
    expect(p.id).toBe('p1');
    expect(p.name).toBe(k.label);
    expect(p.role).toBe(k.cut ? 'výřez' : 'top');
  });

  it('STAV-calouneni 11: první díl čalounění vyplní plochu desky a obrys míří od desky ven', () => {
    const soft = { ...T, function: 'hardware' as const, mounts: ['upholstery' as const], parts: [] };
    const kind = (key: string) => PART_KINDS.find((k) => k.key === key)!;
    const p = newPart(soft, kind('extrusion'), { role: 'top' });
    expect(p).toMatchObject({ x: '0', y: '0', z: '0', dx: 'šířka', dy: 'hloubka', dz: 'výška' });
    expect(p.shape).toMatchObject({ kind: 'extrusion', axis: 'y' });
    expect(newPart(soft, kind('cushion'), { role: 'top' }).shape).toMatchObject({ axis: 'y' });
    expect(newPart({ ...soft, parts: [p] }, kind('box'), { role: 'top' }).x).toBe('(šířka - 600) / 2');
  });
});

describe(`${P} / maketa A4: zkouška rozsahů`, () => {
  const r = flexMatrix(T);

  it(`${P}: 14 různých případů a jeden nález – nejmenší výška`, () => {
    expect(r.tried).toBe(14);
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({
      key: 'výška',
      side: 'min',
      title: 'Výška 300 (nejmenší)',
      params: { výška: 300 },
      checkIndex: 0,
      gap: { axis: 'z', from: 170, to: 260, actual: 90, required: 100 },
      fix: { key: 'výška', field: 'min', value: 310, label: 'Nejmenší výška 310' },
    });
    expect(r.findings[0]?.message).toBe(
      'Neplatí kontrola „Police musí být aspoň 100 mm pod deskou“. Mezi díly Police a Deska zbývá 90 mm.',
    );
  });

  it(`${P}: řádky tabulky = míry a Vše naráz, ano/ne bez třetí hodnoty`, () => {
    expect(r.rows.map((x) => x.label)).toEqual([
      ...['Šířka', 'Hloubka', 'Výška', 'Tloušťka desky', 'Průřez nohy', 'Police', 'Vše naráz'],
    ]);
    expect(r.rows[5]?.cells.map((c) => c?.value ?? null)).toEqual(['ne', 'ano', null]);
    expect(r.rows[2]?.cells.map((c) => c?.ok)).toEqual([false, true, true]);
  });

  it(`${P}: po opravě meze je zkouška bez nálezu a shodne se s itemTemplate.flex`, () => {
    const fixed = { ...T, params: T.params.map((p) => (p.key === 'výška' ? { ...p, min: 310 } : p)) };
    expect(flexMatrix(fixed).findings).toEqual([]);
    expect(flexTemplate(fixed).ok).toBe(true);
    expect(flexTemplate(T).ok).toBe(false);
    expect(flexMatrix(COFFEE_TABLE).findings.length > 0).toBe(!flexTemplate(COFFEE_TABLE).ok);
  });
});
