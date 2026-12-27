// Profily jako knihovna projektu (ED5, převzato z A3a; STAV-editor-2d Rozhodl Code 49, 52): nový profil ze
// šablony, z parametrů nebo z obrysu, úprava (název, rozměry parametrického, obrys kresleného), kopie, převod
// parametrického na kreslený a smazání (používaný profil smazat nejde). Kreslený profil = blok účelu Profil
// v Editoru 2D; kresbu v něm mění příkazy draft.* a block.*, obrys profilu uloží profile.apply.
import { contourBox, normalizeContour, EMPTY_CONTOUR } from '../../profile/contour.ts';
import { contourIssues } from '../../profile/from-drafts.ts';
import { PROFILE_FORM_DIMS, PROFILE_FORMS } from '../../profile/param.ts';
import { insertPoint, PROFILE_INSERTS, type ProfileInsert } from '../../profile/insert.ts';
import { profileOrigin, shapeContour } from '../../profile/profile.ts';
import { profileUsers } from '../../profile/rail.ts';
import { PROFILE_TEMPLATES, profileTemplate, templateRef } from '../../profile/templates.ts';
import type { Contour, ProfileDef, ProfileForm } from '../../profile/types.ts';
import type { Model } from '../../model/types.ts';
import { duplicateBlock, removeBlock } from '../block/block.ts';
import { blockOf2D, freeBlockName, putBlock2D } from '../block/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  CONTOUR,
  contourIn,
  drawContour,
  freeProfileName,
  GROUP,
  newProfileBlock,
  profileOf,
  putProfile,
  type ContourIn,
} from './shared.ts';

const DIMS = {
  type: 'object',
  description:
    'rozměry parametrického tvaru (mm): b šířka, h výška, d průměr, t stěna, tw stojina, tf pásnice',
} as const;

/** Rozměry tvaru: jen klíče, které tvar má, kladné. */
function dimsOf(form: ProfileForm, dims: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of PROFILE_FORM_DIMS[form]) {
    const v = dims[k];
    if (v === undefined) fail('invalid', `Tvaru ${form} chybí rozměr ${k}`);
    if (!(v > 0) || v > 5000) fail('invalid', `Rozměr ${k} musí být 0–5000 mm`);
    out[k] = v;
  }
  return out;
}

const INSERT = {
  description:
    'bod vložení (kterým bodem průřezu se profil položí na dráhu): origin = počátek 0,0 obrysu (výchozí u ' +
    'contour), center = střed obalového obdélníku (výchozí u form), bottom-left / bottom-center / bottom-right / ' +
    'top-left / top-center / top-right = roh nebo střed hrany, nebo bod { x, y } v mm',
  oneOf: [{ type: 'string', enum: [...PROFILE_INSERTS] }, S.point],
} as const;

const center = (c: Contour) => {
  const b = contourBox(c);
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
};

/** Kreslený profil: blok s obrysem nakresleným do něj (bod vložení podle base.origin, jinak střed; prázdný = 0, 0). */
/** Obrys, který by profile.apply odmítl (křížení, nulová plocha), se neuloží ani přímým zadáním. */
function checkedContour(c: Contour): Contour {
  if (c.points.length < 2) return c;
  const issue = contourIssues(c)[0];
  if (issue) fail('invalid', issue.message);
  return c;
}

function drawnProfile(m: Model, base: Omit<ProfileDef, 'shape'>, c: Contour, ctx: CommandContext) {
  const empty = c.points.length < 2;
  const nb = newProfileBlock(m, base.name, empty ? { x: 0, y: 0 } : (base.origin ?? center(c)), ctx);
  const model = empty ? nb.model : drawContour(nb.model, nb.block.id, c, ctx);
  const { origin: _o, ...rest } = base;
  const origin = empty ? undefined : nb.block.base;
  const p: ProfileDef = {
    ...rest,
    shape: { kind: 'drawn', blockId: nb.block.id, contour: c },
    ...(origin && { origin }),
  };
  return { model: putProfile(model, p), created: [p.id, nb.block.id] };
}

interface CreateIn {
  name?: string;
  template?: string;
  form?: ProfileForm;
  dims?: Record<string, number>;
  contour?: ContourIn;
  insert?: ProfileInsert;
}

export const profileCreate = defineCommand<CreateIn>({
  name: 'profile.create',
  label: 'Nový profil',
  description:
    'Nový profil (průřez) v knihovně projektu: template = šablona (' +
    PROFILE_TEMPLATES.map((t) => t.key).join(', ') +
    '), nebo form + dims = parametrický tvar (' +
    PROFILE_FORMS.join(', ') +
    '), nebo contour = kreslený obrys (body mm, x doprava, y nahoru; holes = otvory; bod vložení = počátek 0,0 obrysu, jinak insert); nic = prázdný kreslený ' +
    'profil. Kreslený profil = blok účelu Profil (Editor 2D, app.editor {open: "editor2d", blockId}); kresbu ' +
    'mění draft.* s blockId, kóty block.addDim / draft.createDim, obrys uloží profile.apply. Vrátí [id profilu, ' +
    'id bloku]. Profil použije šatní tyč (cabinet.setRails › profileId).',
  group: GROUP,
  params: S.object(
    {
      name: { type: 'string' },
      template: S.enumOf(
        PROFILE_TEMPLATES.map((t) => t.key),
        'šablona profilu',
      ),
      form: S.enumOf(PROFILE_FORMS, 'parametrický tvar'),
      dims: DIMS,
      contour: CONTOUR,
      insert: INSERT,
    },
    [],
  ),
  examples: [
    { template: 'vlys-70x20', name: 'Vlys 60' },
    { form: 'rhs', dims: { b: 40, h: 20, t: 2 }, name: 'Jekl 40 × 20' },
  ],
  run(model, p, ctx) {
    const t = p.template
      ? (profileTemplate(p.template) ?? fail('not-found', `Šablona ${p.template} není`))
      : null;
    const id = ctx.newId();
    const name = freeProfileName(model, p.name?.trim() || t?.name || 'Profil');
    const source = p.template ? { source: templateRef(p.template) } : {};
    const shape =
      t?.shape ??
      (p.form ? { kind: 'param' as const, form: p.form, dims: dimsOf(p.form, p.dims ?? {}) } : null);
    if (shape?.kind === 'param') {
      const at = p.insert ? { origin: insertPoint(shapeContour(shape), p.insert) } : {};
      const prof: ProfileDef = { id, name, shape, ...source, ...at };
      return { model: putProfile(model, prof), created: [id] };
    }
    const c = normalizeContour(shape ? shape.contour : p.contour ? contourIn(p.contour) : EMPTY_CONTOUR);
    // Vlastní obrys se klade počátkem 0,0 (fronta-nalezu-2 PK2-3), šablona svým bodem vložení.
    const insert = p.insert ?? (t ? null : 'origin');
    const at = insert ? insertPoint(c, insert) : t?.origin;
    return drawnProfile(model, { id, name, ...source, ...(at && { origin: at }) }, checkedContour(c), ctx);
  },
});

export const profileUpdate = defineCommand<{
  profileId: string;
  name?: string;
  dims?: Record<string, number>;
  contour?: ContourIn;
  insert?: ProfileInsert;
}>({
  name: 'profile.update',
  label: 'Upravit profil',
  description:
    'Změní název profilu (i jeho bloku), rozměry parametrického (dims) nebo celý obrys kresleného (contour s ' +
    'otvory – kresba bloku se nahradí, kóty bloku odpadnou, obrys se rovnou použije). Šatní tyče z profilu ' +
    'dostanou nový rozměr. insert = nový bod vložení (jako u profile.create).',
  group: GROUP,
  params: S.object(
    { profileId: S.id, name: { type: 'string' }, dims: DIMS, contour: CONTOUR, insert: INSERT },
    ['profileId'],
  ),
  run(model, p, ctx) {
    const old = profileOf(model, p.profileId);
    const name = p.name === undefined ? old.name : p.name.trim();
    if (!name) fail('invalid', 'Název profilu nesmí být prázdný');
    let m = model;
    let next: ProfileDef = name === old.name ? old : { ...old, name: freeProfileName(model, name) };
    if (p.dims) {
      if (old.shape.kind !== 'param')
        fail('invalid', 'Rozměry dims má jen parametrický profil; kreslený mění kóty');
      next = {
        ...next,
        shape: { ...old.shape, dims: dimsOf(old.shape.form, { ...old.shape.dims, ...p.dims }) },
      };
    }
    if (old.shape.kind === 'drawn') {
      const blockId = old.shape.blockId;
      const b = blockOf2D(m, blockId);
      if (next.name !== old.name) m = putBlock2D(m, { ...b, name: freeBlockName(m, next.name) });
      if (p.contour) {
        const c = checkedContour(normalizeContour(contourIn(p.contour)));
        m = drawContour(m, blockId, c, ctx);
        next = { ...next, shape: { kind: 'drawn', blockId, contour: c }, origin: b.base };
      }
    } else if (p.contour) fail('invalid', 'Obrys má jen kreslený profil (profile.toDrawn)');
    if (p.insert) {
      const origin = insertPoint(shapeContour(next.shape), p.insert);
      next = { ...next, origin };
      // Kreslený profil: bod vložení je základní bod bloku (profile.apply ho odtud čte).
      if (next.shape.kind === 'drawn')
        m = putBlock2D(m, { ...blockOf2D(m, next.shape.blockId), base: origin });
    }
    return { model: putProfile(m, next) };
  },
});

export const profileDuplicate = defineCommand<{ profileId: string; name?: string }>({
  name: 'profile.duplicate',
  label: 'Kopie profilu',
  description: 'Zkopíruje profil (kreslený i s blokem, kresbou a kótami) pod novým jménem. Vrátí id kopie.',
  group: GROUP,
  params: S.object({ profileId: S.id, name: { type: 'string' } }, ['profileId']),
  run(model, p, ctx) {
    const old = profileOf(model, p.profileId);
    const name = freeProfileName(model, p.name?.trim() || old.name);
    const id = ctx.newId();
    if (old.shape.kind !== 'drawn') return { model: putProfile(model, { ...old, id, name }), created: [id] };
    const d = duplicateBlock(model, blockOf2D(model, old.shape.blockId), name, ctx.newId);
    const blockId = d.created[0] as string;
    const copy: ProfileDef = { ...old, id, name, shape: { ...old.shape, blockId } };
    return { model: putProfile(d.model, copy), created: [id, ...d.created] };
  },
});

export const profileToDrawn = defineCommand<{ profileId: string }>({
  name: 'profile.toDrawn',
  label: 'Převést na kreslený',
  description:
    'Převede parametrický profil na kreslený (stejný tvar nakreslený do bloku Editoru 2D), aby šel upravit ' +
    'nástroji Editoru 2D. Vrátí id bloku.',
  group: GROUP,
  params: S.object({ profileId: S.id }, ['profileId']),
  run(model, p, ctx) {
    const old = profileOf(model, p.profileId);
    if (old.shape.kind === 'drawn') return { model, created: [old.shape.blockId] };
    const c = normalizeContour(shapeContour(old.shape));
    const r = drawnProfile(model, { ...old, origin: profileOrigin(old) }, c, ctx);
    return { model: r.model, created: r.created.slice(1) };
  },
});

export const profileDelete = defineCommand<{ profileId: string }>({
  name: 'profile.delete',
  label: 'Smazat profil',
  description:
    'Smaže profil z knihovny projektu i s blokem kresby. Profil použitý u šatní tyče, dílce, vlastní ' +
    'šablony předmětu nebo hrany podhledu smazat nejde (nejdřív jiný profil).',
  group: GROUP,
  params: S.object({ profileId: S.id }, ['profileId']),
  run(model, p) {
    const old = profileOf(model, p.profileId);
    const users = profileUsers(model, old.id);
    const where = users.map(
      (id) =>
        model.cabinets[id]?.name ??
        model.cabinetTypes[id]?.name ??
        model.frontStyles[id]?.name ??
        model.itemTemplates[id]?.name ??
        model.ceilingEdgeTypes[id]?.name ??
        id,
    );
    if (users.length) fail('invalid', `Profil „${old.name}“ používá ${where.join(', ')} – nejde smazat`);
    const { [old.id]: _gone, ...profiles } = model.profiles;
    const m = { ...model, profiles };
    return { model: old.shape.kind === 'drawn' ? removeBlock(m, old.shape.blockId) : m };
  },
});
