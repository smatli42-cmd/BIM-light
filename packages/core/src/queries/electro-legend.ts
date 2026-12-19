// Dotaz pro AI (navrh-jednotny-predmet J4): legenda elektro podlaží – stejné řádky jako výkaz electro-legend,
// včetně přístrojů v nábytku (blok zásuvek v desce stolu) a umístění stěna / nábytek; filtr umístění.
import { S } from '../commands/schema.ts';
import { legendDevices, legendRows, type DeviceLocation, type LegendRow } from '../electro/legend-rows.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const LOCATIONS: readonly DeviceLocation[] = ['stěna', 'strop', 'volně', 'nábytek'];

export const electroLegendQuery = defineQuery<
  { storeyId?: Id; location?: DeviceLocation; withoutFurniture?: boolean },
  LegendRow[]
>({
  name: 'electro.legend',
  label: 'Legenda elektro',
  description:
    'Legenda elektro (hlavní varianta, volitelně jen podlaží storeyId): řádek = elektro typ se skupinou, ' +
    'popisem, výškami „300 / 750“ (null strop = „strop“), umístěním („stěna, nábytek (S01)“), počtem Ks a ' +
    'počtem v nábytku. Počítá elektro prvky i předměty s elektro typem (itemType.electroTypeId), každý jednou. ' +
    'location = jen přístroje s tímto umístěním; withoutFurniture = bez přístrojů v nábytku.',
  group: 'Elektro',
  params: S.object(
    {
      storeyId: S.id,
      location: S.enumOf(LOCATIONS, 'umístění'),
      withoutFurniture: { type: 'boolean', description: 'vynechat přístroje v nábytku' },
    },
    [],
  ),
  run(m, p) {
    const devices = legendDevices(m).filter(
      (d) =>
        d.main &&
        (!p.storeyId || d.storeyId === p.storeyId) &&
        (!p.location || d.location === p.location) &&
        (!p.withoutFurniture || d.location !== 'nábytek'),
    );
    return legendRows(m, devices);
  },
});
