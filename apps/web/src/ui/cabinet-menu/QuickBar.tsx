// Rychlá lišta pod názvem kusu (pokyn uživatele 2026-12-27): co dřív měla paleta editoru na jeden klik a nový panel
// schoval hlouběji – dekor vybraného dílce, zámek úpravy, madlo s další roztečí, obnovení kót a Změnit slovy
// i s vybranou věcí. Ukáže jen to, co má u dnešního výběru smysl.
import type { Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import { pickKindOf } from '../../session/cabinet-menu.ts';
import type { Session } from '../../session/session.ts';
import { isBoardId, toggleLock } from '../cabinet-editor/editor-actions.ts';
import { PaletteBar } from '../cabinet-editor/PaletteBar.tsx';
import { AskWords } from '../cabinet-panel/AskWords.tsx';
import { Glyph, type ICONS } from './parts.tsx';
import { barLength, cabinetLook, dropHandles, setHandle } from './look.ts';
import { pickName } from './selection.ts';
import { lessKey, type Ctx } from './targets.ts';

const Quick = (p: {
  testid: string;
  label: string;
  title: string;
  on?: boolean;
  /** Jen ikona, název v bublině – lišta se musí vejít na jeden řádek. */
  icon?: keyof typeof ICONS;
  run: (e: MouseEvent) => void;
}) => (
  <button
    type="button"
    class="cp-b cm-rychle"
    data-testid={p.testid}
    title={p.icon ? `${p.label} – ${p.title}` : p.title}
    aria-label={p.icon && p.label}
    aria-pressed={p.on}
    onClick={p.run}
  >
    {p.icon ? <Glyph d={p.icon} /> : p.label}
  </button>
);

/** Dílce, které staví skříň; jen u nich má zámek smysl. */
const lockable = (c: Cabinet) =>
  pickedBoardsOf(c.id).flatMap((id) => c.boards.filter((b) => b.id === id && b.gen));

/** Madlo čelům v rozsahu; ukáže dnešní rozteč. */
function Bar({ x }: { x: Ctx }) {
  const kind = pickKindOf(x.c);
  if (!x.c.corpus || (kind && kind !== 'celo' && kind !== 'prihradka')) return null;
  const l = cabinetLook(x);
  // Vybraná otevřená přihrádka čelo nemá: madlo by potichu změnilo všechna ostatní.
  if (!l.fields.length || (kind && !l.scopes.some(([v]) => v === 'picked'))) return null;
  const now = barLength(l);
  return (
    <Quick
      testid="cm-quick-bar"
      label={now ? `Madlo ${now}` : 'Madlo'}
      title="Madlo na čela, další klik = další rozteč, Ctrl nebo Shift + klik úchytku ubere"
      run={(e) => void (lessKey(e) ? dropHandles(l) : setHandle(l, 'bar'))}
    />
  );
}

function Lock({ x: { s, c } }: { x: Ctx }) {
  const own = lockable(c);
  if (!own.length) return null;
  const locked = own.every((b) => b.locked);
  return (
    <Quick
      testid="cm-quick-lock"
      label={locked ? 'Odemknout' : 'Zamknout'}
      icon={locked ? 'locked' : 'unlocked'}
      title="zamčený dílec změna skříně nepřepíše"
      on={locked}
      run={() => toggleLock(s, c)}
    />
  );
}

/** Označení vybrané věci pro AI: název a id dílců nebo cesta přihrádky. */
function pickedText({ s, c }: Ctx): string {
  const kind = pickKindOf(c);
  if (!kind) return '';
  const ids = pickedBoardsOf(c.id);
  const at = ids.length ? `id ${ids.join(', ')}` : `cesta ${JSON.stringify(pickedSpacesOf(c.id))}`;
  return `${pickName(s.model, c, kind)} (${at})`;
}

/** Dekor vybraného dílce v patce panelu: ukáže se a zmizí, aniž posune dlaždice pod kurzorem. */
export const QuickPalette = ({ x: { s, c } }: { x: Ctx }) =>
  pickedBoardsOf(c.id).some(isBoardId) ? (
    <div class="cm-patka" data-testid="cm-quick-palette">
      <PaletteBar s={s} c={c} />
    </div>
  ) : null;

/** Lišta má stálou výšku i prázdná, aby se dlaždice pod ní při klikání nehnuly. */
export function QuickBar({ x }: { x: { s: Session; c: Cabinet } }) {
  const { s, c } = x;
  const [words, setWords] = useState(false);
  const picked = pickedText(x);
  const hidden = c.hiddenDims?.length;
  return (
    <div class="cm-lista" data-testid="cm-quick">
      <Bar x={x} />
      <Lock x={x} />
      {!!hidden && (
        <Quick
          testid="cm-quick-dims"
          label="Obnovit kóty"
          title="Vrátí smazané automatické kóty pohledů"
          run={() => s.run('cabinet.resetAutoDims', { cabinetId: c.id })}
        />
      )}
      {picked && (
        <Quick
          testid="cm-quick-words"
          label="Změnit slovy…"
          title="Napište, co se má s vybranou věcí stát; změnu udělá AI"
          on={words}
          run={() => setWords(!words)}
        />
      )}
      {picked && words && <AskWords s={s} c={c} picked={picked} />}
    </div>
  );
}
