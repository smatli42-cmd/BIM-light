// Sada ▾ v horní liště podle okna, na které se dívám (rozhodnutí uživatele 2027-01-01, koncepce rozhraní 4): ukazuje
// a mění sadu aktivního okna (session/window-set.ts). Dole zůstává cesta zpět do pracovního okna v jiné sadě.
import { switcherStyles, workingViewOf, type Id, viewDiff } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { hiddenIn, saveHiddenToSet, setHidden, unhideInSet, unhideInView } from '../../session/hidden.ts';
import { hiddenCategoryRows } from '../../session/hide-category.ts';
import { oneStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';
import { openWorkingSet, switchSet } from '../../session/sets.ts';
import { windowSet, type WindowSet } from '../../session/window-set.ts';
import { openDisplaySettings } from '../display-settings/state.ts';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';

/** Nová sada = kopie sady okna (okno bez sady: pracovního okna, výkaz v okně zůstane); okno ji hned začne používat. Jeden krok Zpět. */
function newSet(s: Session, ws: WindowSet | null) {
  const from = ws?.view.styleId ?? workingStyle(s);
  const name = window.prompt(`Název nové sady (kopie sady ${styleName(s, from)}):`, 'Nová sada')?.trim();
  if (!name) return;
  oneStep(s, 'Nová sada', () => {
    const r = s.run('style.create', { name, fromStyleId: from });
    const id = r.ok ? r.created[0] : undefined;
    if (id) (ws?.pick ?? ((x: Id) => switchSet(s, x)))(id);
  });
}

const styleName = (s: Session, id: Id): string => s.model.display.styles[id]?.name ?? '';
const workingStyle = (s: Session): Id => workingViewOf(s.model, s.storeyId)?.styleId ?? s.view.styleId;

/** Sady k výběru; skrytá (jen pro výkresy) se ukáže, když ji okno má. */
function SetItems(p: { s: Session; set: Id | null; testid: string; pick: (id: Id) => void }) {
  const d = p.s.model.display;
  const own = p.set ? d.styles[p.set] : undefined;
  return (
    <>
      {switcherStyles(d)
        .concat(own?.hidden ? [own] : [])
        .map((st) => (
          <MenuItem
            key={st.id}
            testid={`${p.testid}-${st.name}`}
            label={st.name}
            checked={st.id === p.set}
            onClick={() => p.pick(st.id)}
          />
        ))}
    </>
  );
}

/** „Pracovní okno v sadě…“: v okně otevře pracovní okno podlaží; pohled, který v něm byl, zůstane, jak je. */
function WorkingItems({ s, close }: { s: Session; close: () => void }) {
  const [open, setOpen] = useState(false);
  const storey = s.model.storeys[s.storeyId]?.name ?? '';
  return (
    <>
      <MenuSep />
      <MenuItem
        testid="set-working"
        label="Pracovní okno v sadě…"
        title={`Otevře pracovní okno ${storey} v sadě, kterou vybereš; tento pohled se nezmění`}
        sub
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div class="set-working-list" data-testid="set-working-list">
          <SetItems
            s={s}
            set={workingStyle(s)}
            testid="working-style"
            pick={(id) => (close(), openWorkingSet(s, id))}
          />
        </div>
      )}
    </>
  );
}

/** Skryté kategorie okna: klik je odkryje tam, kde jsou skryté (v pohledu, nebo v sadě). */
function CategoryItems({ s, close }: { s: Session; close: () => void }) {
  const [open, setOpen] = useState(false);
  const rows = hiddenCategoryRows(s);
  if (!rows.length) return null;
  return (
    <>
      <MenuItem
        testid="set-categories"
        label={`Skryté kategorie (${rows.length})…`}
        title="Celé kategorie, které se v tomto okně nekreslí"
        sub
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div class="set-working-list">
          {rows.map((r) => (
            <MenuItem
              key={r.layerId}
              testid={`set-category-unhide-${r.name}`}
              label={`Odkrýt ${r.name}`}
              title={r.hint}
              onClick={() => (close(), r.unhide())}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** Návrat k sadě a prvky, které neskrývá sada, ale pohled sám. */
function ViewItems({ s, ws, close }: { s: Session; ws: WindowSet; close: () => void }) {
  const changed = viewDiff(s.model.display, ws.view).length;
  const hidden = hiddenIn(s, ws.view.id).length;
  const set = setHidden(s);
  return (
    <>
      {changed > 0 && (
        <MenuItem
          testid="style-reset"
          label={`Vrátit k sadě (úprav: ${changed})`}
          title="Zruší úpravy zobrazení tohoto okna; bude přesně podle sady"
          onClick={() => (close(), s.run('view.resetToStyle', { viewId: ws.view.id }))}
        />
      )}
      {hidden > 0 && (
        <MenuItem
          testid="set-unhide"
          label={`Odkrýt ručně skryté (${hidden})`}
          title="Prvky neskrývá sada: skryl je příkaz Skrýt v pohledu. Zůstanou skryté i v jiné sadě."
          onClick={() => (close(), unhideInView(s, ws.view.id))}
        />
      )}
      {hidden > 0 && (
        <MenuItem
          testid="set-save-hidden"
          label={`Uložit skryté do sady (${hidden})`}
          title="Bude je skrývat sada ve všech svých pohledech, i v nových; v jiné sadě budou vidět"
          onClick={() => (close(), saveHiddenToSet(s, ws.view.id))}
        />
      )}
      {set && set.ids.length > 0 && (
        <MenuItem
          testid="set-unhide-set"
          label={`Skrývá sada (${set.ids.length}) – odkrýt`}
          title="Odkryje je ve všech pohledech s touto sadou. Jednotlivě: info box › Zobrazení v okně."
          onClick={() => (close(), unhideInSet(s, set.styleId))}
        />
      )}
    </>
  );
}

function Face({ s, ws }: { s: Session; ws: WindowSet | null }) {
  if (!ws)
    return (
      <>
        <span class="muted">Sada</span> <b data-testid="set-name">–</b> ▾
      </>
    );
  const name = styleName(s, ws.view.styleId);
  const changed = viewDiff(s.model.display, ws.view).length > 0;
  return (
    <>
      <span class="muted">Sada</span> <b data-testid="set-name">{name}</b>
      {changed && (
        <span data-testid="set-changed" title="Okno je proti sadě upravené">
          {' '}
          *
        </span>
      )}{' '}
      ▾
      <span data-testid="style-state" hidden>
        {ws.what} · sada: {name}
        {changed ? ' (upraveno)' : ''}
      </span>
    </>
  );
}

export function SetMenu({ s }: { s: Session }) {
  const ws = windowSet(s);
  const title = ws
    ? `Sada okna, ve kterém pracuješ: ${ws.what}`
    : 'Toto okno sadu zobrazení nemá (výkaz, výkres, editor)';
  return (
    <Dropdown class="btn tb-set" testid="set-open" title={title} button={<Face s={s} ws={ws} />}>
      {(close) => (
        <>
          {ws && (
            <>
              <SetItems s={s} set={ws.view.styleId} testid="style" pick={(id) => (close(), ws.pick(id))} />
              <MenuSep />
              <ViewItems s={s} ws={ws} close={close} />
              <CategoryItems s={s} close={close} />
            </>
          )}
          <MenuItem
            testid="style-settings"
            icon="settings"
            label="Nastavení sady…"
            title="Podrobnost, čáry, kóty, vrstvy, přepisy"
            onClick={() => (close(), openDisplaySettings(s))}
          />
          <MenuItem testid="set-new" label="Nová sada…" onClick={() => (close(), newSet(s, ws))} />
          {ws?.kind !== 'working' && <WorkingItems s={s} close={close} />}
        </>
      )}
    </Dropdown>
  );
}
