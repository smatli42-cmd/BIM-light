// Příkaz: rozmístit vybrané prvky rovnoměrně (standard ručního kreslení 2.8, etapa RK7).
import { distribute, type DistributeBy } from '../../distribute/index.ts';
import type { SelectionIds } from '../../transform/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { pickSelection, SELECTION_HELP, SELECTION_PROPS } from './move-copy.ts';

const mm = (v: number) => (Math.round(v * 10) / 10).toLocaleString('cs-CZ');

export const selectionDistribute = defineCommand<SelectionIds & { by?: DistributeBy; angle?: number }>({
  name: 'selection.distribute',
  label: 'Rozmístit rovnoměrně',
  description:
    'Rozmístí v půdorysu tři a víc vybraných prvků mezi dva krajní: krajní stojí, vnitřní se posunou ve směru ' +
    'řady. by = gap (výchozí, stejné mezery mezi obrysy) nebo centre (stejné rozteče středů). Směr řady se ' +
    'pozná sám (příčky a krokve kolmo k sobě, řada středů v přímce po ní, jinak vodorovně nebo svisle), nebo ho ' +
    'dá angle ve stupních (0 = vodorovně, 90 = svisle). Celá vybraná skupina, sestava nábytku a stěna s vybranými otvory jsou ' +
    'jeden kus; text a výkresová značka se berou vložným bodem; kóty a místnosti ve výběru se přeskočí. Když se ' +
    'prvky mezi krajní nevejdou, nic se nezmění. ' +
    SELECTION_HELP,
  group: 'Úpravy',
  params: S.object(
    {
      ...SELECTION_PROPS,
      by: S.enumOf(['gap', 'centre'], 'gap = stejné mezery (výchozí), centre = stejné rozteče středů'),
      angle: { type: 'number', description: 'směr řady ve stupních; chybí = podle prvků' },
    },
    [],
  ),
  run(model, p, ctx) {
    const r = distribute(model, pickSelection(p), p, ctx);
    const what = p.by === 'centre' ? 'rozteč středů' : 'mezera';
    const note = r.moved
      ? `Rozmístěno: ${what} ${mm(r.step)} mm, krajní prvky stojí.`
      : `Prvky už jsou rozmístěné rovnoměrně (${what} ${mm(r.step)} mm).`;
    return { model: r.model, notes: [note] };
  },
});

export const DISTRIBUTE_COMMANDS = [selectionDistribute];
