// Celistvost – typy a knihovny projektu: materiály vrstev, skladby, úrovně priorit, šrafy, typy dílů vikýře.
import { findAppearance } from '../appearance/project.ts';
import { hatchExists } from '../hatch/project.ts';
import { symbolSound } from '../item/symbol.ts';
import { TEMPLATES } from '../item/templates/index.ts';
import { templateProfileRefs } from '../item-template/profiles-used.ts';
import type { Id } from '../ids/index.ts';
import type { WallLayer } from '../wall-type/types.ts';
import { req } from './check-elements.ts';
import { pathPartRefs } from './check-furniture.ts';
import { frontStyleUses, partRefs } from './check-hosted.ts';
import { each, who, type Owner, type Report } from './report.ts';

function checkLayers(r: Report, o: Owner, field: string, layers: readonly WallLayer[]): void {
  layers.forEach((l, i) => {
    r.ref(o, `${field}[${i}].materialId`, 'materials', req(l.materialId));
    r.ref(o, `${field}[${i}].overhangMaterialId`, 'materials', l.overhangMaterialId);
  });
}

/** Úroveň priority spojování musí být v tabulce úrovní. */
function checkLevel(r: Report, o: Owner, field: string, id: Id | null | undefined): void {
  if (id === null || id === undefined) return;
  if (r.model.joinPriorities.levels.some((l) => l.id === id)) return;
  r.add('dangling-ref', o, field, `${who(o)}: úroveň priority ${id} neexistuje (pole ${field})`, {
    part: 'joinPriorities',
    id,
  });
}

export function checkHatch(r: Report, o: Owner, field: string, id: string | null | undefined): void {
  if (!id || hatchExists(r.model.display, id)) return;
  r.add('dangling-ref', o, field, `${who(o)}: šrafa ${id} neexistuje (pole ${field})`, {
    part: 'display.hatches',
    id,
  });
}

/** Odkaz na povrch (navrh-povrchove-srafy 4.2): povrch projektu nebo knihovny. */
export function checkAppearance(r: Report, o: Owner, field: string, id: string | null | undefined): void {
  if (!id || findAppearance(r.model.display, id)) return;
  r.add('dangling-ref', o, field, `${who(o)}: povrch ${id} neexistuje (pole ${field})`, {
    part: 'display.appearances',
    id,
  });
}

/** Povrchy projektu: šrafa povrchu musí existovat. */
function checkAppearances(r: Report): void {
  for (const a of Object.values(r.model.display.appearances ?? {}))
    checkHatch(r, { part: 'display.appearances', id: a.id, label: `Povrch ${a.name}` }, 'hatchId', a.hatchId);
}

function checkMaterials(r: Report): void {
  checkAppearances(r);
  each(r, 'materials', (m, o) => {
    checkHatch(r, o, 'hatchId', m.hatchId);
    checkAppearance(r, o, 'appearanceId', m.appearanceId);
    checkLevel(r, o, 'joinLevelId', m.joinLevelId);
  });
  const o: Owner = { part: 'joinPriorities', id: '', label: 'Priority spojování' };
  for (const [category, id] of Object.entries(r.model.joinPriorities.categoryLevels ?? {}))
    checkLevel(r, o, `categoryLevels.${category}`, id);
}

function checkStairAndRailingTypes(r: Report): void {
  each(r, 'stairTypes', (t, o) => {
    r.ref(o, 'rulesId', 'stairRules', req(t.rulesId));
    r.ref(o, 'materialId', 'materials', t.materialId);
    r.ref(o, 'treads.materialId', 'materials', t.treads.materialId);
    r.ref(o, 'stringers.materialId', 'materials', t.stringers.materialId);
    t.assembly?.parts.forEach((p, i) =>
      r.ref(o, `assembly.parts[${i}].materialId`, 'materials', p.materialId),
    );
  });
  each(r, 'railingTypes', (t, o) => {
    r.ref(o, 'topRail.materialId', 'materials', t.topRail.materialId);
    r.ref(o, 'posts.materialId', 'materials', t.posts.materialId);
    r.ref(o, 'infill.materialId', 'materials', t.infill.materialId);
  });
  each(r, 'footingTypes', (t, o) => {
    t.parts.forEach((p, i) => r.ref(o, `parts[${i}].materialId`, 'materials', req(p.materialId)));
    t.cover?.forEach((l, i) => r.ref(o, `cover[${i}].materialId`, 'materials', req(l.materialId)));
  });
  each(r, 'ceilingTypes', (t, o) =>
    t.layers.forEach((l, i) => r.ref(o, `layers[${i}].materialId`, 'materials', req(l.materialId))),
  );
  each(r, 'ceilingEdgeTypes', (t, o) => r.ref(o, 'profileId', 'profiles', t.profileId));
  // Překlad nad otvorem (window/lintel.ts): null = Železobeton z knihovny.
  each(r, 'windowTypes', (t, o) => {
    r.ref(o, 'lintel.materialId', 'materials', t.lintel?.materialId);
    r.ref(o, 'roof.lining.materialId', 'materials', t.roof?.lining?.materialId);
    r.ref(o, 'shading.materialId', 'materials', t.shading?.materialId);
  });
}

export function checkTypes(r: Report): void {
  checkMaterials(r);
  each(r, 'compositions', (c, o) => checkLayers(r, o, 'layers', c.layers));
  each(r, 'wallTypes', (t, o) =>
    t.bands.forEach((b, i) => {
      r.ref(o, `bands[${i}].compositionId`, 'compositions', b.compositionId);
      checkLayers(r, o, `bands[${i}].layers`, b.layers);
    }),
  );
  each(r, 'slabTypes', (t, o) => r.ref(o, 'compositionId', 'compositions', req(t.compositionId)));
  each(r, 'roofTypes', (t, o) => {
    r.ref(o, 'compositionId', 'compositions', req(t.compositionId));
    r.ref(o, 'overhang.eave.materialId', 'materials', t.overhang?.eave?.materialId);
    r.ref(o, 'overhang.gable.materialId', 'materials', t.overhang?.gable?.materialId);
    r.ref(o, 'edgeProfiles.fascia.materialId', 'materials', t.edgeProfiles?.fascia?.materialId);
    r.ref(o, 'edgeProfiles.gutter.materialId', 'materials', t.edgeProfiles?.gutter?.materialId);
  });
  each(r, 'beamTypes', (t, o) => r.ref(o, 'materialId', 'materials', req(t.materialId)));
  each(r, 'coveringTypes', (t, o) => {
    r.ref(o, 'materialId', 'materials', t.materialId);
    checkAppearance(r, o, 'appearanceId', t.appearanceId);
  });
  checkStairAndRailingTypes(r);
  each(r, 'dormerTypes', (t, o) => {
    r.ref(o, 'frontWallTypeId', 'wallTypes', req(t.frontWallTypeId));
    r.ref(o, 'cheekWallTypeId', 'wallTypes', req(t.cheekWallTypeId));
    r.ref(o, 'roofTypeId', 'roofTypes', t.roofTypeId);
  });
  each(r, 'electroTypes', (t, o) => r.ref(o, 'groupId', 'electroGroups', req(t.groupId)));
  each(r, 'itemTypes', (t, o) => {
    r.ref(o, 'electroTypeId', 'electroTypes', t.electroTypeId);
    if ('custom' in t.source) r.ref(o, 'source.custom', 'itemTemplates', t.source.custom);
    else if (!(t.source.template in TEMPLATES))
      r.add('malformed', o, 'source.template', `${who(o)}: neznámá šablona ${t.source.template}`);
    Object.entries(t.materials).forEach(([role, id]) =>
      r.ref(o, `materials.${role}`, 'materials', id ?? undefined),
    );
    for (const [d, sym] of Object.entries(t.planSymbols ?? {}))
      if (!symbolSound(sym))
        r.add('malformed', o, `planSymbols.${d}`, `${who(o)}: poškozená značka typu (${d})`);
  });
  // Profily dílů vlastních šablon (PS8: schránka i převzetí je přinesou s šablonou).
  each(r, 'itemTemplates', (t, o) => {
    for (const ref of templateProfileRefs(t)) r.ref(o, ref.field, 'profiles', ref.id);
  });
  checkCabinetTypes(r);
}

/** Materiály, profily a styly čel těla typů skříní. */
function checkCabinetTypes(r: Report): void {
  each(r, 'cabinetTypes', (t, o) => {
    Object.entries(t.body.roles).forEach(([role, spec]) =>
      r.ref(o, `body.roles.${role}.materialId`, 'materials', spec.materialId ?? undefined),
    );
    t.body.boards.forEach((b, i) => {
      r.ref(o, `body.boards[${i}].materialId`, 'materials', b.materialId ?? undefined);
      for (const [k, id] of Object.entries(b.edgeProfiles ?? {}))
        r.ref(o, `body.boards[${i}].edgeProfiles.${k}`, 'profiles', id);
    });
    // Profilové dílce těla typu (atyp A3b).
    t.body.profileParts?.forEach((p, i) => {
      r.ref(o, `body.profileParts[${i}].profileId`, 'profiles', p.profileId);
      r.ref(o, `body.profileParts[${i}].materialId`, 'materials', p.materialId ?? undefined);
    });
    pathPartRefs(r, o, t.body, 'body.');
    frontStyleUses(r, o, t.body, 'body.');
    partRefs(r, o, t.body, 'body.');
  });
}
