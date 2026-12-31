// Obsah karty prvku (koncepce rozhraní 2 I, připomínka uživatele 2026-11-30): titulek, hlavní údaj a řádky
// pro každý druh prvku. Jen formátuje data z jádra (`elementInfo`), nic nepočítá.
import { areaText } from '@bim-light/core';
import type { ElementInfo, SlabFunction } from '@bim-light/core';
import { plural } from './content-list/types.ts';
import type { IconName } from './icons/paths.ts';

const mm = (v: number) => `${Math.round(v)} mm`;
const m2 = (v: number) => areaText(v * 1e6);

export interface Card {
  readonly icon: IconName;
  readonly title: string;
  readonly sub: string;
  readonly head: string;
  readonly note: string;
  readonly rows: readonly [string, string][];
}

const lvl = (v: number) => `${v >= 0 ? '+' : '−'}${(Math.abs(v) / 1000).toFixed(3).replace('.', ',')}`;

const SLAB_NAMES: Readonly<Record<SlabFunction, string>> = {
  structure: 'Deska',
  base: 'Základová deska',
  floor: 'Podlaha',
  ceiling: 'Strop',
  roof: 'Deska',
};

function slabCard(i: Extract<ElementInfo, { kind: 'slab' }>): Card {
  const fn = SLAB_NAMES[i.slabFunction];
  return {
    icon: 'slab',
    title: fn,
    sub: `${fn} · ${i.storeyName}`,
    head: `${m2(i.area)} · ${mm(i.thickness)}`,
    note: 'plocha · tloušťka',
    rows: [
      ['Typ', `${i.mark} ${i.typeName}`],
      ['Horní líc', lvl(i.top)],
      ['Spodní líc', lvl(i.bottom)],
      ['Obvod', `${i.perimeter.toFixed(2).replace('.', ',')} m`],
      ['Vrstva', i.layerName],
    ],
  };
}

function roofCard(i: Extract<ElementInfo, { kind: 'roof' }>): Card {
  return {
    icon: 'slab',
    title: 'Střecha',
    sub: `Střecha · ${i.storeyName}`,
    head: `${m2(i.area)} · ${plural(i.planes, 'rovina', 'roviny', 'rovin')}`,
    note: 'plocha · roviny',
    rows: [
      ['Typ', `${i.mark} ${i.typeName}`],
      ['Ref. čára', lvl(i.refLevel)],
      ['Okap', lvl(i.eaveLevel)],
      ['Hřeben', lvl(i.ridgeLevel)],
      ['Vrstva', i.layerName],
    ],
  };
}

const STATE: Record<string, string> = {
  ok: 'v pořádku',
  'not-enclosed': 'neuzavřená',
  'in-wall': 'bod ve stěně',
  redundant: 'nadbytečná',
  invalid: 'vadné údaje',
};

function roomCard(i: Extract<ElementInfo, { kind: 'room' }>): Card {
  return {
    icon: 'room',
    title: `${i.number} ${i.name}`,
    sub: `Místnost · ${i.storeyName}`,
    head: m2(i.area),
    note: 'plocha podle ČSN 73 4301',
    rows: [
      ['Obvod', `${i.perimeter.toFixed(2).replace('.', ',')} m`],
      ['Výška', mm(i.height)],
      ['Objem', `${i.volume.toFixed(2).replace('.', ',')} m³`],
      ['Kontrola', STATE[i.state] ?? i.state],
      ['Vrstva', i.layerName],
    ],
  };
}

const OTHER_ICONS: Partial<Record<string, IconName>> = {
  stair: 'stair',
  railing: 'railing',
  cabinet: 'cabinet',
  footing: 'footing',
  ceiling: 'ceiling',
  beamBox: 'ceiling',
  dimension: 'dimension',
  planLevelDim: 'dimension',
  section: 'section',
  draft: 'draft-line',
};

/** Obecná karta druhů bez vlastní karty (schodiště, zábradlí, kóty, 2D kresba…): druh, kde leží, typ, vrstva. */
function otherCard(i: Extract<ElementInfo, { kind: 'other' }>): Card {
  const where = i.storeyName || i.sectionName;
  const rows: [string, string][] = [];
  if (i.typeName) rows.push(['Typ', i.typeName]);
  if (i.sectionName) rows.push(['Řez', i.sectionName]);
  rows.push(['Vrstva', i.layerName]);
  if (i.box) {
    const { width, bottom, length } = i.box;
    rows.unshift(['Délka', mm(length)]);
    return {
      icon: 'ceiling',
      title: i.name,
      sub: `${i.name} · ${where}`,
      head: `${mm(width)} · ${mm(bottom)}`,
      note: 'šířka · dno nad podlahou',
      rows,
    };
  }
  return {
    icon: OTHER_ICONS[i.elementKind] ?? 'slab',
    title: i.name,
    sub: where ? `${i.name} · ${where}` : i.name,
    head: i.ownName || i.typeName || i.name,
    note: i.ownName ? 'označení a název' : i.typeName ? 'typ' : 'druh prvku',
    rows,
  };
}

function baseCard(i: ElementInfo): Card {
  if (i.kind === 'wall')
    return {
      icon: 'wall',
      title: 'Stěna',
      sub: `Stěna · ${i.storeyName}`,
      head: `${mm(i.length)} · ${m2(i.sideAreaNet)}`,
      note: 'délka · čistá plocha boku',
      rows: [
        ['Délka', mm(i.length)],
        ['Tloušťka', mm(i.thickness)],
        ['Výška', mm(i.height)],
        ['Skladba', i.typeName],
        ['Plocha boku', `${m2(i.sideArea)} / čistá ${m2(i.sideAreaNet)}`],
        ['Vrstva', i.layerName],
      ],
    };
  if (i.kind === 'slab') return slabCard(i);
  if (i.kind === 'room') return roomCard(i);
  if (i.kind === 'roof') return roofCard(i);
  if (i.kind === 'window') return windowCard(i);
  if (i.kind === 'beam') return beamCard(i);
  if (i.kind === 'electro') return electroCard(i);
  if (i.kind === 'slabOpening') return slabOpeningCard(i);
  if (i.kind === 'other') return otherCard(i);
  return {
    icon: 'opening',
    title: i.name,
    sub: `${i.name} · ${i.storeyName}`,
    head: `${Math.round(i.width)} × ${mm(i.height)}`,
    note: 'šířka × výška',
    rows: [
      ['Parapet', mm(i.sill)],
      ['Spodní hrana', `${mm(i.bottom)} nad ±0`],
      ['Ve stěně', i.hostTypeName],
      ['Vrstva', i.layerName],
    ],
  };
}

type Of<K extends ElementInfo['kind']> = Extract<ElementInfo, { kind: K }>;

function windowCard(i: Of<'window'>): Card {
  const door = i.windowKind === 'door';
  const name = door ? 'Dveře' : 'Okno';
  const rows: [string, string][] = [['Typ', `${i.mark} ${i.typeName}`]];
  if (!door) rows.push(['Parapet', mm(i.sill)]);
  rows.push(
    ['Rám', `${Math.round(i.frameWidth)} × ${mm(i.frameHeight)}`],
    ['Otevírání', `${i.operation}${i.hand ? ` (${i.hand})` : ''}`],
    ['Ve stěně', i.hostTypeName],
    ['Vrstva', i.layerName],
  );
  return {
    icon: door ? 'door' : 'window',
    title: `${name} ${i.mark}`,
    sub: `${name} · ${i.storeyName}`,
    head: `${Math.round(i.width)} × ${mm(i.height)}`,
    note: 'šířka × výška otvoru',
    rows,
  };
}

function beamCard(i: Of<'beam'>): Card {
  return {
    icon: 'beam',
    title: i.roleName,
    sub: `Trám · ${i.storeyName}`,
    head: `${i.profile} · ${mm(i.length)}`,
    note: 'průřez · délka osy',
    rows: [
      ['Typ', `${i.mark} ${i.typeName}`.trim()],
      ['Sklon', `${i.slope}°`],
      ['Materiál', i.materialName],
      ['Vrstva', i.layerName],
    ],
  };
}

function electroCard(i: Of<'electro'>): Card {
  return {
    icon: 'bulb',
    title: i.typeName,
    sub: `Elektro · ${i.storeyName}`,
    head: i.height === null ? i.mark || '—' : `${i.mark ? `${i.mark} · ` : ''}${mm(i.height)}`,
    note: i.height === null ? 'značka' : 'značka · výška nad podlahou',
    rows: [
      ['Popis', i.description],
      ['Skupina', i.groupName],
      ['Vrstva', i.layerName],
    ],
  };
}

function slabOpeningCard(i: Of<'slabOpening'>): Card {
  return {
    icon: 'opening',
    title: 'Otvor v desce',
    sub: `Otvor · ${i.storeyName}`,
    head: m2(i.area),
    note: 'plocha',
    rows: [
      ['Desek', String(i.slabs)],
      ['Vrstva', i.layerName],
    ],
  };
}

const STATUS: Record<string, string> = { existing: 'stávající', demolished: 'bourání', new: 'nový' };

/** Karta prvku s řádkem Stav (fáze) před vrstvou. */
export function card(i: ElementInfo): Card {
  const c = baseCard(i);
  const rows = [...c.rows];
  // Anotace, krov a skupina stav (fázi) nemají.
  if (i.kind === 'other' && !i.hasStatus) return c;
  rows.splice(Math.max(0, rows.length - 1), 0, ['Stav', STATUS[i.status] ?? i.status]);
  return { ...c, rows: rows.filter(([, v]) => v !== '') };
}
