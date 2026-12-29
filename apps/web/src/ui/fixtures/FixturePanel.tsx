// Panel „Zařizovací předmět“ podle schválené makety (docs/navrh-zarizovaci-predmety, scény Nabídka a Vkládání WC):
// skupiny druhů, pak druh, míry a míra na osu, kterou nástroj právě píše.
import { fullParams, sourceOf, templateFor, type FixtureLimits } from '@bim-light/core';
import { fixtureLimits, setFixtureLimits } from '../../session/fixture-limits.ts';
import {
  chooseFixture,
  FRONT_KIND,
  fixtureGroups,
  fixtureUi,
  goesInTop,
  openFixtures,
  setFixtureParams,
  shownParams,
  tileOf,
  type FixtureTile,
} from '../../session/fixtures.ts';
import { newItemType, ownParams } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { ItemFields } from '../cabinet-menu/new/ItemField.tsx';
import { Glyph, Grid, Note, Section, Tile } from '../cabinet-menu/parts.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { NewStatusField } from '../infobox/NewStatus.tsx';
import { NewSeating } from '../item/NewItemInfo.tsx';
import { AxisBox } from './AxisBox.tsx';
import { FIXTURE_LABEL, rimFields } from './FixtureParts.tsx';
import { FrontPlace } from './FrontFields.tsx';
import { KindTiles } from './KindTiles.tsx';
import { FrontPic, SymbolPic } from './SymbolPic.tsx';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-fields.css';
import '../../styles/cabinet-menu.css';
import '../../styles/cabinet-menu-parts.css';
import '../../styles/cabinet-menu-new.css';
import '../../styles/fixtures.css';

function Menu({ s }: { s: Session }) {
  const groups = fixtureGroups(s.model);
  const tile = (t: FixtureTile) => {
    const first = t.kinds[0]?.template ?? '';
    return (
      <Tile
        key={t.id}
        testid={`fixture-${t.id}`}
        name={t.name}
        note={t.note}
        pic={first === FRONT_KIND ? <FrontPic /> : <SymbolPic m={s.model} template={first} />}
        run={() => chooseFixture(s, first)}
      />
    );
  };
  return (
    <div class="cm-in" data-testid="cm-page">
      {groups.map(([name, tiles]) => (
        <Section key={name} title={name}>
          <Grid>{tiles.map(tile)}</Grid>
        </Section>
      ))}
      {groups.some(([name]) => name === 'Vlastní') && (
        <Note>Vlastní tvary z AI jsou ve skupině Vlastní.</Note>
      )}
    </div>
  );
}

const LIMIT_OF: Readonly<Record<string, keyof FixtureLimits>> = {
  ...{ wc: 'wc', wcWall: 'wc', bidetWall: 'wc', bidet: 'wc', washbasin: 'basin', washbasinDouble: 'basin' },
  ...{ bathtub: 'bath', bathtubFree: 'bath', bathtubCorner: 'bath' },
};

function Front({ s, template }: { s: Session; template: string }) {
  const key = LIMIT_OF[template];
  if (!key) return null;
  return (
    <Num
      label="Volno vpředu"
      testid="fixture-front"
      of={template}
      value={fixtureLimits()[key]}
      on={(v) => {
        setFixtureLimits({ [key]: Math.max(0, v) });
        s.changed();
      }}
    />
  );
}

function Placing({ s, template }: { s: Session; template: string }) {
  if (template === FRONT_KIND) return <FrontPlace s={s} />;
  return <PlacingItem s={s} template={template} />;
}

function PlacingItem({ s, template }: { s: Session; template: string }) {
  const source = sourceOf(s.model, template);
  if (!source) return null;
  const { item } = fixtureUi(s);
  const [t, tile] = [templateFor(s.model, source), tileOf(s.model, template)];
  const values = fullParams(t, { ...newItemType(s.model, item)?.params, ...ownParams(item) });
  const top = goesInTop(s.model, template);
  const short = tile?.id === 'zachod' ? 'WC' : (tile?.name ?? t.name).toLowerCase();
  return (
    <div class="cm-in" data-testid="cm-page">
      <div class="fx-box" data-testid="fixture-tool">
        <b>{t.name}</b>
        <span>
          {top
            ? 'Najeďte na pracovní desku nebo stůl a klikněte.'
            : 'Najeďte ke stěně, napište míru na osu, Enter.'}
        </span>
      </div>
      {tile && <KindTiles m={s.model} kinds={tile.kinds} value={template} on={(k) => chooseFixture(s, k)} />}
      <ItemFields
        {...rimFields(template, {
          ...{ params: shownParams(template, t.params, values), values },
          on: (v) => setFixtureParams(s, v),
        })}
        of={template}
        id="fixture-param"
        named
        label={FIXTURE_LABEL}
        after={!top && <AxisBox s={s} />}
      >
        <Front s={s} template={template} />
      </ItemFields>
      {top && <NewSeating s={s} d={item} />}
      <div class="cm-dnes">
        <NewStatusField s={s} />
      </div>
      <Note>{`Po vložení se vrátí nabídka druhů. Se Shiftem zůstane ${short} v ruce.`}</Note>
    </div>
  );
}

export function FixturePanel({ s }: { s: Session }) {
  const { template } = fixtureUi(s);
  return (
    <aside class="infobox panel cab-editor-props cab-r7-panel" data-testid="infobox">
      <div class="cm cp cm-novy fx" data-testid="fixture-panel">
        {template ? (
          <button type="button" class="cp-b cm-zpet" data-testid="cm-back" onClick={() => openFixtures(s)}>
            <Glyph d="back" />
            Zařizovací předměty
          </button>
        ) : (
          <header class="cm-hd">
            <div>
              <h2 data-testid="cm-title">Zařizovací předmět</h2>
              <p>vyberte druh a najeďte ke stěně</p>
            </div>
          </header>
        )}
        {template ? <Placing key={template} s={s} template={template} /> : <Menu s={s} />}
      </div>
    </aside>
  );
}
