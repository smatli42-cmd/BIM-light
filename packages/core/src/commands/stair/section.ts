// Příkaz stair.section (K5, navrh-schodiste-2 část 5.1 „Řez“): řez schodištěm vedený nástupním ramenem
// (točité a vřetenové vně, celé v pohledu – Rozhodl Code 139, 143) v měřítku 1 : 50 s výškovými kótami podest
// (čistá i hrubá), světlými výškami a popisem ramen (kreslí ho generátor podle stylu). Řez je běžný řez
// projektu (section.update, section.delete); kóty jsou běžné anotace řezu navázané na schodiště a desky.
import type { Id } from '../../ids/index.ts';
import type { LevelDimension } from '../../level-dim/types.ts';
import type { Model } from '../../model/types.ts';
import type { SectionDimension } from '../../section-dim/types.ts';
import { stairSectionAnnotations } from '../../stair/section-annotations.ts';
import { stairSectionLine } from '../../stair/section-place.ts';
import { SECTION_LAYER } from '../../style/presets/defaults.ts';
import { S } from '../schema.ts';
import { newSection } from '../section/shape.ts';
import { putSection } from '../section/section.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, stairOf } from './shared.ts';

interface Params {
  stairId: Id;
  name?: string;
  scale?: number;
  annotations?: boolean;
}

/** Výškové kóty a světlé výšky do řezu `sectionId` (běžné anotace řezu). */
export function addStairSectionAnnotations(m: Model, stairId: Id, sectionId: Id, ctx: CommandContext) {
  const sec = m.sections[sectionId] ?? fail('not-found', `Řez ${sectionId} neexistuje`);
  const a = stairSectionAnnotations(m, stairOf(m, stairId), sec);
  const layer = SECTION_LAYER.id;
  const levels: LevelDimension[] = a.levels.map((l) => ({
    id: ctx.newId(),
    sectionId,
    ...l,
    absolute: false,
    annotationLayerId: layer,
    locked: false,
  }));
  const dims: SectionDimension[] = a.clear.map((c) => ({
    id: ctx.newId(),
    sectionId,
    orientation: 'vertical',
    ...c,
    annotationLayerId: layer,
    locked: false,
  }));
  const model: Model = {
    ...m,
    levelDims: { ...m.levelDims, ...Object.fromEntries(levels.map((d) => [d.id, d])) },
    sectionDims: { ...m.sectionDims, ...Object.fromEntries(dims.map((d) => [d.id, d])) },
  };
  return { model, ids: [...levels, ...dims].map((d) => d.id) };
}

export const stairSection = defineCommand<Params>({
  name: 'stair.section',
  label: 'Řez schodištěm',
  description:
    'Založí řez schodištěm stairId (ČSN 01 3420): čára v ose nástupního ramene, pohled ke zbytku schodiště, ' +
    'hloubka přes celé schodiště; točité a vřetenové (nástupní rameno po oblouku) celé v pohledu (čára vně). ' +
    'Řezané části s šrafou, pohled, zakryté hrany schodiště čárkovaně, popis ramen n × h × b podél sklonu ' +
    '(styl › sectionLabel). annotations (výchozí ano) přidá výškové kóty podest – čistá nad čarou, hrubá pod ' +
    'ní – a světlé výšky od podlahy u nástupu a od podest ke spodnímu líci desky nad nimi. scale výchozí 50, ' +
    'name výchozí „Řez X – schodiště“. Vrací [id řezu, id kót…].',
  group: GROUP,
  examples: [{ stairId: 'STAIR_ID' }, { stairId: 'STAIR_ID', scale: 20, annotations: false }],
  params: S.object(
    {
      stairId: S.id,
      name: { type: 'string', description: 'název řezu' },
      scale: S.number('měřítko (jmenovatel), výchozí 50', { exclusiveMinimum: 0 }),
      annotations: { type: 'boolean', description: 'výškové kóty podest a světlé výšky (výchozí ano)' },
    },
    ['stairId'],
  ),
  run(model, p, ctx) {
    const s = stairOf(model, p.stairId);
    const line = stairSectionLine(model, s) ?? fail('invalid', 'Schodiště nejde postavit – řez nejde vést');
    const id = ctx.newId();
    const sec = newSection(model, id, 'section', {
      points: [...line.points],
      direction: line.direction,
      depth: line.depth,
      scale: p.scale ?? 50,
      ...(p.name ? { name: p.name } : {}),
    });
    // Výkres schodiště 1 : 50 = střední podrobnost (šrafy, popis ramen, zakryté hrany – Rozhodl Code 143).
    const named = {
      ...sec,
      name: p.name ?? `${sec.name} – schodiště`,
      local: { ...sec.local, detail: 'medium' as const },
    };
    const m = putSection(model, named);
    if (p.annotations === false) return { model: m, created: [id] };
    const a = addStairSectionAnnotations(m, s.id, id, ctx);
    return { model: a.model, created: [id, ...a.ids] };
  },
});
