// Příkazy: přesun a kopie výběru o vektor 3D – pro všechny druhy prvků (pravidla-interakce: Přesun a kopie
// s pomocnou čarou [R, 2026-11-29]). V půdorysu je z = 0 (kopie zůstane ve stejné výšce), v řezu vektor
// leží v rovině řezu (nic kolmo k řezu). Hýbe se jen vybrané, prvky s uloženou vazbou se přizpůsobí
// (základ 24, 25); zámky kót hlídá editor (kolize = odmítnutí lock-violation s vysvětlením).
import type { Id } from '../../ids/index.ts';
import { copySelection, moveSelection } from '../../transform/registry.ts';
import { SELECTION_KEYS, type SelectionIds, type Vec3 } from '../../transform/types.ts';
import { VECTOR3_SCHEMA } from '../beam/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const IDS = { type: 'array', items: S.id } as JsonSchema;
export const SELECTION_PROPS: Record<string, JsonSchema> = Object.fromEntries(
  SELECTION_KEYS.map((k) => [k, IDS]),
);

export const SELECTION_HELP =
  'Výběr: wallIds, openingIds (otvory ve stěnách), slabIds, roofIds, beamIds, slabOpeningIds, roomIds, ' +
  'electroIds, dimensionIds, planLevelDimIds, sectionIds.';

export type VectorIn = { x: number; y: number; z?: number };
export const vec3 = (v: VectorIn): Vec3 => ({ x: v.x, y: v.y, z: v.z ?? 0 });

export const pickSelection = (p: SelectionIds): SelectionIds =>
  Object.fromEntries(SELECTION_KEYS.flatMap((k) => (p[k] ? [[k, p[k]]] : [])));

export const selectionMove = defineCommand<SelectionIds & { vector: VectorIn }>({
  name: 'selection.move',
  label: 'Přesunout výběr',
  description:
    'Posune vybrané prvky o vektor {x, y, z?} v mm (z = svisle, jen v řezu). Stěny: napojené se natáhnou; ' +
    'otvor ve stěně jde po stěně pod svým středem (z zvedne parapet); deska, střecha a stěna se svislým ' +
    'posunem zvednou (odsazení od podlaží); kóta posune jen kótovací čáru. Ostatní prvky stojí. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  icon: 'move',
  shortcut: 'M',
  params: S.object({ ...SELECTION_PROPS, vector: VECTOR3_SCHEMA }, ['vector']),
  run: (model, p, ctx) => ({ model: moveSelection(model, pickSelection(p), vec3(p.vector), ctx) }),
});

export const selectionCopy = defineCommand<SelectionIds & { vector?: VectorIn; vectors?: VectorIn[] }>({
  name: 'selection.copy',
  label: 'Kopírovat výběr',
  description:
    'Zkopíruje vybrané prvky: vector = jedna kopie, vectors = kopie pro každý vektor (vícenásobná kopie: ' +
    'každý vektor od originálu). Kopie stěn se v cíli napojí na volné konce, otvor najde stěnu pod sebou, ' +
    'trám přepojí zakončení k prvku ve stejné poloze (jinak kolmý řez); kóta se kopíruje jen s prvky, které ' +
    'kótuje. Řez se nekopíruje. Vrací id kopií. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  icon: 'copy',
  shortcut: 'K',
  params: S.object(
    {
      ...SELECTION_PROPS,
      vector: VECTOR3_SCHEMA,
      vectors: { type: 'array', items: VECTOR3_SCHEMA, minItems: 1 },
    },
    [],
  ),
  run(model, p, ctx) {
    const vs = p.vectors ?? (p.vector ? [p.vector] : fail('invalid-params', 'Chybí vector nebo vectors'));
    const r = copySelection(model, pickSelection(p), vs.map(vec3), ctx);
    return { model: r.model, created: r.created as Id[] };
  },
});
