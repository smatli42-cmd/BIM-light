// Pole generátoru krovu pro plné vazby (záložka Vaznice; pokyn uživatele 2026-11-29 – stojatá stolice se
// dvěma vaznicemi na sloupcích, vzpěry, kleštiny ve dvou úrovních, hambalek; 2026-11-30 pásky zadané výškou
// napojení na sloupek od podlahy a úhlem) a předvolba této skladby.
import type { FrameField } from './params.ts';
import { TRUSS_KINDS, type RoofFrameSettings } from './types.ts';

export const TRUSS_FIELDS: readonly FrameField[] = [
  {
    key: 'trusses',
    label: 'Plné vazby (2 vaznice na sloupcích)',
    tab: 'purlins',
    kind: 'bool',
    where: 'both',
    description:
      'dvě středové vaznice pod krokvemi, v plných vazbách sloupky, vzpěry, dolní a horní kleštiny, hambalek',
  },
  {
    key: 'trussKind',
    label: 'Stolice',
    tab: 'purlins',
    kind: 'enum',
    where: 'both',
    options: TRUSS_KINDS.map((k) => [
      k,
      k === 'lying' ? 'Ležatá (šikmé sloupky)' : 'Stojatá (svislé sloupky)',
    ]),
    description:
      'druh stolice plných vazeb: standing = stojatá (svislé sloupky pod vaznicemi, vzpěry, pásky k vaznici), ' +
      'lying = ležatá (šikmé sloupky z podlahy k vaznicím, rozpěra mezi hlavami, pásky k rozpěře, kleštiny přes rozpětí)',
  },
  {
    key: 'lyingAngle',
    label: 'Sklon šikmých sloupků (°)',
    tab: 'purlins',
    kind: 'number',
    where: 'dialog',
    min: 45,
    max: 85,
    description: 'ležatá stolice: sklon šikmých sloupků od vodorovné (°, 45–85); pata se dopočítá',
  },
  {
    key: 'trussSpacing',
    label: 'Rozteč plných vazeb (nejvýš)',
    tab: 'purlins',
    kind: 'number',
    unit: 'mm',
    where: 'both',
    min: 1000,
    max: 8000,
    description: 'největší vzdálenost plných vazeb po délce hřebene (mm); délka se dělí rovnoměrně',
  },
  {
    key: 'purlinHeight',
    label: 'Horní líc vaznic k podlaží',
    tab: 'purlins',
    kind: 'number',
    unit: 'mm',
    where: 'both',
    storeyLevel: true,
    min: 0,
    max: 20000,
    description: 'výška horního líce středových vaznic nad podlažím střechy (mm); poloha vaznice ze sklonu',
  },
  {
    key: 'postTypeId',
    label: 'Průřez sloupků',
    tab: 'purlins',
    kind: 'beamType',
    where: 'dialog',
    description: 'typ trámu sloupků plných vazeb',
  },
  {
    key: 'struts',
    label: 'Vzpěry',
    tab: 'purlins',
    kind: 'bool',
    where: 'dialog',
    description: 'šikmé vzpěry od paty sloupku ven pod dolní kleštiny',
  },
  {
    key: 'lowerCollars',
    label: 'Dolní kleštiny',
    tab: 'purlins',
    kind: 'bool',
    where: 'dialog',
    description: 'párové kleštiny po bocích sloupku od krokve ke sloupku',
  },
  {
    key: 'lowerCollarHeight',
    label: 'Výška osy dolních kleštin k podlaží',
    tab: 'purlins',
    kind: 'number',
    unit: 'mm',
    where: 'dialog',
    storeyLevel: true,
    min: 0,
    max: 20000,
    description: 'výška osy dolních kleštin nad podlažím střechy (mm)',
  },
  {
    key: 'upperCollars',
    label: 'Horní kleštiny',
    tab: 'purlins',
    kind: 'bool',
    where: 'dialog',
    description: 'párové kleštiny přes obě roviny nad vaznicemi (krokev – krokev)',
  },
  {
    key: 'collarBeam',
    label: 'Hambalek',
    tab: 'purlins',
    kind: 'bool',
    where: 'dialog',
    description: 'hambalek mezi hlavami sloupků pod vaznicemi',
  },
  {
    key: 'braces',
    label: 'Pásky u sloupků',
    tab: 'purlins',
    kind: 'bool',
    where: 'dialog',
    description: 'pásky od sloupku k vaznici na obě strany (v rovině vaznice)',
  },
  {
    key: 'braceHeight',
    label: 'Výška napojení pásku na sloupek od podlahy',
    tab: 'purlins',
    kind: 'number',
    unit: 'mm',
    where: 'dialog',
    storeyLevel: true,
    min: 0,
    max: 20000,
    description:
      'výška spodní hrany pásku v místě, kde protne líc sloupku, nad podlažím střechy (mm); horní konec se ' +
      'dopočítá k vaznici',
  },
  {
    key: 'braceAngle',
    label: 'Úhel pásků od vodorovné (°)',
    tab: 'purlins',
    kind: 'number',
    where: 'dialog',
    min: 20,
    max: 70,
    description: 'úhel pásků od vodorovné (°, 20–70)',
  },
];

export type FramePreset = 'standing2' | 'lying2';
export const FRAME_PRESETS: readonly FramePreset[] = ['standing2', 'lying2'];
export const FRAME_PRESET_NAMES: Readonly<Record<FramePreset, string>> = {
  standing2: 'Stojatá stolice se 2 vaznicemi',
  lying2: 'Ležatá stolice se 2 vaznicemi',
};

/** Změny nastavení předvolby (výšky zůstanou z výchozích podle střechy). */
export function presetPatch(p: FramePreset): Partial<RoofFrameSettings> {
  if (p === 'standing2')
    return {
      rafters: true,
      wallplates: true,
      ridgePurlin: false,
      collars: false,
      trusses: true,
      struts: true,
      lowerCollars: true,
      upperCollars: true,
      collarBeam: true,
      braces: true,
      trussKind: 'standing',
    };
  if (p === 'lying2')
    return {
      rafters: true,
      wallplates: true,
      ridgePurlin: false,
      collars: false,
      trusses: true,
      trussKind: 'lying',
      struts: false,
      lowerCollars: true,
      upperCollars: false,
      collarBeam: true,
      braces: true,
    };
  return {};
}
