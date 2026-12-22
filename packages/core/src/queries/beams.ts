// Dotazy na trámy krovu pro AI (S4a): seznam s osou, průřezem, délkou, sklonem a objemem (stejný výpočet
// jako kresba, 3D, IFC a výkaz) a typy trámů s počtem použití.
import { beamPosition } from '../beam/positions.ts';
import { S } from '../commands/schema.ts';
import { beamCutLength, beamLength, beamMass, beamSection, beamSlope, beamVolume } from '../beam/geometry.ts';
import { profileArea, profileLabel } from '../beam/profile.ts';
import { allBeams, beamTypeUsage, findBeam } from '../beam/queries.ts';
import { braceResult, inferBracePlace } from '../beam/brace.ts';
import { beamEnds } from '../commands/beam/join.ts';
import { beamOffStorey } from '../beam/storey-check.ts';
import { beamDescription, beamIfc, beamTypeMass, strengthClass } from '../beam/type-data.ts';
import { BEAM_ROLE_NAMES, BEAM_ROLES, type BeamRole } from '../beam/types.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';
import { sectionToModel } from '../beam/section-points.ts';
import { fail } from '../commands/types.ts';
import { resolveSectionSnap, sectionSnapEdges } from '../section/snap.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const r1OrNull = (v: number | null) => (v === null ? null : r1(v));

export const beamList = defineQuery<{ storeyId?: string; role?: BeamRole }, unknown>({
  name: 'beam.list',
  label: 'Trámy',
  description:
    'Trámy krovu: role (a český název), třída IFC, typ (název, značka, průřez šířka × výška mm, materiál), ' +
    'osa start / end {x, y, z} (z nad podlažím, mm) a absolutní výšky konců (zAbs), délka osy (mm), délka řeziva po zakončení cutLength, zakončení startCut / endCut, sklon (°), ' +
    'objem (m³), natočení, zarovnání osy, stav, generátor a zámek ruční úpravy, place = uložené umístění ' +
    '(pozednice na zdi, vaznice pod krokvemi, pásek – sloupek, vaznice, strana, úhel, footHeight = ' +
    'výška spodní hrany na líci sloupku od podlahy; u staršího pásku odvozené ze zakončení), brace = výsledek ' +
    'pásku (arm = vzdálenost spoje s vaznicí od osy sloupku, length = délka osy, nebo error), kleština – krokve a výška z, výměna). Filtr storeyId, role.',
  group: 'Krov',
  params: S.object({ storeyId: S.id, role: S.enumOf(BEAM_ROLES, 'jen tato role') }, []),
  run: (m: Model, p) =>
    allBeams(m)
      .filter((b) => (!p.storeyId || b.storeyId === p.storeyId) && (!p.role || b.role === p.role))
      .map((b) => {
        const sec = beamSection(m, b);
        const e = m.storeys[b.storeyId]?.elevation ?? 0;
        return {
          id: b.id,
          storeyId: b.storeyId,
          role: b.role,
          roleName: BEAM_ROLE_NAMES[b.role],
          ifcClass: beamIfc(b.role, sec.type).ifcClass,
          typeId: b.typeId,
          typeName: sec.type?.name ?? '',
          mark: sec.type?.mark ?? '',
          position: beamPosition(m, b.id),
          width: sec.width,
          height: sec.height,
          material: (sec.type && m.materials[sec.type.materialId]?.name) ?? '',
          start: b.start,
          end: b.end,
          startZAbs: r1(b.start.z + e),
          endZAbs: r1(b.end.z + e),
          length: r1(beamLength(b)),
          cutLength: r1(beamCutLength(m, b)),
          startCut: b.startCut ?? { kind: 'square' },
          endCut: b.endCut ?? { kind: 'square' },
          place: b.place ?? inferBracePlace(m, b) ?? null,
          brace: b.role === 'brace' ? braceResult(m, b) : null,
          offStorey: beamOffStorey(m, b),
          slope: r1(beamSlope(b)),
          volume: Math.round(beamVolume(m, b) / 1e6) / 1000,
          mass: r1(beamMass(m, b)),
          profile: sec.type?.profile ?? { kind: 'rect' },
          rotation: b.rotation,
          vAlign: b.vAlign,
          hAlign: b.hAlign,
          status: b.status,
          generated: !!b.generator,
          locked: b.generator?.locked ?? false,
        };
      }),
});

export const beamTypeList = defineQuery<Record<string, never>, unknown>({
  name: 'beamType.list',
  label: 'Typy trámů',
  description:
    'Typy trámů: id, název, značka, průřez šířka × výška (mm), tvar profilu (rect / rhs / ipe / u / l ' +
    's tloušťkami), plocha průřezu (mm²), materiál (id a název), pevnostní třída z názvu materiálu, hmotnost ' +
    'massPerMetre (kg/m; null = materiál nemá objemovou hmotnost), popis do výpisu, třída IFC (null = podle prvku), ' +
    'výchozí zakončení startCut / endCut a prvek role nově kreslených trámů (null = nezadáno) a počet trámů typu.',
  group: 'Krov',
  params: S.object({}, []),
  run: (m: Model) =>
    Object.values(m.beamTypes).map((t) => ({
      id: t.id,
      name: t.name,
      mark: t.mark,
      width: t.width,
      height: t.height,
      profile: t.profile,
      profileLabel: profileLabel(t.profile, t.width, t.height),
      area: Math.round(profileArea(t.profile, t.width, t.height)),
      materialId: t.materialId,
      material: m.materials[t.materialId]?.name ?? '',
      strengthClass: strengthClass(m.materials[t.materialId]),
      massPerMetre: r1OrNull(beamTypeMass(m, t)),
      description: beamDescription(t),
      ifcClass: t.ifcClass ?? null,
      startCut: t.startCut ?? null,
      endCut: t.endCut ?? null,
      role: t.role ?? null,
      usage: beamTypeUsage(m, t.id),
    })),
});

export const sectionModelPoint = defineQuery<{ sectionId: string; u: number; z: number }, unknown>({
  name: 'section.modelPoint',
  label: 'Bod řezu v modelu',
  description:
    'Převede bod výkresu řezu (u = vodorovně po výkrese, z = výška nad ±0,000, mm) na bod modelu v rovině ' +
    'řezu {x, y, z} (z absolutně). Pro kreslení trámů v příčném řezu (zaměřená vazba krovu): beam.create ' +
    'chce z nad podlažím, tedy z − výška podlaží.',
  group: 'Krov',
  params: S.object({ sectionId: S.id, u: S.number('mm po výkrese'), z: S.number('výška nad ±0,000 (mm)') }, [
    'sectionId',
    'u',
    'z',
  ]),
  run: (m: Model, p) => {
    const s = m.sections[p.sectionId] ?? fail('not-found', `Řez ${p.sectionId} neexistuje`);
    const q = sectionToModel(m, s, { x: p.u, y: p.z });
    return { x: r1(q.x), y: r1(q.y), z: r1(q.z) };
  },
});

export const sectionSnapPoint = defineQuery<
  { sectionId: string; u: number; z: number; tolerance?: number },
  unknown
>({
  name: 'section.snapPoint',
  label: 'Přichycení v řezu',
  description:
    'Přichytí bod výkresu řezu (u, z v mm) jako myš v okně řezu: roh, střed hrany nebo bod na hraně ' +
    'řezaného prvku (stěna, deska, vrstvy střechy – i spodní líc nosné vrstvy, trám), úroveň podlaží; ' +
    'tolerance v mm (výchozí 50). Vrací {u, z, label, snapped}.',
  group: 'Krov',
  params: S.object(
    { sectionId: S.id, u: S.number('mm po výkrese'), z: S.number('výška (mm)'), tolerance: S.number('mm') },
    ['sectionId', 'u', 'z'],
  ),
  run: (m: Model, p) => {
    const s = m.sections[p.sectionId] ?? fail('not-found', `Řez ${p.sectionId} neexistuje`);
    const r = resolveSectionSnap(sectionSnapEdges(m, s), { x: p.u, y: p.z }, p.tolerance ?? 50);
    return { u: r1(r.point.x), z: r1(r.point.y), label: r.label, snapped: r.snapped };
  },
});

export const beamEndsQuery = defineQuery<{ beamId: string }, unknown>({
  name: 'beam.ends',
  label: 'Konce trámu',
  description:
    'Konce trámu po zakončení: u začátku i konce druh zakončení (cut) a bod, kde osa protne rovinu řezu ' +
    '{x, y, z} (z nad podlažím, mm) – kde trám skutečně končí (u okapu, hřebene, u líce druhého prvku).',
  group: 'Krov',
  params: S.object({ beamId: S.id }, ['beamId']),
  run: (m: Model, p) => {
    const b = findBeam(m, p.beamId) ?? fail('not-found', `Trám ${p.beamId} neexistuje`);
    return beamEnds(m, b);
  },
});
