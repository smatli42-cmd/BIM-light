// Navázané přepočty po příkazu (základ 4: nic se neukládá jako kresba, vše jde za svým hostitelem):
// vikýře, schodiště, zábradlí, otvory, desky, elektro, trámy, krov, automatické pohledy, skupiny.
// Vyčleněno z editor.ts (základ 33).
import { followBeamCuts, followBeamPlaces } from '../beam/follow.ts';
import { followCabinetAnnotations } from '../cabinet/follow-annotations.ts';
import { followCeilingSheets } from '../ceiling-sheet/follow.ts';
import { followBeamBoxes } from '../beam-box/follow.ts';
import { followBoxDims } from '../beam-box/follow-dims.ts';
import { followCeilings } from '../ceiling/follow.ts';
import { followCutouts } from '../cutout/follow.ts';
import { followLayerDims } from '../dimension/layer-follow.ts';
import { followSectionLayerDims } from '../section-dim/layer-follow.ts';
import { followDimRows } from '../dimension/follow-rows.ts';
import { followDims } from '../drafting/dim2d-follow.ts';
import { followWorktops } from '../worktop/follow.ts';
import { followAssemblies } from '../furniture-assembly/follow.ts';
import { followFixtureTags } from '../fixture/tags.ts';
import { followFootings } from '../footing/follow.ts';
import { followDormerCeilings } from '../dormer/ceiling-part.ts';
import { followDormers } from '../dormer/follow.ts';
import { followElectro } from '../electro/follow.ts';
import { followLabels } from '../furniture/label-follow.ts';
import { followPanelMarks } from '../furniture/panel-marks.ts';
import { followTypeMarks } from '../furniture/type-marks.ts';
import { followPieces, handOverPieces } from '../piece-drawing/follow.ts';
import { followViewFolders } from '../view-folder/follow.ts';
import { pruneLabelOffsets } from '../section-label/offsets.ts';
import { followGroups } from '../group/follow.ts';
import { rivalSources } from '../group/rival-sources.ts';
import { followInTurn } from '../group/in-turn.ts';
import { followHiddenLines } from '../line-hide/follow.ts';
import { followMounts } from '../item/mount-follow.ts';
import type { Model } from '../model/types.ts';
import { followLostOpenings } from '../rules/lost-openings.ts';
import { followOpenings } from '../opening/follow.ts';
import { followRailings } from '../railing/follow.ts';
import { collarNotes } from '../roof-frame/collar-holes.ts';
import { followRoofFrames } from '../roof-frame/follow.ts';
import { followRoofWindows } from '../roof-window/follow.ts';
import { followSlabs } from '../slab/link.ts';
import { followStairs } from '../stair/follow.ts';
import { followFronts } from '../wall-front/follow.ts';
import { followTurned } from '../wall-turn/follow.ts';
import { roofPlaceNotes } from '../check/roof-place.ts';
import { followElevations } from './section/auto.ts';
import { followTerrainLevels } from '../level-dim/terrain-section.ts';
import { withTurnedOutlines } from '../transform/turned-outlines.ts';
import type { CommandContext } from './types.ts';

/**
 * Model po příkazu se všemi navázanými přepočty; `b` = model před příkazem. Do `notes` přepočty zapíší
 * upozornění, co cestou zaniklo (nikdy potichu – revize 39-1, 08-2).
 */
export function followAll(b: Model, after: Model, ctx: CommandContext, notes?: string[]): Model {
  const own: string[] = [];
  // Předstěna za svou stěnou jako první: otvory, předměty i místnosti pak vidí hotové stěny.
  const m = followOnce(b, followTurned(b, followFronts(b, after, own)), ctx, own);
  if (notes) own.push(...roofPlaceNotes(b, m), ...collarNotes(b, m));
  notes?.push(...own.filter((n, i) => own.indexOf(n) === i && !notes.includes(n)));
  return m;
}

function followOnce(b: Model, after: Model, ctx: CommandContext, notes: string[]): Model {
  const id = ctx.newId;
  const base = withTurnedOutlines(b, after);
  const framed = followRoofFrames(
    b,
    followBeamPlaces(
      b,
      followElectro(
        b,
        // Zábradlí po hranách desky až po přepočtu desek: přečíslování hran podle nového obrysu (R1204-1).
        followRailings(
          base,
          // Otvory schodišť až po deskách: podlaha podle místnosti se teprve teď posunula (RD-89).
          followStairs(
            b,
            followSlabs(b, followOpenings(b, followRoofWindows(b, followDormers(b, after, id))), notes, base),
            id,
            notes,
          ),
          notes,
        ),
        notes,
      ),
    ),
    id,
  );
  // Kleština a výměna mezi krokvemi, které krov právě posunul nebo smazal (RD-12).
  const m = followBeamPlaces(b, framed);
  // Zakončení trámů ke zmizelým prvkům se ruší až po krovu (ten maže své trámy).
  // Kóty k dílcům až po sestavách: společný díl (sokl) odebere vlastní dílec skříně (RD-64).
  // Předměty jdou za přihrádkou, deskou nebo dílcem (S2, J1); zaniklý hostitel je nechá volně stát.
  const cabs = followMounts(
    b,
    followWorktops(
      b,
      followCabinetAnnotations(b, handOverPieces(b, followAssemblies(b, m, notes), notes)),
      notes,
    ),
    notes,
  );
  // Popisky nábytku za svými kusy ještě před přenosem mezi instancemi skupin (ten je kopíruje i s kusy).
  const cut = followLabels(b, followBeamCuts(b, cabs));
  // Příkaz změnil víc propojených instancí téže skupiny: změny se provedou po jedné, jako postupné příkazy (08-4).
  const rivals = rivalSources(b, after, cut);
  if (rivals) {
    notes.length = 0;
    return followInTurn(b, after, rivals, (from, to) => followAll(from, to, ctx, notes));
  }
  const linked = followGroups(b, followElevations(b, followTerrainLevels(b, cut), id), ctx, notes, after);
  // Předmět mimo skupinu na kusu, který přenos nahradil nebo smazal (RD-17).
  const grouped = linked === cut ? linked : followMounts(cut, linked, notes);
  // Přenos mezi instancemi skupin maže a kopíruje prvky – umístění a zakončení trámů se zkontrolují ještě jednou.
  // Výřezy od předmětů (dřez na desce) až nakonec – deska a skříňky už stojí na místě.
  // Kóty 2D: vazba na zmizelou nebo přečíslovanou kresbu se odpojí (kontrola rozdílu ED3/ED4).
  const cutouts = followCutouts(grouped === cut ? grouped : followBeamCuts(b, followBeamPlaces(b, grouped)));
  // Podhledy vikýřů před kótami: kóta k podhledu, který vikýř už nemá, se odpojí.
  const done0 = followDims(b, followDormerCeilings(b, cutouts, id));
  // Základy až po stěnách a deskách (návrh základů, kap. 8); stěnami nehýbou.
  // Podhled zmizelé místnosti zůstane s vlastním obrysem (návrh podhledů, kap. 3).
  const done = followBeamBoxes(b, followCeilings(b, followFootings(b, done0, notes), notes), notes);
  // Stejné skříně mají stejné označení – až když jsou skříně i vložené spotřebiče hotové.
  // Výkresy kusů až po označení: čáry pohledů a názvy jdou za hotovým kusem.
  // Posuny popisek smazaných oken, dveří a stěn v řezech zmizí s nimi.
  // Štítky smazaných zařizovacích předmětů taky.
  // Složky Pohledů nakonec: pohledy už jsou všechny založené, nebo smazané.
  // Výkres podhledů až po podhledech: kóty, detaily a místa na listu.
  // Kóty k zaniklým otvorům až po všech přepočtech, které otvory ruší (vikýře, skupiny).
  const marked = followLostOpenings(b, followPanelMarks(b, followTypeMarks(b, done)));
  const pieces = followPieces(b, marked, notes);
  // Kóty na vrstvy stěn podle nové skladby; řady kót pak zůstanou v jedné čáře – až když všechno kótované stojí.
  const plans = followLayerDims(b, followCeilingSheets(b, pieces, id, notes), notes);
  const layered = followSectionLayerDims(b, followBoxDims(b, plans), notes);
  const drawn = followDimRows(b, layered);
  // Skryté čáry výkresů úplně nakonec: prvky i čáry řezů už stojí.
  return followHiddenLines(
    b,
    followViewFolders(b, pruneLabelOffsets(followLabels(cut, followFixtureTags(b, drawn))), id, ctx.unfiled),
    notes,
  );
}
