// Dotaz pro AI a panel Kontrola (plán stěn Z10): varování modelu – překrývající se stěny, nenapojené
// konce u jiné stěny, příliš krátké stěny. Nic nemění; varují, nebrání.
import { checkBoxes } from '../beam-box/check.ts';
import { checkWalls, DEFAULT_MIN_LENGTH, type CheckIssue } from '../check/walls.ts';
import { checkParapets } from '../parapet/check.ts';
import { checkFoundation } from '../footing/check.ts';
import { checkDrainage } from '../flat-roof/check.ts';
import { checkCollars } from '../roof-frame/collar-holes.ts';
import { checkRoofPlaces } from '../check/roof-place.ts';
import { checkPlates } from '../check/plates.ts';
import { checkRingBeams } from '../check/ring-beams.ts';
import { checkRoofWindows } from '../check/roof-windows.ts';
import { checkBrokenRooms } from '../check/broken-rooms.ts';
import { checkDimTexts } from '../check/dim-text.ts';
import { checkTerrainRt } from '../check/terrain-rt.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { FIXTURE_LIMITS, fixtureIssues, type FixtureLimits } from '../fixture/check.ts';
import { panelClashes } from '../item/panel-clash.ts';
import { seatingClashes } from '../item/seating/index.ts';
import { S } from '../commands/schema.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const limit = (what: string, v: number) => S.number(`${what} (mm), výchozí ${v}`, { minimum: 0 });

/** Meze předmětů; program je bere z nastavení uživatele. */
const LIMITS_SCHEMA = S.object(
  {
    axis: limit('osa WC a umyvadla od boční stěny', FIXTURE_LIMITS.axis),
    wc: limit('volno před WC', FIXTURE_LIMITS.wc),
    basin: limit('volno před umyvadlem', FIXTURE_LIMITS.basin),
    bath: limit('volno před vanou', FIXTURE_LIMITS.bath),
  },
  [],
);

export const modelCheck = defineQuery<
  { storeyId?: Id; minLength?: number; fixtureLimits?: Partial<FixtureLimits> },
  CheckIssue[]
>({
  name: 'model.check',
  label: 'Kontrola modelu',
  description:
    'Varování modelu: overlap (překrývající se stěny), unconnected (konec stěny u jiné stěny, ale nenapojený), ' +
    'detached (napojené stěny, které se rozešly a nedotýkají se; stěnu posuň o 10 mm a zpět, roh se dotáhne), ' +
    `short (stěna kratší než minLength, výchozí ${DEFAULT_MIN_LENGTH} mm), parapet (atika ploché střechy nižší ` +
    'než vytažení hydroizolace), fallGuard (pochozí střecha bez atiky nebo zábradlí 1000 mm), odvodnění ' +
    'plochých střech jako roof.drainageCheck (drainCount, drainEdge, drainArea, slope, valley, scupper), dimText ' +
    '(kóta 2D s přepsaným textem, draftIds; vrátit = draft.setDimText text null), terrainRt (ručně zadaný RT se od terénu liší o víc než 50 mm, levelDimIds), roofWindowGap (dvě střešní okna v jedné rovině blíž než šířka krokve; wallIds = ' +
    'id otvorů obou oken), roofWindowPlane (střešní okno přes hřeben, nároží nebo okraj roviny), dormerPlace (vikýř se ' +
    'do střechy nevejde a zůstal v původním tvaru), collarInHole (kleština krovu končí v otvoru střechy, kde krokev není), plateOutsideCore (pozednice leží na zdi mimo nosnou vrstvu, zdivo pod ní nekončí rovně), plateHeights (nad jednou zdí jsou pozednice v různé výšce, platí nejnižší; wallIds = [zeď, pozednice…]), openingInRing (okno nebo dveře zasahují do věnce na zdi), roomBroken (výpočet místnosti spadl: 0 m² a bez popisu; wallIds = [místnost], příčina v textu), furnitureWall / ' +
    'furnitureClash (skříň zasahuje do stěny / překrývá jinou skříň; wallIds = [skříň, stěna nebo skříň], ' +
    'oprava cabinet.check › fix), partClash (podnož, podpěra police nebo čalounění naráží do dílce téhož kusu, úchytka na čalounění), ' +
    'seatingClash (předmět osazený v desce naráží do dílce skříňky; wallIds = ' +
    '[předmět, skříň]), panelClash (čalouněný panel naráží, brání otevření nebo nesedí mezi skříněmi; wallIds = [panel, ' +
    'skříň, stěna nebo panel]), základy: footingMissing (nosná stěna nebo sloupek bez základu na podlaží, kde už základy jsou), footingShallow ' +
    '(spára mělčí než mez), footingOffset (pas mimo stěnu; meze project.setFoundationRules), footingBuried (základ celý v jiném, nemá tvar), footingFlat (základ nemá výšku – horní líc pod tlustou deskou není nad spárou), footingOpening (prostup u spáry, rohu nebo odskoku), ' +
    'footingStep (odskok vyšší než beton pasu), zařizovací předměty (wallIds = [předmět, stěna, dveře nebo druhý kus]): ' +
    'fixtureWall (zasahuje do stěny), fixtureDoor (v průchodu dveří nebo v dráze křídla), fixtureClash (překrývá jiný kus), ' +
    'fixtureAxis (osa WC nebo umyvadla blízko boční stěny), fixtureFront (málo volna vpředu; meze fixtureLimits), beamBox (kaslík na trám: nenavazuje podhled, trám nebo krokev ho prorazí; wallIds = [kaslík, trám]). Každé má ' +
    'stěny, místo (mm) a text; fix = {command, params} oprava jedním příkazem. ' +
    'Volitelně jen podlaží storeyId.',
  group: 'Kontrola',
  params: S.object(
    {
      storeyId: S.id,
      minLength: S.number('mez krátké stěny (mm)', { minimum: 0 }),
      fixtureLimits: LIMITS_SCHEMA,
    },
    [],
  ),
  run: (m, p) => [
    ...checkWalls(m, p),
    ...checkParapets(m, p.storeyId),
    ...checkDrainage(m, p.storeyId),
    ...checkFoundation(m, p.storeyId),
    ...checkDimTexts(m, p.storeyId),
    ...checkTerrainRt(m, p.storeyId),
    ...checkRoofWindows(m, p.storeyId),
    ...checkRoofPlaces(m, p.storeyId),
    ...checkCollars(m, p.storeyId),
    ...checkBrokenRooms(m, p.storeyId),
    ...checkPlates(m, p.storeyId),
    ...checkRingBeams(m, p.storeyId),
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
    ...fixtureIssues(m, p.storeyId, { ...FIXTURE_LIMITS, ...p.fixtureLimits }).map((x) => ({
      kind: x.kind,
      wallIds: [x.itemId, ...(x.otherId ? [x.otherId] : [])],
      at: x.at,
      message: x.message,
    })),
    ...panelClashes(m, { storeyId: p.storeyId }).map((x) => ({
      kind: x.kind,
      wallIds: [x.itemId, x.otherId],
      at: x.at,
      message: x.message,
    })),
    ...checkBoxes(m, p.storeyId).map((x) => ({
      kind: 'beamBox' as const,
      wallIds: [x.boxId, ...(x.beamIds ?? [])],
      at: x.at,
      message: x.message,
    })),
  ],
});
