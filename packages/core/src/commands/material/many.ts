// Hromadné přidání materiálů (rozhodnutí uživatele 2026-12-08): material.createMany (seznam nových,
// např. přepsaných AI ze snímků) a material.load (kopie z knihoven s odkazem na původ, základ 21).
// Každý příkaz je jeden krok Zpět; když jedna položka neprojde, neuloží se nic (základ 6).
import { catalogInProject, catalogMaterial, catalogRef, materialCatalog } from '../../material/catalog.ts';
import { NO_PHYSICS, type Material, type MaterialCategory } from '../../material/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { CommandFailure, defineCommand, fail } from '../types.ts';
import { MATERIAL_FIELDS, putMaterial } from './shared.ts';

type NewMaterial = Partial<Omit<Material, 'id' | 'source'>> & {
  name: string;
  category: MaterialCategory;
  color: string;
  hatchId: string;
};

/** Chybu položky doplní o její pořadí a název (AI pozná, kterou opravit). */
function atItem<T>(i: number, name: string, f: () => T): T {
  try {
    return f();
  } catch (e) {
    if (e instanceof CommandFailure) fail(e.code, `Položka ${i + 1} („${name}“): ${e.message}`);
    throw e;
  }
}

export const materialCreateMany = defineCommand<{ materials: NewMaterial[] }>({
  name: 'material.createMany',
  label: 'Přidat víc materiálů',
  description:
    'Vytvoří víc materiálů najednou (jeden krok Zpět), např. přepsaný seznam ze snímků jiného programu. ' +
    'Každá položka má stejná pole jako material.create (povinné name, category, color #rrggbb, hatchId ' +
    'z hatch.list; volitelně lambda, density, heatCapacity, mu, note…). Názvy musí být jedinečné v projektu ' +
    'i v seznamu; když jedna položka neprojde, nevytvoří se nic a chyba řekne kterou. Vrací id v pořadí.',
  group: 'Materiál',
  params: S.object(
    {
      materials: {
        type: 'array',
        minItems: 1,
        maxItems: 500,
        items: S.object(MATERIAL_FIELDS, ['name', 'category', 'color', 'hatchId']),
        description: 'nové materiály',
      },
    },
    ['materials'],
  ),
  run(model, p, ctx) {
    let m: Model = model;
    const created: string[] = [];
    p.materials.forEach((fields, i) => {
      const mat: Material = {
        hatchPen: 1,
        lineColor: null,
        fillColor: null,
        transparent3D: false,
        joinLevelId: null,
        ...NO_PHYSICS,
        note: '',
        ...fields,
        id: ctx.newId(),
      };
      m = atItem(i, fields.name, () => putMaterial(m, mat));
      created.push(mat.id);
    });
    return { model: m, created };
  },
});

export const materialLoad = defineCommand<{ keys: string[] }>({
  name: 'material.load',
  label: 'Načíst materiály z knihovny',
  description:
    'Načte materiály z knihoven (klíče z material.library: základní knihovna, úpravy povrchů, střechy, ' +
    'trámy) do projektu jako kopie s odkazem na původ, včetně kopie šrafy; jeden krok Zpět. Materiál, ' +
    'který projekt už má (stejný původ nebo název), se odmítne. Vrací id v pořadí klíčů.',
  group: 'Materiál',
  params: S.object(
    {
      keys: {
        type: 'array',
        minItems: 1,
        items: S.enumOf(
          materialCatalog().map((e) => e.key),
          'klíč materiálu v knihovně',
        ),
        description: 'klíče materiálů (material.library)',
      },
    },
    ['keys'],
  ),
  run(model, p, ctx) {
    let m: Model = model;
    const created: string[] = [];
    for (const key of p.keys) {
      const e = catalogMaterial(key) ?? fail('not-found', `Materiál ${key} není v knihovně`);
      const have = catalogInProject(m, e);
      if (have) fail('invalid', `Materiál „${e.material.name}“ už v projektu je („${have.name}“)`);
      const id = e.fixedId && !m.materials[e.fixedId] ? e.fixedId : ctx.newId();
      m = putMaterial(m, { ...e.material, id, source: catalogRef(e) });
      created.push(id);
    }
    return { model: m, created };
  },
});
