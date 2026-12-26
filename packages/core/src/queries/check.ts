// Dotaz pro AI a panel Kontrola (plán stěn Z10): varování modelu – překrývající se stěny, nenapojené
// konce u jiné stěny, příliš krátké stěny. Nic nemění; varují, nebrání.
import { checkWalls, DEFAULT_MIN_LENGTH, type CheckIssue } from '../check/walls.ts';
import { checkParapets } from '../parapet/check.ts';
import { checkFoundation } from '../footing/check.ts';
import { checkDrainage } from '../flat-roof/check.ts';
import { checkRoofWindows } from '../check/roof-windows.ts';
import { checkDimTexts } from '../check/dim-text.ts';
import { checkTerrainRt } from '../check/terrain-rt.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { panelClashes } from '../item/panel-clash.ts';
import { seatingClashes } from '../item/seating/index.ts';
import { S } from '../commands/schema.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

export const modelCheck = defineQuery<{ storeyId?: Id; minLength?: number }, CheckIssue[]>({
  name: 'model.check',
  label: 'Kontrola modelu',
  description:
    'Varování modelu: overlap (překrývající se stěny), unconnected (konec stěny u jiné stěny, ale nenapojený), ' +
    `short (stěna kratší než minLength, výchozí ${DEFAULT_MIN_LENGTH} mm), parapet (atika ploché střechy nižší ` +
    'než vytažení hydroizolace), fallGuard (pochozí střecha bez atiky nebo zábradlí 1000 mm), odvodnění ' +
    'plochých střech jako roof.drainageCheck (drainCount, drainEdge, drainArea, slope, valley, scupper), dimText ' +
    '(kóta 2D s přepsaným textem, draftIds; vrátit = draft.setDimText text null), terrainRt (ručně zadaný RT se od terénu liší o víc než 50 mm, levelDimIds), roofWindowGap (dvě střešní okna v jedné rovině blíž než šířka krokve; wallIds = ' +
    'id otvorů obou oken), furnitureWall / ' +
    'furnitureClash (skříň zasahuje do stěny / překrývá jinou skříň; wallIds = [skříň, stěna nebo skříň], ' +
    'oprava cabinet.check › fix), partClash (podnož, podpěra police nebo čalounění naráží do dílce téhož kusu, úchytka na čalounění), ' +
    'seatingClash (předmět osazený v desce naráží do dílce skříňky; wallIds = ' +
    '[předmět, skříň]), panelClash (čalouněný panel naráží, brání otevření nebo nesedí mezi skříněmi; wallIds = [panel, ' +
    'skříň, stěna nebo panel]), základy: footingMissing (nosná stěna nebo sloupek bez základu na podlaží, kde už základy jsou), footingShallow ' +
    '(spára mělčí než mez), footingOffset (pas mimo stěnu; meze project.setFoundationRules), footingBuried (základ celý v jiném, nemá tvar), footingFlat (základ nemá výšku – horní líc pod tlustou deskou není nad spárou), footingOpening (prostup u spáry, rohu nebo odskoku), ' +
    'footingStep (odskok vyšší než beton pasu). Každé má ' +
    'stěny, místo (mm) a text; fix = {command, params} oprava jedním příkazem. ' +
    'Volitelně jen podlaží storeyId.',
  group: 'Kontrola',
  params: S.object({ storeyId: S.id, minLength: S.number('mez krátké stěny (mm)', { minimum: 0 }) }, []),
  run: (m, p) => [
    ...checkWalls(m, p),
    ...checkParapets(m, p.storeyId),
    ...checkDrainage(m, p.storeyId),
    ...checkFoundation(m, p.storeyId),
    ...checkDimTexts(m, p.storeyId),
    ...checkTerrainRt(m, p.storeyId),
    ...checkRoofWindows(m, p.storeyId),
    ...cabinetClashes(m, { storeyId: p.storeyId }).map((x) => ({
      kind: x.kind,
      wallIds: [...new Set([x.cabinetId, x.otherId])],
      at: x.at,
      message: x.message,
    })),
    ...seatingClashes(m, { storeyId: p.storeyId }).map((x) => ({
      kind: 'seatingClash' as const,
      wallIds: [x.itemId, x.cabinetId],
      at: x.at,
      message: x.message,
    })),
    ...panelClashes(m, { storeyId: p.storeyId }).map((x) => ({
      kind: x.kind,
      wallIds: [x.itemId, x.otherId],
      at: x.at,
      message: x.message,
    })),
  ],
});
