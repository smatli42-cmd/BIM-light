// Obrázky voleb typu schodiště a zábradlí v Editoru typů (požadavek uživatele 2026-12-09, Archicad – náhled
// u každé volby): každá volba má obrázek, obrázek se kreslí jádrem ze vzoru a mění se podle zvolené hodnoty.
import { describe, expect, it } from 'vitest';
import { STAIR_PART_FIELDS } from '../commands/stair/assembly-fields.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { assemblyFromLibrary } from '../stair/parts/library.ts';
import { STAIR_PART_KINDS, type StairPart } from '../stair/parts/types.ts';
import type { StairType } from '../stair/types.ts';
import { railingTypePicture, stairPartPicture, stairTypePicture } from './pictures.ts';
import { RAILING_TYPE_PICTURES } from './railing-options.ts';
import { partPictureKeys, STAIR_PART_PICTURES, STAIR_TYPE_PICTURES } from './stair-options.ts';

const R = 'požadavek uživatele 2026-12-09 (obrázky voleb)';
const END_FIELDS = Object.keys(STAIR_PART_FIELDS['foot']?.properties ?? {});

/** Cesty polí typu (vnořené objekty tečkou); id, název, značka a původ nejsou volby. */
function optionKeys(t: object, prefix = ''): string[] {
  return Object.entries(t).flatMap(([k, v]) => {
    if (!prefix && ['id', 'name', 'mark', 'source'].includes(k)) return [];
    if (!prefix && k === 'assembly') return ['assembly'];
    const key = prefix + k;
    return v && typeof v === 'object' && !Array.isArray(v) ? optionKeys(v, `${key}.`) : [key];
  });
}

const project = (key: string) => buildSample(findSample(key)!, sequentialIds());
const firstType = (m: Model): StairType => m.stairTypes[Object.values(m.stairs ?? {})[0]!.typeId]!;
const svgOf = (r: unknown): string => {
  if (typeof r === 'string') throw new Error(r);
  return (r as { svg: string }).svg;
};

describe(`${R}: každá volba má obrázek`, () => {
  it(`${R}: každé pole typu schodiště (i nové) má obrázek; katalog nemá pole, které typ nemá`, () => {
    const m = project('schodiste-obrazky-typu');
    const keys = new Set(Object.values(m.stairTypes).flatMap((t) => optionKeys({ ...t, assembly: null })));
    for (const k of keys) expect(STAIR_TYPE_PICTURES[k], k).toBeDefined();
    expect(Object.keys(STAIR_TYPE_PICTURES).sort()).toEqual([...keys].sort());
  });

  it(`${R}: každé pole dílu skladby podle druhu (i zakončení dole a nahoře) má obrázek`, () => {
    for (const kind of STAIR_PART_KINDS) {
      const keys = partPictureKeys(kind, END_FIELDS);
      expect(Object.keys(STAIR_PART_PICTURES[kind]).sort(), kind).toEqual([...keys].sort());
    }
  });

  it(`${R}: každé pole typu zábradlí má obrázek; katalog nemá pole navíc`, () => {
    const m = project('schodiste-obrazky-typu');
    const keys = new Set(Object.values(m.railingTypes).flatMap((t) => optionKeys(t)));
    expect(Object.keys(RAILING_TYPE_PICTURES).sort()).toEqual([...keys].sort());
  });
});

describe(`${R}: obrázky kreslí jádro ze vzoru`, () => {
  it(`${R}: všechny volby typu a dílů schodiště i zábradlí se nakreslí; zvýraznění barvou motivu`, () => {
    const m = project('schodiste-obrazky-typu');
    const t = firstType(m);
    // Nášlapy a schodnice typu bez skladby (Editor je ukáže jen u konstrukce se schodnicemi).
    const legacy: StairType = { ...t, assembly: null, structure: 'carriage' };
    for (const [k, spec] of Object.entries(STAIR_TYPE_PICTURES)) {
      const svg = svgOf(stairTypePicture(m, /^(treads|stringers)\./.test(k) ? legacy : t, k));
      expect(svg.startsWith('<svg'), k).toBe(true);
      if (spec.highlight && spec.region !== 'plan') expect(svg, k).toContain('data-highlight');
    }
    // Díly všech druhů: skladba typu (těleso, stupnice, podstupnice) + středové pásy a bočnice.
    const parts: StairPart[] = [
      ...(t.assembly?.parts ?? []),
      ...(assemblyFromLibrary(m, 'stredove-pasy')?.parts ?? []).filter((p) => p.kind === 'stringer'),
    ];
    const typed: StairType = { ...t, assembly: { key: null, name: 'zkouška', parts } };
    for (const p of parts)
      for (const f of Object.keys(STAIR_PART_PICTURES[p.kind])) {
        const svg = svgOf(stairPartPicture(m, typed, p.id, f));
        if (STAIR_PART_PICTURES[p.kind][f]?.region !== 'plan')
          expect(svg, `${p.id}.${f}`).toContain('data-highlight');
      }
    const rt = Object.values(m.railingTypes)[0]!;
    for (const k of Object.keys(RAILING_TYPE_PICTURES))
      expect(svgOf(railingTypePicture(m, rt, k)), k).toContain('data-highlight');
  });

  it(`${R}: díl Prut (vřeteno) se kreslí na vzoru vřetenového schodiště`, () => {
    const m = project('schodiste-vretenove');
    const t = firstType(m);
    const member = t.assembly?.parts.find((p) => p.kind === 'member');
    expect(member).toBeDefined();
    for (const f of Object.keys(STAIR_PART_PICTURES.member))
      expect(svgOf(stairPartPicture(m, t, member!.id, f)), f).toContain('<svg');
  });

  it(`${R}: obrázek zakončení se mění podle zvolené hodnoty (Archicad); stejný typ = zapamatovaný obrázek`, () => {
    const m = project('schodiste-obrazky-typu');
    const t = firstType(m);
    const withFoot = (shape: string): StairType => ({
      ...t,
      assembly: {
        ...t.assembly!,
        parts: t.assembly!.parts.map((p) =>
          p.kind === 'body' ? { ...p, foot: { ...p.foot, shape: shape as 'notch', length: 200 } } : p,
        ),
      },
    });
    const a = svgOf(stairPartPicture(m, withFoot('horizontal'), 'body', 'foot.shape'));
    const b = svgOf(stairPartPicture(m, withFoot('notch'), 'body', 'foot.shape'));
    const c = svgOf(stairPartPicture(m, withFoot('vertical'), 'body', 'foot.shape'));
    expect(new Set([a, b, c]).size).toBe(3);
    expect(stairTypePicture(m, t, 'plan.show')).toBe(stairTypePicture(m, t, 'plan.show'));
  });

  it(`${R}: jiné zobrazení, materiály, pravidla nebo nosníky projektu = obrázek se kreslí znovu (kontrola kroku)`, () => {
    const m = project('schodiste-obrazky-typu');
    const t = firstType(m);
    const a = stairTypePicture(m, t, 'riserMax');
    for (const k of ['display', 'materials', 'stairRules', 'railingRules', 'beamTypes'] as const)
      expect(stairTypePicture({ ...m, [k]: { ...m[k] } }, t, 'riserMax'), k).not.toBe(a);
  });

  it(`${R}: generátor nemá pevnou barvu zvýraznění – obrys kreslí currentColor (barva z motivu rozhraní)`, () => {
    const m = project('schodiste-obrazky-typu');
    const svg = svgOf(stairPartPicture(m, firstType(m), 'body', 'thickness'));
    const g = svg.slice(svg.indexOf('<g data-highlight'));
    expect(g).toContain('currentColor');
    expect(g).not.toMatch(/#[0-9a-f]{3,6}/i);
  });

  it(`${R}: neznámá volba a díl = srozumitelná chyba, ne výjimka`, () => {
    const m = project('schodiste-obrazky-typu');
    expect(stairTypePicture(m, firstType(m), 'nic')).toMatch(/nemá obrázek/);
    expect(stairPartPicture(m, firstType(m), 'nic', 'thickness')).toMatch(/není/);
  });
});
