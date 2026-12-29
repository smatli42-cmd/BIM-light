// Příkazy: přesun a kopie výběru o vektor 3D – pro všechny druhy prvků (pravidla-interakce: Přesun a kopie
// s pomocnou čarou [R, 2026-11-29]). V půdorysu je z = 0 (kopie zůstane ve stejné výšce), v řezu vektor
// leží v rovině řezu (nic kolmo k řezu). Hýbe se jen vybrané, prvky s uloženou vazbou se přizpůsobí
// (základ 24, 25); zámky kót hlídá editor (kolize = odmítnutí lock-violation s vysvětlením).
import type { Id } from '../../ids/index.ts';
import { heldCeilings } from '../../transform/movers-ceiling.ts';
import { copySelection, moveSelection } from '../../transform/registry.ts';
import { SELECTION_KEYS, type SelectionIds, type Vec3 } from '../../transform/types.ts';
import { VECTOR3_SCHEMA } from '../beam/shared.ts';
import { dropAboveRoof } from '../cabinet/drop-hidden.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import type { Model } from '../../model/types.ts';
import { regroupCopies, type GroupCopyMode } from '../../group/regroup.ts';
import { translation } from '../../group/copy.ts';
import { copySelectionToStorey, leavesStorey } from '../../transform/storey-copy.ts';
import type { StoreyMap } from '../../transform/storey-map.ts';

const IDS = { type: 'array', items: S.id } as JsonSchema;
export const SELECTION_PROPS: Record<string, JsonSchema> = Object.fromEntries(
  SELECTION_KEYS.map((k) => [k, IDS]),
);

export const SELECTION_HELP =
  'Výběr: wallIds, openingIds (otvory ve stěnách), slabIds, roofIds, beamIds, stairIds, slabOpeningIds, roomIds, ' +
  'electroIds, dimensionIds, planLevelDimIds, sectionIds, draftIds (2D kresba).';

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
    'posunem zvednou (odsazení od podlaží); kóta posune jen kótovací čáru; otvor vikýře ' +
    'posune celý vikýř; podhled vázaný na místnost jde vodorovně jen s jejími stěnami. Ostatní prvky stojí. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  icon: 'move',
  shortcut: 'M',
  params: S.object({ ...SELECTION_PROPS, vector: VECTOR3_SCHEMA }, ['vector']),
  run(model, p, ctx) {
    const sel = pickSelection(p);
    const note = heldCeilings(model, sel, vec3(p.vector));
    return { model: moveSelection(model, sel, vec3(p.vector), ctx), ...(note && { notes: [note] }) };
  },
});

/** Volba kopie skupin ve výběru (pravidla-interakce: Skupiny prvků 5). */
export const GROUPS_SCHEMA = S.enumOf(
  ['linked', 'independent'],
  'celé vybrané skupiny: linked = Propojená kopie (výchozí, stejný typ), independent = Samostatná (V1-2)',
);

/** Nové skupiny (proti `before`) patří podlaží své kopie – kopie skupiny vložená na jiné podlaží. */
function groupsOn(m: Model, before: Model, storeys: StoreyMap, targetId: Id): Model {
  const groups = Object.fromEntries(
    Object.values(m.groups).map((g) => [
      g.id,
      before.groups[g.id] ? g : { ...g, storeyId: storeys.get(g.storeyId) ?? targetId },
    ]),
  );
  return { ...m, groups };
}

/**
 * Kopie výběru + nové instance celých vybraných skupin (Propojená / Samostatná). S `storeyId` jiného
 * podlaží, než na kterém výběr leží, vzniknou kopie na něm (revize 50-1, transform/storey-copy.ts).
 * Skříň celá nad střechou se vynechá (`keepHidden` ji nechá – knihovna atypů ji odmítne celou).
 */
export function copyWithGroups(
  model: Model,
  p: SelectionIds & { groups?: GroupCopyMode; storeyId?: Id },
  vs: readonly Vec3[],
  ctx: CommandContext,
  keepHidden = false,
) {
  const sel = pickSelection(p);
  const target = p.storeyId !== undefined && leavesStorey(model, sel, p.storeyId) ? p.storeyId : null;
  const away = target ? copySelectionToStorey(model, sel, vs, target, ctx) : null;
  const copied = away ?? copySelection(model, sel, vs, ctx);
  const r = keepHidden ? { ...copied, notes: [] } : dropAboveRoof(model, copied, ctx);
  const ids = Object.values(sel).flatMap((x) => [...(x ?? [])]);
  const m = regroupCopies(model, r.model, ids, vs.map(translation), r.maps, p.groups ?? 'linked', ctx);
  return {
    model: away && target ? groupsOn(m, r.model, away.storeys, target) : m,
    created: r.created as Id[],
    maps: r.maps,
    ...(r.notes.length && { notes: r.notes }),
  };
}

export const selectionCopy = defineCommand<
  SelectionIds & { vector?: VectorIn; vectors?: VectorIn[]; groups?: GroupCopyMode; storeyId?: Id }
>({
  name: 'selection.copy',
  label: 'Kopírovat výběr',
  description:
    'Zkopíruje vybrané prvky: vector = jedna kopie, vectors = kopie pro každý vektor (vícenásobná kopie: ' +
    'každý vektor od originálu). Kopie stěn se v cíli napojí na volné konce, otvor najde stěnu pod sebou, ' +
    'trám přepojí zakončení k prvku ve stejné poloze (jinak kolmý řez); kóta se kopíruje jen s prvky, které ' +
    'kótuje. Řez se nekopíruje. Celá sestava nábytku vezme i pracovní desku, věci na ní, spotřebiče a digestoř. Celé vybrané skupiny se zkopírují jako nové instance (groups). ' +
    'storeyId = cílové podlaží (vložení ze schránky v jiném pohledu): kopie vzniknou na něm, výšky zůstanou ' +
    'vůči podlaží stejné (vršek k desce mimo výběr nebo k podlaží, které nad cílem není, se změní na pevnou ' +
    'výšku) a vektor smí být nulový (stejné místo v půdorysu); otvor, elektro prvek na stěně a zábradlí na ' +
    'schodišti nebo hraně desky jdou jen se svým hostitelem, jinak se příkaz odmítne celý. Vrací id kopií. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  icon: 'copy',
  shortcut: 'K',
  params: S.object(
    {
      ...SELECTION_PROPS,
      vector: VECTOR3_SCHEMA,
      vectors: { type: 'array', items: VECTOR3_SCHEMA, minItems: 1 },
      groups: GROUPS_SCHEMA,
      storeyId: S.id,
    },
    [],
  ),
  run(model, p, ctx) {
    const vs = p.vectors ?? (p.vector ? [p.vector] : fail('invalid-params', 'Chybí vector nebo vectors'));
    return copyWithGroups(model, p, vs.map(vec3), ctx);
  },
});
