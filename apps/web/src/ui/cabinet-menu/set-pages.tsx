// Stránky záložky Nastavit celého kusu: Označení a poloha, Zámky a smazané díly, Uložit do knihovny. Materiály má
// set-materials.tsx, Kóty a výkres a Výpisy set-drawing.tsx.
import { atypKindOf, barKeyOf, profilePickId, type Cabinet } from '@bim-light/core';
import type { ComponentType } from 'preact';
import { pickBoard } from '../../session/cabinet-board.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';
import { SaveTypeForm } from '../cabinet-editor/SaveTypeForm.tsx';
import { fittingsText, Mark, Place } from '../cabinet-panel/groups-adv.tsx';
import { groupSummary, plural } from '../cabinet-panel/summary.ts';
import { menuKind, type SetId } from './catalog.ts';
import type { MenuCtx } from './ctx.ts';
import { pieceMatText } from './material.tsx';
import { Act, Grid, Note, Section, Tile } from './parts.tsx';
import { DrawingPage, ListsPage } from './set-drawing.tsx';
import { MaterialsPage } from './set-materials.tsx';

type Page = ComponentType<{ x: MenuCtx }>;

const PlacePage: Page = ({ x }) => (
  <div class="cm-dnes">
    <div class="cp-row2">
      <Mark ctx={x} />
    </div>
    <Place ctx={x} />
  </div>
);

/** Ručně zamčené nohy a luby stolu. */
const lockedBars = (c: Cabinet) => c.profileParts?.filter((p) => p.locked && barKeyOf(p.gen)) ?? [];

const LockedBars = ({ s, c }: Pick<MenuCtx, 's' | 'c'>) => (
  <>
    {lockedBars(c).map((p) => (
      <div key={p.id} class="cp-fit cm-zamek">
        <button type="button" class="cp-b cm-drob" onClick={() => pickBoard(s, c.id, profilePickId(p))}>
          {p.name}
        </button>
        <Act
          testid={`cm-unlock-${p.id}`}
          run={() => s.run('cabinet.setProfilePart', { cabinetId: c.id, partId: p.id, locked: false })}
        >
          Odemknout
        </Act>
      </div>
    ))}
  </>
);

const LocksPage: Page = ({ x: { s, c } }) => {
  const locked = c.boards.filter((b) => b.gen && b.locked);
  const gone = c.removed?.length ?? 0;
  const unlock = (boardId: string) => s.run('cabinet.setBoard', { cabinetId: c.id, boardId, locked: false });
  return (
    <>
      <Section title="Zamčené">
        {locked.length ? (
          locked.map((b) => (
            <div key={b.id} class="cp-fit cm-zamek">
              <button type="button" class="cp-b cm-drob" onClick={() => pickBoard(s, c.id, b.id)}>
                {b.name}
              </button>
              <Act testid={`cm-unlock-${b.id}`} run={() => unlock(b.id)}>
                Odemknout
              </Act>
            </div>
          ))
        ) : lockedBars(c).length ? null : (
          <Note>Žádný dílec není zamčený.</Note>
        )}
        <LockedBars s={s} c={c} />
      </Section>
      <Section title="Smazané">
        <Note>
          {gone ? `Smazáno: ${plural(gone, 'dílec', 'dílce', 'dílců')}.` : 'Žádný dílec není smazaný.'}
        </Note>
      </Section>
      {gone > 0 && (
        <Grid>
          <Tile
            testid="cm-restore"
            name="Obnovit smazané"
            pic="obnovit"
            run={() => s.run('cabinet.restoreBoards', { cabinetId: c.id })}
          />
        </Grid>
      )}
    </>
  );
};

const SavePage: Page = ({ x: { s, c } }) => (
  <>
    {!c.shared && (
      <Section title="Moje atypy">
        <SaveAtypButton
          s={s}
          id={c.id}
          kind={atypKindOf(c)}
          link={c.library}
          suggest={[c.mark, c.name].filter(Boolean).join(' ') || 'Atyp'}
          testid="cm-save-atyp"
        />
      </Section>
    )}
    <Section title="Typ skříně v projektu">
      <SaveTypeForm key={c.id} s={s} c={c} onClose={() => openMenuPage(s, c, null)} />
    </Section>
  </>
);

export const SET_PAGES: Readonly<Record<SetId, Page>> = {
  materialy: MaterialsPage,
  poloha: PlacePage,
  vykres: DrawingPage,
  vypisy: ListsPage,
  zamky: LocksPage,
  ulozit: SavePage,
};

/** Souhrn pod názvem řádku. */
export function setSummary({ s, c }: MenuCtx, id: SetId): string {
  switch (id) {
    case 'materialy':
      return menuKind(c) === 'skrin' ? groupSummary(s.model, c, 'mat') : pieceMatText(s.model, c);
    case 'poloha':
      return [c.mark, c.name].filter(Boolean).join(', ');
    case 'vykres':
      return 'kóty, výkres na list, legenda, 3D';
    case 'vypisy':
      return `${plural(c.boards.length, 'dílec', 'dílce', 'dílců')}, ${fittingsText(c)}`;
    case 'zamky': {
      const locked = c.boards.filter((b) => b.gen && b.locked).length + lockedBars(c).length;
      return `zamčené ${locked}, smazané ${c.removed?.length ?? 0}`;
    }
    case 'ulozit':
      return 'Moje atypy';
  }
}
