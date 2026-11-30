// Dotazy na generátor krovu (S4b): seznam generátorů s počty trámů po rolích a zámky, a náhled „co by se
// vygenerovalo“ se zadaným nastavením (bez zápisu; okno průvodce z něj bere i výchozí hodnoty).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { mergeSettings } from '../commands/roof-frame/create.ts';
import type { Model } from '../model/types.ts';
import { findRoof } from '../roof/queries.ts';
import { defaultFrameSettings } from '../roof-frame/defaults.ts';
import { frameBeams, frameOfRoof } from '../roof-frame/generate.ts';
import { frameMembers } from '../roof-frame/members.ts';
import { FRAME_SETTINGS_SCHEMA } from '../roof-frame/params.ts';
import { frameTrusses } from '../roof-frame/truss-list.ts';
import type { RoofFrameSettings } from '../roof-frame/types.ts';
import { defineQuery } from './types.ts';

const countRoles = (roles: readonly string[]) =>
  roles.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r]: (acc[r] ?? 0) + 1 }), {});

export const roofFrameList = defineQuery<{ roofId?: string }, unknown>({
  name: 'roofFrame.list',
  label: 'Krovy (generátory)',
  description:
    'Generátory krovu: id, střecha, nastavení (které části, průřezy typeId, rozteč, výška kleštin k podlaží ' +
    'mm, stav), počet trámů po rolích, zamčené (ručně upravené) trámy lockedBeamIds a počet smazaných částí.',
  group: 'Krov',
  params: S.object({ roofId: S.id }, []),
  run: (m: Model, p) =>
    Object.values(m.roofFrames)
      .filter((f) => !p.roofId || f.roofId === p.roofId)
      .map((f) => {
        const beams = frameBeams(m, f.id);
        return {
          id: f.id,
          roofId: f.roofId,
          settings: f.settings,
          beams: beams.length,
          roles: countRoles(beams.map((b) => b.role)),
          lockedBeamIds: beams.filter((b) => b.generator?.locked).map((b) => b.id),
          removed: f.removed.length,
        };
      }),
});

export const roofFramePreview = defineQuery<{ roofId: string } & Partial<RoofFrameSettings>, unknown>({
  name: 'roofFrame.preview',
  label: 'Náhled krovu',
  description:
    'Co by generátor krovu na střeše roofId vytvořil se zadaným nastavením (nezadaná pole = nastavení ' +
    'stávajícího krovu, jinak výchozí): úplné nastavení settings, počty po rolích a trámy (klíč, role, ' +
    'délka osy mm, body osy absolutně). Model se nemění.',
  group: 'Krov',
  params: S.object({ roofId: S.id, ...FRAME_SETTINGS_SCHEMA }, ['roofId']),
  run(m: Model, p) {
    const roof = findRoof(m, p.roofId) ?? fail('not-found', `Střecha ${p.roofId} neexistuje`);
    const { roofId: _r, ...rest } = p;
    const base = frameOfRoof(m, roof.id)?.settings ?? defaultFrameSettings(m, roof);
    const settings = mergeSettings(m, base, rest);
    const members = frameMembers(m, roof, settings).map((x) => ({
      key: x.key,
      role: x.role,
      typeId: x.typeId,
      length: Math.round(Math.hypot(x.end.x - x.start.x, x.end.y - x.start.y, x.end.z - x.start.z)),
      start: x.start,
      end: x.end,
    }));
    return { settings, roles: countRoles(members.map((x) => x.role)), members };
  },
});

export const roofFrameTrusses = defineQuery<{ roofId: string }, unknown>({
  name: 'roofFrame.trusses',
  label: 'Plné vazby krovu',
  description:
    'Plné vazby krovu střechy roofId: klíč vazby truss (pro roofFrame.moveTruss), poloha along (mm od ' +
    'začátku hřebene, osa sloupků), id trámů vazby beamIds a locked = všechny zamčené (zaměřený krov).',
  group: 'Krov',
  params: S.object({ roofId: S.id }, ['roofId']),
  run(m: Model, p) {
    const f = frameOfRoof(m, p.roofId) ?? fail('not-found', `Střecha ${p.roofId} nemá krov`);
    return frameTrusses(m, f);
  },
});
