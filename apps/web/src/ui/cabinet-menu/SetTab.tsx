// Záložka Nastavit (maketa 1.1): celý kus = rozměry, Změnit slovy a řádky s obrázkem; vybraná věc = její vlastnosti.
import { useState } from 'preact/hooks';
import { menuOf, openMenuPage, pickKindOf } from '../../session/cabinet-menu.ts';
import { TableSizes } from '../cabinet-editor/TableProps.tsx';
import { AskWords } from '../cabinet-panel/AskWords.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { NO_CORPUS } from '../cabinet-panel/groups-shape.tsx';
import { Back } from './AddTab.tsx';
import { isSetting, SETTINGS, type SetId } from './catalog.ts';
import type { MenuCtx } from './ctx.ts';
import { Act, Note, Row, Section } from './parts.tsx';
import { SET_PAGES, setSummary } from './set-pages.tsx';
import { SetPick } from './set-pick.tsx';

export const SET_IDS = Object.keys(SETTINGS) as readonly SetId[];

function Sizes({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  if (c.kind === 'table')
    return (
      <div class="cp-row3">
        <TableSizes s={s} c={c} />
      </div>
    );
  const k = c.corpus;
  if (!k) return <Note>{NO_CORPUS}</Note>;
  const field = (key: 'width' | 'height' | 'depth', label: string) => (
    <Num
      label={label}
      testid={`cm-${key}`}
      of={c.id}
      value={k[key]}
      on={(v) => s.run('cabinet.setCorpus', { cabinetId: c.id, [key]: v })}
    />
  );
  return (
    <div class="cp-row3">
      {field('width', 'Šířka')}
      {field('height', 'Výška')}
      {field('depth', 'Hloubka')}
    </div>
  );
}

/** Tlačítko otevře pole pro větu, kterou změní AI. */
function Words({ x }: { x: MenuCtx }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div class="cm-tlac">
        <Act testid="cm-words" on={open} run={() => setOpen(!open)}>
          Změnit slovy…
        </Act>
      </div>
      {open && <AskWords s={x.s} c={x.c} />}
    </>
  );
}

export function SetTab({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const page = menuOf(c).page;
  if (isSetting(page)) {
    const Body = SET_PAGES[page];
    return (
      <>
        {x.wide ? <h3 class="cm-nazev">{SETTINGS[page][0]}</h3> : <Back x={x} name={SETTINGS[page][0]} />}
        <Body x={x} />
      </>
    );
  }
  if (pickKindOf(c)) return <SetPick x={x} />;
  return (
    <>
      <Section title="Rozměry">
        <Sizes x={x} />
      </Section>
      <Words x={x} />
      <div>
        {SET_IDS.map((id) => (
          <Row
            key={id}
            testid={`cm-set-${id}`}
            name={SETTINGS[id][0]}
            pic={SETTINGS[id][1]}
            note={setSummary(x, id)}
            run={() => openMenuPage(s, c, id, 'nastavit')}
          />
        ))}
      </div>
    </>
  );
}
