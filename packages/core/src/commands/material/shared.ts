// Společné části příkazů materiálu: schéma vlastností (z něj vzniká panel i nástroj pro AI,
// základ 15b), uložení materiálu a doplnění kopie šrafy do projektu (základy 21, 34).
import { findHatch, hatchExists, withHatchesFor } from '../../hatch/project.ts';
import { isModelHatch } from '../../hatch/types.ts';
import type { Id } from '../../ids/index.ts';
import {
  HEX_COLOR,
  isHexColor,
  MATERIAL_CATEGORIES,
  MATERIAL_PHYSICS,
  type Material,
} from '../../material/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { uniqueName } from '../../model/unique-name.ts';

const color: JsonSchema = { type: 'string', pattern: HEX_COLOR, description: 'barva #rrggbb' };
const colorOrNull: JsonSchema = {
  oneOf: [color, { type: 'null' }],
  description: 'barva nebo null = odvodit',
};

/** Povrchová šrafa materiálu (navrh-povrchove-srafy 4.2). */
export const SURFACE_FIELDS: Record<string, JsonSchema> = {
  surfaceHatchId: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description:
      'povrchová šrafa: id šrafy z hatch.list (obvykle units = model, rozměry v mm skutečnosti), null = bez',
  },
  surfaceHatchAngle: {
    type: 'number',
    minimum: -360,
    maximum: 360,
    description: 'natočení povrchové šrafy v rovině plochy (°)',
  },
  surfaceHatchPen: { type: 'integer', minimum: 1, description: 'pero čar povrchové šrafy' },
  surfaceLineColor: colorOrNull,
};

/** Upravitelné vlastnosti materiálu (popis parametrů, základ 15b). */
export const MATERIAL_FIELDS: Record<string, JsonSchema> = {
  name: { type: 'string', description: 'název (klíč, v projektu jedinečný)' },
  category: S.enumOf(MATERIAL_CATEGORIES, 'kategorie'),
  color: color,
  hatchId: { type: 'string', description: 'id šrafy z knihovny šraf (hatch.list)' },
  hatchPen: { type: 'integer', minimum: 1, description: 'pero čar šrafy' },
  lineColor: colorOrNull,
  fillColor: colorOrNull,
  transparent3D: { type: 'boolean', description: 'průhledný ve 3D (sklo)' },
  ...SURFACE_FIELDS,
  joinLevelId: {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    description: 'úroveň priority spojování (id z material.priorities) nebo null = podle kategorie',
  },
  ...Object.fromEntries(
    MATERIAL_PHYSICS.map((p) => [
      p.key,
      {
        oneOf: [{ type: 'number', minimum: p.min, maximum: p.max }, { type: 'null' }],
        description: `${p.label} [${p.unit}], ${p.min}–${p.max}; null = neurčeno`,
      } satisfies JsonSchema,
    ]),
  ),
  note: { type: 'string', description: 'poznámka' },
};

/** Kontrola hodnot, které schéma příkazu nemusí vidět (materiál z knihovny, z migrace). */
function checkValues(m: Material) {
  if (!m.name.trim()) fail('invalid', 'Materiál musí mít název');
  for (const c of [m.color, m.lineColor, m.fillColor, m.surfaceLineColor ?? null])
    if (c !== null && !isHexColor(c)) fail('invalid', `Barva ${c} materiálu „${m.name}“ není #rrggbb`);
  for (const p of MATERIAL_PHYSICS) {
    const v = m[p.key];
    if (v !== null && !(Number.isFinite(v) && v >= p.min && v <= p.max))
      fail('invalid', `${p.label} materiálu „${m.name}“ musí být ${p.min}–${p.max} ${p.unit}`);
  }
}

export function materialOf(model: Model, id: Id): Material {
  return model.materials[id] ?? fail('not-found', `Materiál ${id} neexistuje`);
}

/** Uloží materiál; zkontroluje jedinečný název a existenci šrafy a doplní její kopii do projektu. */
export function putMaterial(model: Model, m: Material): Model {
  checkValues(m);
  const clash = Object.values(model.materials).find((o) => o.id !== m.id && o.name === m.name);
  if (clash) fail('invalid', `Materiál „${m.name}“ už v projektu je`);
  if (!hatchExists(model.display, m.hatchId)) fail('not-found', `Šrafa ${m.hatchId} neexistuje`);
  if (isModelHatch(findHatch(model.display, m.hatchId)))
    fail(
      'invalid',
      `Šrafa řezu musí být kreslicí (mm na papíře); ${m.hatchId} je modelová – patří do povrchové`,
    );
  const surface = m.surfaceHatchId;
  if (surface && !hatchExists(model.display, surface)) fail('not-found', `Šrafa ${surface} neexistuje`);
  if (m.joinLevelId !== null && !model.joinPriorities.levels.some((l) => l.id === m.joinLevelId))
    fail('not-found', `Úroveň priority ${m.joinLevelId} neexistuje`);
  const materials = { ...model.materials, [m.id]: m };
  return { ...model, materials, display: withHatchesFor(model.display, [m]) };
}

/** Volný název: „X (kopie)“, „X (kopie 2)“… */
export const freeName = (model: Model, base: string): string =>
  uniqueName(
    Object.values(model.materials).map((m) => m.name),
    `${base} (kopie)`,
    (i) => `${base} (kopie ${i})`,
  );
