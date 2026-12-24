// Díly vlastní šablony po jednom (navrh-p2b-sablony 6.1, PS6): přidat (tvar doprostřed kusu), upravit název, roli,
// tvar, opakování a zrcadlení, kopie, smazat a umístit volbou z nabídky Umístit.
import type { Id } from '../../ids/index.ts';
import {
  CUT_ROLE,
  PART_AXES,
  type CustomTemplateDef,
  type PartDef,
} from '../../item-template/custom-types.ts';
import { evaluateDraft } from '../../item-template/edit/draft-eval.ts';
import { freePartId, freePartName, newPart, PART_KINDS } from '../../item-template/edit/part-kinds.ts';
import { PLACE_MODES, placePatch, type PlaceMode } from '../../item-template/edit/place.ts';
import type { Axis } from '../../item-template/edit/size-expr.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { editTemplate, PART_ID, withoutNull } from './template-edit.ts';

const partAt = (d: CustomTemplateDef, partId: string): PartDef =>
  d.parts.find((p) => p.id === partId) ?? fail('not-found', `Díl ${partId} v šabloně není`);

const KINDS = PART_KINDS.map((k) => k.key);
const KIND: JsonSchema = S.enumOf(
  KINDS,
  `druh dílu: ${PART_KINDS.map((k) => `${k.key} = ${k.label.toLowerCase()}`).join(', ')}`,
);
const kindOf = (key: string) =>
  PART_KINDS.find((k) => k.key === key) ?? fail('invalid-params', `kind: ${key}`);

/** Profil pro díl po dráze: zadaný, jinak první profil projektu. */
function profileFor(m: Model, needs: boolean | undefined, id?: string): string | undefined {
  if (!needs) return undefined;
  const found = id ?? Object.keys(m.profiles)[0];
  if (!found || !m.profiles[found])
    fail('invalid-params', 'Profil po dráze potřebuje profil v projektu – přidej ho v Knihovně › Profily');
  return found;
}

/** Role nového dílu: první role šablony; bez rolí se založí „Díly“. */
function roleFor(d: CustomTemplateDef, role?: string): { d: CustomTemplateDef; role: string } {
  if (role) return { d, role };
  const first = d.roles[0];
  if (first) return { d, role: first.key };
  return { d: { ...d, roles: [{ key: 'body', label: 'Díly' }] }, role: 'body' };
}

export const itemTemplateAddPart = defineCommand<{
  id: Id;
  kind: string;
  name?: string;
  role?: string;
  profileId?: Id;
}>({
  name: 'itemTemplate.addPart',
  label: 'Přidat díl šablony',
  description:
    'Přidá díl vlastní šablony daného druhu doprostřed kusu (poloviční míry kusu, stojí na podlaze, poloha ve ' +
    'vzorcích). Pak ho umísti itemTemplate.placePart, vzorce změň itemTemplate.setFormula. Vrací partId.',
  group: GROUP,
  examples: [{ id: 'TEMPLATE_ID', kind: 'box', name: 'Deska' }],
  params: S.object(
    {
      id: S.id,
      kind: KIND,
      name: { type: 'string', description: 'název dílu (výchozí podle druhu)' },
      role: { type: 'string', description: 'role materiálu (výchozí první role šablony)' },
      profileId: { type: 'string', description: 'profil projektu (jen pathProfile)' },
    },
    ['id', 'kind'],
  ),
  run(model, p) {
    const kind = kindOf(p.kind);
    const profileId = profileFor(model, kind.needsProfile, p.profileId);
    let partId = '';
    const r = editTemplate(model, p.id, (t) => {
      const { d, role } = kind.cut ? { d: t, role: CUT_ROLE } : roleFor(t, p.role);
      const part = newPart(d, kind, {
        role,
        ...(p.name && { name: p.name }),
        ...(profileId && { profileId }),
      });
      partId = part.id;
      return { ...d, parts: [...d.parts, part] };
    });
    return { ...r, output: { partId } };
  },
});

interface PartPatch {
  readonly name?: string;
  readonly role?: string;
  readonly kind?: string;
  readonly shape?: PartDef['shape'];
  readonly mirror?: 'x' | 'y' | null;
  readonly repeat?: PartDef['repeat'] | null;
  readonly profileId?: Id;
  readonly from?: PartDef['from'] | null;
  readonly join?: PartDef['join'] | null;
}

/** Tvar podle druhu z nabídky Tvar; rozměry, které nový tvar potřebuje a díl je nemá, se doplní. */
function withKind(m: Model, d0: CustomTemplateDef, p: PartDef, key: string, profileId?: Id) {
  const k = kindOf(key);
  // Z výřezu je zase díl: šablona bez skupin materiálu k němu dostane skupinu „Díly“.
  const { d, role } = k.cut
    ? { d: d0, role: CUT_ROLE }
    : p.role === CUT_ROLE
      ? roleFor(d0)
      : { d: d0, role: p.role };
  const id = profileFor(m, k.needsProfile, profileId);
  const now = evaluateDraft(d, {}, m.profiles).solids.find((x) => x.part === p.id);
  // Obrys začíná obdélníkem ve skutečné velikosti dílu, aby seděl i po volbě Držet přesný tvar.
  const size = now && { dx: now.dx, dy: now.dy, dz: now.dz };
  const made = newPart(d, k, { role: p.role, ...(id && { profileId: id }), ...(size && { size }) });
  const part: PartDef = {
    ...p,
    role,
    shape: made.shape,
    ...(made.dx !== undefined && p.dx === undefined && { dx: made.dx }),
    ...(made.dy !== undefined && p.dy === undefined && { dy: made.dy }),
    ...(made.dz !== undefined && p.dz === undefined && { dz: made.dz }),
  };
  return { d, part };
}

export const itemTemplateSetPart = defineCommand<{ id: Id; partId: string } & PartPatch>({
  name: 'itemTemplate.setPart',
  label: 'Upravit díl šablony',
  description:
    'Změní zadaná pole dílu vlastní šablony: name, role (materiál), kind (druh tvaru s výchozím nastavením) nebo ' +
    'celý shape, mirror x|y (zrcadlová kopie do šířky / hloubky), repeat { count, dx, dy, dz }; from (role „odečíst“); join { to, radius } (sloučit se zaobleným ' +
    'spojem); null u mirror, repeat, from a join = zruší. Polohu, rozměr a podmínku kreslení mění itemTemplate.setFormula.',
  group: GROUP,
  examples: [{ id: 'TEMPLATE_ID', partId: 'n', mirror: 'x', repeat: { count: 2, dy: 'hloubka - noha' } }],
  params: S.object(
    {
      id: S.id,
      partId: PART_ID,
      name: { type: 'string', description: 'název dílu' },
      role: {
        type: 'string',
        description: 'role materiálu, „výřez“ (otvor v hostiteli), nebo „odečíst“ (z ostatních dílů)',
      },
      from: {
        oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }],
        description: 'jen role „odečíst“: id dílů, ze kterých se odečte; null = ze všech, kterých se dotýká',
      },
      join: {
        oneOf: [{ type: 'object' }, { type: 'null' }],
        description: 'sloučit s dílem to, spoj zaoblit poloměrem radius (0 = ostrý); null = zvlášť',
      },
      kind: KIND,
      shape: { type: 'object', description: 'celý tvar dílu (popis v itemTemplate.language › shapes)' },
      mirror: { oneOf: [S.enumOf(['x', 'y'], 'osa'), { type: 'null' }], description: 'zrcadlová kopie' },
      repeat: { oneOf: [{ type: 'object' }, { type: 'null' }], description: 'opakování dílu' },
      profileId: { type: 'string', description: 'profil projektu (kind pathProfile)' },
    },
    ['id', 'partId'],
  ),
  run: (model, { id, partId, kind, profileId, ...patch }) =>
    editTemplate(model, id, (t) => {
      const old = partAt(t, partId);
      if (patch.name !== undefined && !patch.name.trim()) fail('invalid-params', 'name: díl potřebuje název');
      const base = kind ? withKind(model, t, old, kind, profileId) : { d: t, part: old };
      const next = withoutNull({ ...base.part, ...patch }) as PartDef;
      return { ...base.d, parts: t.parts.map((p) => (p.id === partId ? next : p)) };
    }),
});

/** Smazaný díl zmizí i ze sloučení a ze seznamu, ze kterého se odečítá (prázdný by odečítal ze všech dílů). */
function withoutSource(old: PartDef, partId: string): PartDef {
  const { join, ...alone } = old;
  const p = join?.to === partId ? alone : old;
  if (!p.from?.includes(partId)) return p;
  const { from, ...rest } = p;
  const left = from.filter((id) => id !== partId);
  return left.length ? { ...rest, from: left } : rest;
}

export const itemTemplateRemovePart = defineCommand<{ id: Id; partId: string }>({
  name: 'itemTemplate.removePart',
  label: 'Smazat díl šablony',
  description:
    'Smaže díl vlastní šablony (díly s ním sloučené se osamostatní); poslední viditelný díl šablony, kterou používají kusy, smazat nejde.',
  group: GROUP,
  params: S.object({ id: S.id, partId: PART_ID }, ['id', 'partId']),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const gone = partAt(t, p.partId);
      const only = t.parts.filter((x) => x.id !== p.partId && x.from?.every((id) => id === p.partId));
      if (only.length)
        fail(
          'invalid-params',
          `Jen z dílu ${gone.name} se odečítá ${only.map((x) => x.name).join(', ')} – nejdřív to smaž nebo přeřaď`,
        );
      const laces = t.parts.filter((x) => x.shape.kind === 'trim' && x.shape.on === p.partId);
      if (laces.length)
        fail(
          'invalid-params',
          `Po dílu ${gone.name} vede ${laces.map((x) => x.name).join(', ')} – nejdřív to smaž nebo přesuň`,
        );
      return { ...t, parts: t.parts.flatMap((x) => (x.id === p.partId ? [] : [withoutSource(x, p.partId)])) };
    }),
});

export const itemTemplateDuplicatePart = defineCommand<{ id: Id; partId: string; name?: string }>({
  name: 'itemTemplate.duplicatePart',
  label: 'Kopie dílu šablony',
  description:
    'Kopie dílu vlastní šablony se stejnými vzorci na stejném místě (pak ji přesuň). Vrací partId.',
  group: GROUP,
  params: S.object({ id: S.id, partId: PART_ID, name: { type: 'string', description: 'název kopie' } }, [
    'id',
    'partId',
  ]),
  run(model, p) {
    let partId = '';
    const r = editTemplate(model, p.id, (t) => {
      const old = partAt(t, p.partId);
      const copy = { ...old, id: freePartId(t), name: p.name?.trim() || freePartName(t, old.name) };
      partId = copy.id;
      return { ...t, parts: t.parts.flatMap((x) => (x.id === old.id ? [x, copy] : [x])) };
    });
    return { ...r, output: { partId } };
  },
});

export const itemTemplatePlacePart = defineCommand<{
  id: Id;
  partId: string;
  axis: Axis;
  mode: PlaceMode;
  otherId?: string;
}>({
  name: 'itemTemplate.placePart',
  label: 'Umístit díl šablony',
  description:
    'Umístí díl vlastní šablony v jedné ose a zapíše vzorce polohy a rozměru: start (levý kraj / zadní hrana / ' +
    'podlaha), center, end (jen x, y), fill (přes celý kus), equal (stejný okraj z obou stran), after (hned za díl ' +
    'otherId, svisle položit na díl), stretchStart (z: protáhnout k podlaze), stretchTo (z: nahoru až pod díl ' +
    'otherId). Volby a jejich vzorce předem ukáže itemTemplate.placements.',
  group: GROUP,
  examples: [{ id: 'TEMPLATE_ID', partId: 'n', axis: 'z', mode: 'stretchTo', otherId: 'd' }],
  params: S.object(
    {
      id: S.id,
      partId: PART_ID,
      axis: S.enumOf(PART_AXES, 'osa: x šířka, y hloubka, z výška'),
      mode: S.enumOf(PLACE_MODES, 'umístění'),
      otherId: { type: 'string', description: 'druhý díl (after, stretchTo)' },
    },
    ['id', 'partId', 'axis', 'mode'],
  ),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      partAt(t, p.partId);
      const patch =
        placePatch(t, p.partId, p.axis, p.mode, p.otherId) ??
        fail(
          'invalid-params',
          `mode: umístění ${p.mode} v ose ${p.axis} u tohoto dílu nejde (chybí otherId?)`,
        );
      return { ...t, parts: t.parts.map((x) => (x.id === p.partId ? { ...x, ...patch } : x)) };
    }),
});

export const TEMPLATE_PART_COMMANDS = [
  itemTemplateAddPart,
  itemTemplateSetPart,
  itemTemplateRemovePart,
  itemTemplateDuplicatePart,
  itemTemplatePlacePart,
];
