// Nápověda nástroje Výběr ve stavovém řádku podle výběru; u vybrané místnosti s dlažbou i jak posunout
// počátek spárořezu (krok B připomínek 2026-12-07 – uživatel tažení křížku nenašel).
import type { Session } from '../../../session/session.ts';
import { floorOrigin } from './tile-origin-mode.ts';

export function selectHint(s: Session): string {
  if (s.selection.singleOpening)
    return 'Táhni otvor po stěně nebo na jinou stěnu; klik na číslo kóty ho posune. Del smaže.';
  if (s.selection.single)
    return 'Táhni uzel nebo líc; klik na číslo kóty změní hodnotu; kolečko = trvalá kóta. Mezerník přehodí stranu.';
  if (s.selection.singleSlab)
    return 'Táhni bod obrysu. Řetízek u hrany = vazba na stěnu (klik odpojí / obnoví), pravé tlačítko na hraně = nabídka.';
  if (floorOrigin(s))
    return (
      'Místnost s dlažbou: táhni křížek počátku spárořezu (přichytí se na roh, střed stěny, osu otvoru), ' +
      'nebo info box › Spárořez › Posunout počátek a klikni na bod.'
    );
  return 'Klikni na stěnu, Shift přidá. Tažení zleva = celé, zprava = i protnuté. Ctrl+A vše, Del smaže.';
}
