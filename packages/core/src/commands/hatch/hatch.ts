// Příkazy knihovny šraf projektu (navrh-povrchove-srafy 8): nová šrafa a úprava šrafy. Šrafa je samostatná
// položka (základ 34) – úprava se projeví u všech materiálů, které ji používají. Modelová šrafa (mm skutečnosti)
// se zadává dílcem jako formát dlaždice spárořezu, nebo rodinami čar.
import { libraryHatch, hatchCopy, validateHatches } from '../../hatch/registry.ts';
import { FAMILY_SCHEMA, HATCH_MODULE_SCHEMA } from '../../hatch/schema.ts';
import type { Hatch, HatchFamily, HatchModule, HatchUnits } from '../../hatch/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

interface HatchFields {
  name?: string;
  units?: HatchUnits;
  module?: HatchModule | null;
  families?: HatchFamily[];
}

const FIELDS = {
  name: { type: 'string', description: 'název šrafy' },
  units: S.enumOf(
    ['paper', 'model'],
    'paper = kreslicí (mm na papíře, řez), model = modelová (mm skutečnosti)',
  ),
  module: {
    oneOf: [HATCH_MODULE_SCHEMA, { type: 'null' }],
    description: 'dílec modelové šrafy (prkno, dlaždice): šířka, výška, spára, vazba, zarovnání; null = bez',
  },
  families: { type: 'array', items: FAMILY_SCHEMA, description: 'rodiny čar (u modelové jen kind lines)' },
} as const;

/** Slug pro id z názvu („Prkna 120“ → „prkna-120“); sdílí ho šrafy i povrchy. */
export const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'srafa';

function freeId(model: Model, name: string): string {
  const base = `hatch.${slug(name)}`;
  let id = base;
  for (let i = 2; model.display.hatches[id] || libraryHatch(id); i++) id = `${base}-${i}`;
  return id;
}

/** Uloží šrafu do projektu po kontrole; modelová nesmí být šrafou řezu žádného materiálu. */
function putHatch(model: Model, h: Hatch): Model {
  const errors = validateHatches([h]);
  if (errors.length) fail('invalid', errors.join('; '));
  if (h.units === 'model') {
    const cut = Object.values(model.materials).find((m) => m.hatchId === h.id);
    if (cut) fail('invalid', `Šrafa je šrafou řezu materiálu „${cut.name}“; řez potřebuje kreslicí šrafu`);
  }
  return { ...model, display: { ...model.display, hatches: { ...model.display.hatches, [h.id]: h } } };
}

const withFields = (h: Hatch, p: HatchFields): Hatch => {
  const { module, ...rest } = p;
  const { module: _old, ...base } = h;
  const next = { ...base, ...rest };
  const mod = module === undefined ? h.module : module;
  return mod ? { ...next, module: mod } : next;
};

export const hatchCreate = defineCommand<HatchFields & { name: string; units: HatchUnits }>({
  name: 'hatch.create',
  label: 'Nová šrafa',
  description:
    'Vytvoří šrafu v knihovně projektu a vrátí její id. Modelová (units model, mm skutečnosti) pro povrchovou ' +
    'šrafu materiálu: dílec module {width, height, joint, bond, align} – prkna 140 svisle = {width: 140, ' +
    'height: 4000, joint: 0, bond: third}; nebo rodiny čar families (kind lines, rozteč v mm skutečnosti). ' +
    'Kreslicí (units paper) pro řez: families v mm na papíře.',
  group: 'Materiál',
  params: S.object(FIELDS, ['name', 'units']),
  run(model, p) {
    const order = Math.max(0, ...Object.values(model.display.hatches).map((h) => h.order)) + 1;
    const h = withFields(
      {
        id: freeId(model, p.name),
        name: p.name,
        group: p.units === 'model' ? 'povrchy' : 'ostatni',
        order,
        derived: false,
        families: [],
        version: 1,
      },
      p,
    );
    return { model: putHatch(model, h), created: [h.id] };
  },
});

export const hatchUpdate = defineCommand<HatchFields & { hatchId: string }>({
  name: 'hatch.update',
  label: 'Upravit šrafu',
  description:
    'Změní šrafu (jen zadané: název, jednotky, dílec, rodiny čar). Šrafa z knihovny se nejdřív zkopíruje do ' +
    'projektu. Změna se projeví u všech materiálů, které šrafu používají (řez i povrch).',
  group: 'Materiál',
  params: S.object({ hatchId: { type: 'string', description: 'id šrafy (hatch.list)' }, ...FIELDS }, [
    'hatchId',
  ]),
  run(model, { hatchId, ...p }) {
    const lib = libraryHatch(hatchId);
    const h =
      model.display.hatches[hatchId] ??
      (lib && hatchCopy(lib)) ??
      fail('not-found', `Šrafa ${hatchId} neexistuje`);
    return { model: putHatch(model, withFields(h, p)) };
  },
});

export const HATCH_COMMANDS = [hatchCreate, hatchUpdate] as const;
