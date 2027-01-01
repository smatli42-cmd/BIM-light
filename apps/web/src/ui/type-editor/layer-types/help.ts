// Věty pod náhledem stěny, desky a střechy (docs/maketa-editor-typu-ostatni.md 2.1–2.3): klíč míry → co znamená.
// Klíče jsou stejné jako v kresbách (ui/layer-picture, data-d).
import type { Model, WallLayer, WallType } from '@bim-light/core';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { bandKey, layerViews, type LayerView } from '../../layer-picture/index.ts';
import type { LayerKind } from './ctx.ts';

type Help = Readonly<Record<string, FieldHint>>;

const WALL: Help = {
  tot: ['Celková tloušťka', 'součet vrstev; čte se, nepíše.'],
  bstep: ['Ustoupení pásu', 'o kolik je líc pásu za lícem hlavního pásu; u soklu okapní hrana.'],
  wop: ['Zakončení u otvorů', 'která povrchová vrstva zahne do ostění až k rámu.'],
  wend: ['Volný konec', 'která povrchová vrstva překryje čelo stěny.'],
  ref: ['Referenční čára', 'po ní se stěna kreslí; při změně tlouštěk zůstane na místě.'],
};
const SLAB: Help = {
  tot: ['Celková tloušťka', 'součet vrstev; u spádové vrstvy s nejmenší tloušťkou.'],
  slp: ['Spádová vrstva', 'nejmenší tloušťka je u vpusti, dál roste podle spádu desky.'],
  up: ['Vytažení hydroizolace', 'svisle na atiku nebo stěnu nad hotový povrch; nejméně 150 mm.'],
  walk: ['Pochozí střecha', 'kontrola hlídá atiku nebo zábradlí vysoké nejméně 1 000 mm.'],
};
const ROOF: Help = {
  tot: ['Celková tloušťka', 'součet vrstev kolmo ke střeše.'],
  ov: ['Přesah', 'délka přesahu je na každé hraně střechy zvlášť; tady je vzorová.'],
  off: ['Hranice přesahu', 'kde končí izolace a začíná přesah; měří se od líce zdi, + ven.'],
  raf: ['Krokve v přesahu', 'z nosné vrstvy pokračují jen krokve, izolace končí u stěny.'],
  rw: ['Krajní krokev u štítu', 'šířka krokve na konci přesahu; má-li střecha krov, vezme se z něj.'],
  sof: ['Podbití okapu', 'obložení zespodu: vodorovně, nebo rovnoběžně s krokvemi.'],
  sofh: ['Výška čela dutého okapu', 'od horní hrany pod krytinou dolů; spodek podhledu se dopočítá.'],
  sofg: ['Podbití štítu', 'vždy rovnoběžně se střechou.'],
  fas: ['Čelní prkno', 'kryje konce krokví, nese žlab.'],
  fash: ['Výška čelního prkna', 'od spodku podbití nahoru; má zakrýt čela krokví.'],
  gut: ['Okapní žlab', 'půlkruhový nebo hranatý, před čelním prknem.'],
  guts: ['Velikost žlabu', 'šířka žlabu: 100, 125 nebo 150 mm.'],
};
const EXTEND = {
  extt: ['Prodloužení nahoře', 'o kolik vrstva přesahuje horní konec stěny.'],
  extb: ['Prodloužení dole', 'o kolik vrstva přesahuje patu stěny, např. zateplení přes hranu desky.'],
} as const;
const HELP: Readonly<Record<LayerKind, Help>> = { wallType: WALL, slabType: SLAB, roofType: ROOF };

function role({ layer: l }: LayerView, kind: LayerKind): string {
  if (l.variable === 'slope' && kind === 'slabType') return 'spádová vrstva, nejmenší tloušťka u vpusti';
  if (l.variable === 'level') return 'vyrovnávací vrstva, horní líc zůstane vodorovný';
  if (l.function === 'insulation') return 'izolační vrstva';
  if (l.function === 'finish') return 'povrchová vrstva';
  if (kind === 'roofType') return 'nosná vrstva; její spodní líc je referenční rovina';
  return kind === 'wallType' ? 'jádro; k jeho lícům se vážou spoje a osazení oken' : 'jádro, nosná vrstva';
}

const endHelp = (k: string) => Object.entries(EXTEND).map(([end, hint]) => [`${k}${end}`, hint] as const);

/** Věty k výškovým pásům typu stěny. */
const bandHelp = (t: WallType | undefined): Help =>
  Object.fromEntries(
    (t && t.bands.length > 1 ? t.bands : []).map((b, i): [string, FieldHint] => [
      bandKey(i),
      b.height === null
        ? ['Hlavní pás', 'vyplní zbytek výšky stěny.']
        : i === 0
          ? ['Sokl', 'spodní pás, výška od paty stěny.']
          : [`Pás ${i + 1}`, 'výška nad pásem pod ním.'],
    ]),
  );

/** Věty pro druh typu a jeho vrstvy. */
export function helpOf(m: Model, kind: LayerKind, layers: readonly WallLayer[], id = ''): Help {
  const rows = layerViews(m, layers, kind === 'slabType').map(
    (l) => [l.k, [`${l.no}. ${l.name}`, `${role(l, kind)}, tloušťka ${l.text} mm.`]] as const,
  );
  const ends = kind === 'wallType' ? rows.flatMap(([k]) => endHelp(k)) : [];
  return { ...Object.fromEntries([...rows, ...ends]), ...HELP[kind], ...bandHelp(m.wallTypes[id]) };
}
