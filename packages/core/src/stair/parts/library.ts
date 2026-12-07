// Knihovna skladeb schodiště (rozhodnutí C7, bod 5 a 6 uživatele): čtyři výchozí sestavy dílů s hodnotami
// z praxe. Materiály se odkazují klíčem knihovny materiálů a při použití se najdou v projektu (chybí = materiál
// typu). Skladba se do typu kopíruje (základ 21: `assembly.key` = původ), pak se každý díl upravuje sám.
import type { Model } from '../../model/types.ts';
import {
  defaultPart,
  type StairAssembly,
  type StairBodyPart,
  type StairMemberPart,
  type StairPart,
  type StairRiserPart,
  type StairStringerPart,
  type StairTreadPart,
} from './types.ts';

type LibPart = StairPart & { readonly material: string };

export interface LibAssembly {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly parts: readonly LibPart[];
}

const body = (p: Partial<StairBodyPart>): LibPart => ({
  ...(defaultPart('body', 'body') as StairBodyPart),
  name: 'ŽB deska',
  ...p,
  material: 'reinforced-concrete',
});
const tread = (p: Partial<StairTreadPart>): LibPart => ({
  ...(defaultPart('tread', 'tread') as StairTreadPart),
  name: 'Stupnice',
  ...p,
  material: 'wood',
});
const riser = (p: Partial<StairRiserPart>): LibPart => ({
  ...(defaultPart('riser', 'riser') as StairRiserPart),
  name: 'Podstupnice',
  ...p,
  material: 'wood',
});
const stringer = (p: Partial<StairStringerPart>, material: string): LibPart => ({
  ...(defaultPart('stringer', 'stringer') as StairStringerPart),
  ...p,
  material,
});

const member = (p: Partial<StairMemberPart>): LibPart => ({
  ...(defaultPart('member', 'spindle') as StairMemberPart),
  name: 'Vřeteno',
  ...p,
  material: 'steel',
});

/** Skladby (C7: čtyři základní, K4b vřetenové); první je ŽB deska. */
export const STAIR_ASSEMBLY_LIBRARY: readonly LibAssembly[] = [
  {
    key: 'zb-deska',
    name: 'ŽB deska',
    description: 'monolitická železobetonová deska se stupni, tloušťka 150, spodek rovnoběžně se sklonem',
    parts: [body({})],
  },
  {
    key: 'zb-deska-obklad',
    name: 'ŽB deska s obkladem',
    description:
      'ŽB deska 150 a na ní dřevěný obklad – stupnice 40 s přesahem 20 a podstupnice 20, každý díl zvlášť ' +
      '(deska se o obklad sníží a ustoupí)',
    parts: [
      body({}),
      tread({ id: 'tread', name: 'Obklad stupnice', nosing: 20 }),
      riser({ name: 'Obklad čela' }),
    ],
  },
  {
    key: 'bocnice',
    name: 'Dvě bočnice se stupnicemi',
    description:
      'dvě boční dřevěné schodnice 60 × 300 (nad hranami stupňů o 60), stupnice 40 mezi nimi, bez podstupnic',
    parts: [
      stringer(
        { id: 'stringer', name: 'Bočnice', position: 'side', width: 60, depth: 300, offset: 0, above: 60 },
        'wood',
      ),
      tread({}),
    ],
  },
  {
    key: 'stredove-pasy',
    name: 'Dva středové pásy se stupnicemi',
    description:
      'dva ocelové pásy P15 × 200 pod stupni, odsazené 150 od okrajů, dřevěné stupnice 40 bez podstupnic ' +
      '(projekt uživatele, zkouška Z3); dole i nahoře uložené na nosnou desku',
    parts: [
      stringer(
        {
          id: 'stringer',
          name: 'Ocelové pásy',
          position: 'under',
          count: 2,
          offset: 150,
          width: 15,
          depth: 200,
          foot: { shape: 'horizontal', depth: 0, length: 150 },
          head: { shape: 'horizontal', depth: 0, length: 150 },
        },
        'steel',
      ),
      tread({}),
    ],
  },
  {
    key: 'vretenove',
    name: 'Vřetenové',
    description:
      'ocelové vřeteno Ø 160 ve středu oblouku (nad poslední stupeň o 1 000), dřevěné klínové stupnice 50 ' +
      'bez podstupnic – stupně nese vřeteno (K4b)',
    parts: [member({}), tread({ thickness: 50, landings: false })],
  },
];

const materialByKey = (m: Model, key: string) =>
  Object.values(m.materials).find((x) => x.source?.itemId === key)?.id ?? null;

/** Skladba z knihovny pro projekt (materiály podle klíčů); null = neznámý klíč. */
export function assemblyFromLibrary(m: Model, key: string): StairAssembly | null {
  const lib = STAIR_ASSEMBLY_LIBRARY.find((a) => a.key === key);
  if (!lib) return null;
  const parts = lib.parts.map(({ material, ...p }) => ({ ...p, materialId: materialByKey(m, material) }));
  return { key: lib.key, name: lib.name, parts };
}
