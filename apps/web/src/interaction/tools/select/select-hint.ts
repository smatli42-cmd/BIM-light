// Nápověda nástroje Výběr ve stavovém řádku podle výběru; u vybrané místnosti s dlažbou i jak posunout
// počátek spárořezu (krok B připomínek 2026-12-07 – uživatel tažení křížku nenašel).
import { isWallFixture, unrolledFooting } from '@bim-light/core';
import { unrolledOpen } from '../../../session/footing-along.ts';
import { liveIssues } from '../../../session/check-issues.ts';
import { openEdgeOf } from '../../../session/ceiling-edge.ts';
import { ownLevelPage } from '../../../session/ceiling-level.ts';
import { terrainSelected } from '../../../session/terrain-ui.ts';
import type { Session } from '../../../session/session.ts';
import { is3DFocused, isFoundationOnly } from '../../../view3d/state.ts';
import { marksHint } from './box-pick.ts';
import { floorOrigin } from './tile-origin-mode.ts';

const ofPads = (n: number) => (n === 2 ? 'obě patky' : `všech ${n} patek`);

/** Vybraný základ v jeho půdorysu (maketa N3, N4). */
function footingHint(s: Session, id: string): string {
  const typeId = s.model.footings[id]?.typeId ?? '';
  const module = unrolledOpen(s, id) && unrolledFooting(s.model, id)?.module;
  if (module) return `Táhni svislou hranu odskoku. Modul výšky ${module} mm.`;
  if (s.model.footingTypes[typeId]?.shape !== 'pad')
    return 'Táhni hranu pro šířku, konec pro přesah. Alt = jen tento pas.';
  const n = Object.values(s.model.footings).filter((f) => f.typeId === typeId).length;
  return `Táhni roh pro rozměr.${n > 1 ? ` Změna rozměru typu platí pro ${ofPads(n)}.` : ''}`;
}

/** Vybraný podhled a jeho otevřená úroveň (maketa podhledů). */
function ceilingHint(s: Session): string | null {
  const c = s.model.ceilings[s.selection.sole('ceilingIds') ?? ''];
  if (!c) return null;
  const edge = openEdgeOf(s, c);
  if (edge?.kind === 'wall')
    return 'Vyberte v panelu ukončení u stěny. Del ho zruší, Esc ukáže celý podhled.';
  if (edge)
    return 'Vyberte v panelu tvar hrany; druhý klik na ni vezme jen úsek. Del vrátí rovné čelo, Esc ukáže celý podhled.';
  if (ownLevelPage(s))
    return 'Táhněte úroveň nebo její roh, odstupy od stěn zadáte v panelu. Del smaže úroveň, Esc ukáže celý podhled.';
  return 'Klikněte do plochy podhledu nebo na jeho hranu, panel ukáže její nastavení. Del podhled smaže.';
}

/** Zařizovací předmět uchycený na stěnu: míra na osu jde přepsat v kótě i v panelu (navrh-zarizovaci-predmety Z1). */
function fixtureSelectHint(s: Session): string | null {
  const it = s.model.items[s.selection.sole('itemIds') ?? ''];
  if (!it || !isWallFixture(s.model, it)) return null;
  return it.mount?.kind === 'face'
    ? 'Klik na číslo kóty nebo do pole Osa od… posune předmět po stěně. Předmět jde se stěnou, Del ho smaže.'
    : 'Předmět stojí volně. Ke stěně ho přisune tlačítko Uchytit ke stěně v panelu. Del ho smaže.';
}

/** Nový projekt bez jediného prvku: není na co klikat, řádek řekne, čím začít (nález 2026-12-30). */
const emptyPlan = ({ model, view }: Session): boolean =>
  view.kind === undefined &&
  [model.elements, model.items, model.cabinets, model.footings].every((x) => !Object.keys(x).length);

export function selectHint(s: Session): string {
  if (terrainSelected(s)) return 'Terén se vybírá klikem na vrstevnici nebo na čáru terénu. Del ho smaže.';
  const marks = marksHint(s);
  if (marks) return marks;
  const ceiling = ceilingHint(s);
  if (ceiling) return ceiling;
  if (s.selection.singleOpening)
    return 'Táhni otvor po stěně nebo na jinou stěnu; klik na číslo kóty ho posune. Del smaže.';
  const fixture = fixtureSelectHint(s);
  if (fixture) return fixture;
  if (s.selection.single)
    return 'Táhni uzel nebo líc; klik na číslo kóty změní hodnotu; kolečko = trvalá kóta. Mezerník přehodí stranu.';
  if (s.selection.singleSlab)
    return 'Táhni bod obrysu. Řetízek u hrany = vazba na stěnu (klik odpojí / obnoví), klik těsně u hrany = čára stěny a odsazení v info boxu.';
  if (floorOrigin(s))
    return (
      'Místnost s dlažbou: táhni křížek počátku spárořezu (přichytí se na roh, střed stěny, osu otvoru), ' +
      'nebo info box › Spárořez › Posunout počátek a klikni na bod.'
    );
  if (is3DFocused(s) && isFoundationOnly(s)) return 'Klik vybere základ nebo desku.';
  if (liveIssues(s)?.length) return 'Klik na varování vybere dotčené prvky.';
  if (s.view.kind === 'foundation' && s.selection.singleFooting)
    return footingHint(s, s.selection.singleFooting);
  if (s.view.kind === 'foundation')
    return 'Klik vybere základ, Shift přidá. Základ jde za stěnou; šířku, osu a výšky změníš v info boxu.';
  if (emptyPlan(s))
    return 'Výkres je prázdný. Začni vlevo nástrojem Stěna, postup je v Nápovědě › První kroky.';
  return 'Klikni na stěnu, Shift přidá. Tažení zleva = celé, zprava = i protnuté. Ctrl+A vše, Del smaže.';
}
