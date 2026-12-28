// Vlastní šablony předmětů projektu v kartě Nábytek (editor šablon PS6): klik vloží kus do
// výkresu jako ostatní dlaždice, ⋯ › Upravit šablonu otevře editor, + Nová šablona založí prázdnou.
import {
  evaluateDraft,
  partMountOf,
  PART_MOUNT_NAMES,
  templateShapes,
  type CustomTemplate,
} from '@bim-light/core';
import {
  OWN_TEMPLATES_CAT,
  setFurnitureUi,
  type FurnitureUi,
} from '../../../session/furniture-library-state.ts';
import { closeLibrary } from '../../../session/library-state.ts';
import type { Session } from '../../../session/session.ts';
import { newTemplate, openTemplateEditor } from '../../../session/template-editor.ts';
import { Dropdown } from '../../kit/Dropdown.tsx';
import { tileCounter } from '../../template-editor/counter.ts';
import { CounterShape, withCounter } from '../../template-editor/CounterShape.tsx';
import { StageBase, StageShapes } from '../../template-editor/StageShapes.tsx';
import { stageMap, viewBounds } from '../../template-editor/stage-place.ts';
import { placeTemplate, TemplateMenu } from '../../template-editor/TemplateMenu.tsx';
import { count } from '../../template-editor/texts.ts';
import { SideSection, Tile, TileGrid } from '../kit.tsx';

const [W, H] = [160, 120];
const all = (s: Session) =>
  Object.values(s.model.itemTemplates).sort((a, b) => a.name.localeCompare(b.name, 'cs'));

function create(s: Session) {
  closeLibrary(s);
  newTemplate(s);
}

/** Oddíl v levém sloupci. */
export function OwnTemplates({ s, ui }: { s: Session; ui: FurnitureUi }) {
  return (
    <SideSection
      icon="item"
      name="Vlastní šablony"
      note="v tomto projektu"
      count={all(s).length}
      selected={ui.cat === OWN_TEMPLATES_CAT}
      testid="lib-furn-own"
      onClick={() => setFurnitureUi(s, { cat: OWN_TEMPLATES_CAT, query: '', item: null })}
    >
      <button type="button" class="lib-new-cat" data-testid="lib-furn-own-new" onClick={() => create(s)}>
        + Nová šablona
      </button>
    </SideSection>
  );
}

/** Pohled zepředu ve výchozích mírách; předmět s osazením i s kusem desky v řezu. */
export function TemplateFront({ s, t }: { s: Session; t: CustomTemplate }) {
  const e = evaluateDraft(t, {}, s.model.profiles);
  const counter = tileCounter(s, t);
  // S deskou ukáže otvor sama deska, čárkovaný díl výřez by ho zdvojil.
  const shapes = templateShapes(e.solids, 'front').filter((x) => !counter || !x.cut);
  const bounds = withCounter(viewBounds(t, e, 'front', shapes), counter, 'front');
  const map = stageMap(bounds, 'front', W, H, false, { z: 1, dx: 0, dy: 0 });
  return (
    <svg class="lib-canvas" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <StageBase map={map} bounds={bounds} w={W} floor={!counter} empty={!t.parts.length} />
      <CounterShape counter={counter} view="front" map={map}>
        <StageShapes shapes={shapes} map={map} sel={null} bad={null} />
      </CounterShape>
    </svg>
  );
}

function OwnTile({ s, t }: { s: Session; t: CustomTemplate }) {
  const leave = (f: () => void) => () => {
    closeLibrary(s);
    f();
  };
  const edit = leave(() => openTemplateEditor(s, t.id));
  // Díl nábytku (podnož, podpěra, úchytka) se nevkládá – klik ho otevře k úpravě.
  const part = partMountOf(t);
  const click = t.parts.length && !part ? leave(() => placeTemplate(s, t)) : edit;
  return (
    <Tile
      name={t.name}
      size={count(t.params.length, 'míra', 'míry', 'měr')}
      source={<span class="lib-src">{part ? PART_MOUNT_NAMES[part] : 'šablona'}</span>}
      selected={false}
      testid={`lib-furn-own-${t.id}`}
      preview={<TemplateFront s={s} t={t} />}
      menu={
        <Dropdown
          button="⋯"
          class="lib-dots"
          testid={`lib-furn-own-menu-${t.id}`}
          title="Volby šablony"
          right
        >
          {(close) => <TemplateMenu s={s} t={t} close={close} prefix="lib-own" edit={edit} />}
        </Dropdown>
      }
      onPointerDown={(ev) => ev.button === 0 && click()}
      onContextMenu={(ev) => {
        ev.preventDefault();
        (ev.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('.lib-dots')?.click();
      }}
    />
  );
}

export function OwnTemplatesGrid({ s, ui }: { s: Session; ui: FurnitureUi }) {
  const q = ui.query.trim().toLocaleLowerCase('cs');
  const list = all(s).filter((t) => t.name.toLocaleLowerCase('cs').includes(q));
  return (
    <main class="lib-main">
      <header class="lib-main-head">
        <strong class="lib-main-title" data-testid="lib-furn-title">
          Vlastní šablony
        </strong>
        <span class="muted">{`v tomto projektu · ${count(list.length, 'šablona', 'šablony', 'šablon')}`}</span>
      </header>
      <div class="lib-scroll">
        {!list.length && (
          <p class="muted lib-empty" data-testid="lib-furn-empty">
            {q
              ? 'Žádná šablona tak pojmenovaná není.'
              : 'Projekt zatím nemá vlastní šablonu. Založ ji vlevo: + Nová šablona.'}
          </p>
        )}
        <TileGrid large={ui.size === 'large'} testid="lib-furn-own-grid">
          {list.map((t) => (
            <OwnTile key={t.id} s={s} t={t} />
          ))}
        </TileGrid>
      </div>
    </main>
  );
}
