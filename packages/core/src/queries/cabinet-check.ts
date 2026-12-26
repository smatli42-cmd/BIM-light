// Kontrola kolizí nábytku pro AI (vzor stair.check): skříň zasahující do stěny nebo překrývající jinou
// skříň, hloubka průniku a oprava (cabinet.update › position = posun ven). Stejné nálezy vrací každý zápis
// v findings a panel Kontrola (model.check). Nic nemění.
import { cabinetClashes } from '../cabinet/clash.ts';
import { panelClashes } from '../item/panel-clash.ts';
import { S } from '../commands/schema.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

export const cabinetCheckQuery = defineQuery<{ cabinetId?: Id; storeyId?: Id }, unknown>({
  name: 'cabinet.check',
  label: 'Kolize nábytku',
  description:
    'Kolize skříní: kind furnitureWall (skříň zasahuje do stěny) / furnitureClash (dvě skříně se překrývají ' +
    've stejné výšce; horní skříňka nad spodní není kolize), cabinetId, otherId (stěna / skříň), depth = ' +
    'hloubka průniku (mm), at, message a fix = oprava {command: cabinet.update, args: {cabinetId, position}} ' +
    '(posun ven o hloubku průniku; u partClash = podnož, podpěra police nebo čalounění z 3D předmětu naráží do dílce ' +
    'téhož kusu, háček nebo lišta na boku či příčce naráží do dílce, stěny nebo sousedního kusu, výklop nebo sklopná dvířka při otevírání narazí do sousedního kusu či stěny, nebo je úchytka na čalouněné ploše, fix není – změň díl, počet nebo dílec; spusť command_run se stejným name a args). ' +
    'panelClash = samostatný čalouněný panel (itemId, otherId) naráží do dílce, úchytky, stěny nebo jiného panelu, ' +
    'zakrývá otvor, brání otevření dvířek či zásuvky nebo už nesedí mezi skříněmi; prostý přesah přes dílec nález ' +
    'není. Volitelně jen skříň cabinetId (i jako druhá strana) nebo podlaží storeyId. Prázdné = bez kolizí.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id, storeyId: S.id }, []),
  run: (m, p) => [...cabinetClashes(m, p), ...panelClashes(m, p)],
});
