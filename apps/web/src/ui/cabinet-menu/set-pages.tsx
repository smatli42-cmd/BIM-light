// Stránky záložky Nastavit celého kusu: Materiály, Označení a poloha, Kóty a výkres, Výpisy, Zámky a smazané díly,
// Uložit do knihovny. Dnešní pole a akce v nové kostře (podobu z makety jim dá etapa 5).
import {
  allApplianceFacts,
  atypKindOf,
  barKeyOf,
  profilePickId,
  slotOf,
  type Cabinet,
  type Model,
} from '@bim-light/core';
import type { ComponentType } from 'preact';
import { pickBoard } from '../../session/cabinet-board.ts';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';
import { openLegend, show3d } from '../cabinet-editor/head-actions.ts';
import { SaveTypeForm } from '../cabinet-editor/SaveTypeForm.tsx';
import { Materials } from '../cabinet-panel/groups.tsx';
import { fittingsText, Fittings, Mark, Place } from '../cabinet-panel/groups-adv.tsx';
import { groupSummary, plural } from '../cabinet-panel/summary.ts';
import { menuKind, type SetId } from './catalog.ts';
import type { MenuCtx } from './ctx.ts';
import { PieceMaterials, pieceMatText } from './material.tsx';
import { Act, Fn, Grid, Note, Section, Tile } from './parts.tsx';

type Page = ComponentType<{ x: MenuCtx }>;

const MaterialsPage: Page = ({ x }) =>
  menuKind(x.c) === 'skrin' ? (
    <div class="cm-dnes">
      <Materials ctx={x} />
    </div>
  ) : (
    <PieceMaterials x={x} />
  );

const PlacePage: Page = ({ x }) => (
  <div class="cm-dnes">
    <Mark ctx={x} />
    <Place ctx={x} />
  </div>
);

/** Zámek míry: vybraná kóta se zamkne hned, bez ní věta, kde zámek je. */
function lockDim({ s, c }: MenuCtx) {
  const dim = c.dims?.find((d) => d.id === pickedDimOf(c.id));
  if (!dim) return s.toast('Vyberte v kresbě vlastní kótu, nebo klikněte na zámek u jejího čísla.');
  s.run('cabinet.lockDim', { cabinetId: c.id, dimId: dim.id, segment: 0, locked: !dim.locked?.[0] });
}

const DrawingPage: Page = ({ x }) => {
  const { s, c } = x;
  return (
    <Grid>
      <Fn x={x} id="kota" />
      <Tile testid="cm-dim-lock" name="Zamknout míru" pic="kotaZam" run={() => lockDim(x)} />
      <Tile
        testid="cm-dims-reset"
        name="Obnovit kóty"
        pic="kotaObn"
        title="Vrátí smazané automatické kóty pohledů"
        run={() => s.run('cabinet.resetAutoDims', { cabinetId: c.id })}
      />
      <Tile testid="cm-legend" name="Legenda dílců" pic="vypis" run={() => openLegend(s)} />
      <Tile testid="cm-3d" name="Ukázat ve 3D" pic="ve3d" run={() => show3d(s, false)} />
      <Tile
        testid="cm-3d-open"
        name="Ve 3D otevřená"
        pic="ve3d"
        title="Skříně s otevřenými dvířky a povysunutými zásuvkami (jen zobrazení)"
        run={() => show3d(s, true)}
      />
    </Grid>
  );
};

const appliancesOf = (m: Model, c: Cabinet) =>
  allApplianceFacts(m).filter((f) => {
    const it = m.items[f.id];
    return it && slotOf(it)?.cabinetId === c.id;
  });

const ListsPage: Page = ({ x }) => {
  const list = appliancesOf(x.s.model, x.c);
  return (
    <>
      <Grid>
        <Tile testid="cm-parts" name="Dílce" note="tabulka pod kresbou" pic="vypis" run={x.onParts} />
      </Grid>
      <Section title="Kování">
        <div class="cm-dnes" data-testid="cm-list-fittings">
          <Fittings ctx={x} />
        </div>
      </Section>
      <Section title="Spotřebiče">
        <div data-testid="cm-list-appliances">
          {list.length ? (
            list.map((f) => (
              <div key={f.id} class="cp-fit">
                <span>{f.kind}</span>
                <b>{f.mark}</b>
              </div>
            ))
          ) : (
            <Note>Ve skříni není žádný spotřebič.</Note>
          )}
        </div>
      </Section>
    </>
  );
};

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
      return 'kóty, legenda dílců, 3D';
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
