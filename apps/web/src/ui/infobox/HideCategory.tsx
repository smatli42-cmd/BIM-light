// Skrýt kategorii ▾ u výběru a seznam skrytých kategorií (navrh-hladiny-kategorie 4.7, H3): levý klik otevře volby
// pro tento pohled a pro celou sadu. Používá to info box, panel trámu a nabídka Sada ▾.
import { useEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import {
  hiddenCategoryRows,
  hideChoices,
  hideSetName,
  type HideChoice,
} from '../../session/hide-category.ts';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuHead, MenuItem, MenuSep } from '../kit/Menu.tsx';

const HINT: Readonly<Record<HideChoice['key'], string>> = {
  only: 'Skryje jen vybrané prvky',
  type: 'Skryje všechny prvky stejného typu v projektu; přidané později vidět budou',
  leaf: 'Skryje celou kategorii, i prvky přidané později',
  parent: 'Skryje nadřazenou kategorii se všemi podkategoriemi, i prvky přidané později',
};

function Choices(p: { list: readonly HideChoice[]; where: 'view' | 'set'; close: () => void }) {
  return (
    <>
      {p.list.map((c) => (
        <MenuItem
          key={c.key}
          testid={`hide-${p.where}-${c.key}`}
          label={c.label}
          title={HINT[c.key]}
          onClick={() => (p.close(), p.where === 'view' ? c.inView() : c.inSet())}
        />
      ))}
    </>
  );
}

/** Obsah nabídky; po otevření posune panel, aby byl vidět i poslední řádek. */
function HideMenu({ s, list, close }: { s: Session; list: readonly HideChoice[]; close: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView?.({ block: 'nearest' }), []);
  return (
    <div class="hide-category-menu">
      <MenuHead>V tomto pohledu</MenuHead>
      <Choices list={list} where="view" close={close} />
      <MenuSep />
      <MenuHead>V celé sadě {hideSetName(s)}</MenuHead>
      <Choices list={list} where="set" close={close} />
      <div ref={end} />
    </div>
  );
}

export function HideCategoryButton({ s, class: cls }: { s: Session; class?: string }) {
  const list = hideChoices(s);
  if (!list.length) return null;
  return (
    <Dropdown
      class={cls ?? ''}
      testid="hide-category"
      title="Skrýt jen vybrané, všechny stejného typu, nebo celou kategorii – v tomto pohledu, nebo v celé sadě"
      button="Skrýt kategorii ▾"
      fit
    >
      {(close) => <HideMenu s={s} list={list} close={close} />}
    </Dropdown>
  );
}

/** Skryté kategorie okna: kdo ji skrývá a Odkrýt tam, kde je skrytá. */
export function HiddenCategoryList({ s }: { s: Session }) {
  const rows = hiddenCategoryRows(s);
  if (!rows.length) return null;
  return (
    <details class="set-hidden" data-testid="hidden-categories">
      <summary title="Celé kategorie, které se v tomto okně nekreslí">
        Skryté kategorie ({rows.length}): {rows.map((r) => r.name).join(', ')}
      </summary>
      <ul>
        {rows.map((r) => (
          <li key={r.layerId}>
            <span>
              {r.name} <span class="muted">– {r.where}</span>
            </span>
            <button data-testid={`category-unhide-${r.name}`} title={r.hint} onClick={() => r.unhide()}>
              Odkrýt
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
