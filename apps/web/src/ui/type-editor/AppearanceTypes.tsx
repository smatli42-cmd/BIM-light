// Editor typů – záložka Povrchy (pokyn uživatele 2026-12-12, Rozhodl Code 25): přehled celé knihovny povrchů
// (projekt i knihovna programu) – vlevo strom s hledáním a nový povrch, uprostřed vzorek, vpravo pole
// povrchu (stejný editor jako u materiálu a typu úpravy), použití a smazání. Vše příkazy appearance.*.
// Za přepínačem povrchove-srafy.
import {
  appearanceHatch,
  findAppearance,
  LINES_TO_BLACK,
  mixColor,
  searchAppearances,
  type Appearance,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { HatchSwatch } from '../HatchSwatch.tsx';
import { AppearanceEditor, usageText } from '../materials/AppearanceEditor.tsx';
import { AppearancePicker } from '../materials/AppearancePicker.tsx';
import { AppearanceTree } from '../materials/AppearanceTree.tsx';
import { APPEARANCES_TAB } from './appearance-tab.ts';

export { APPEARANCES_TAB } from './appearance-tab.ts';

const select = (s: Session, id: string | undefined) => {
  if (!id) return;
  s.typeEditor = id;
  s.changed();
};

function List({ s, current }: { s: Session; current: string | null }) {
  const [q, setQ] = useState('');
  const create = () => {
    const r = s.run('appearance.create', { name: 'Nový povrch', color: '#c8c8c8' });
    select(s, r.ok ? r.created[0] : undefined);
  };
  return (
    <div class="te-list" data-testid="appearance-types">
      <input
        type="search"
        placeholder="Hledat povrch (cihla, dub, RAL…)"
        data-testid="appearance-types-search"
        value={q}
        onInput={(e) => setQ(e.currentTarget.value)}
      />
      <AppearanceTree
        list={searchAppearances(s.model.display, q)}
        open={!!q}
        value={current}
        pick={(id) => select(s, id)}
      />
      <button type="button" data-testid="appearance-new" onClick={create}>
        + Nový povrch
      </button>
    </div>
  );
}

function Sample({ s, look }: { s: Session; look: Appearance }) {
  const hatch = appearanceHatch(s.model.display, look) ?? undefined;
  const lines = look.lineColor ?? mixColor(look.color, 0, LINES_TO_BLACK);
  return (
    <div class="te-preview" data-testid="appearance-preview">
      <HatchSwatch hatch={hatch} lines={lines} fill={look.color} size={240} angle={look.angle} />
      <p>{look.name}</p>
      <p class="muted">{usageText(s, look.id).text}</p>
    </div>
  );
}

/** Název a smazání (povrch projektu; používaný vlastní povrch jen s náhradou). */
function Manage({ s, look }: { s: Session; look: Appearance }) {
  const [by, setBy] = useState<string | null>(null);
  const own = !!s.model.display.appearances?.[look.id];
  const used = usageText(s, look.id).total > 0 && !look.source;
  const remove = () => {
    const r = s.run('appearance.delete', {
      appearanceId: look.id,
      ...(used && by ? { replacementId: by } : {}),
    });
    if (r.ok) select(s, look.source ? look.id : (by ?? APPEARANCES_TAB));
  };
  return (
    <>
      <label>
        Název
        <input
          type="text"
          data-testid="appearance-name"
          value={look.name}
          onChange={(e) => s.run('appearance.update', { appearanceId: look.id, name: e.currentTarget.value })}
        />
      </label>
      {own && used && (
        <label>
          Náhrada při smazání
          <AppearancePicker
            s={s}
            value={by}
            none="vyber náhradu…"
            testid="appearance-replacement"
            onPick={setBy}
          />
        </label>
      )}
      {own && (
        <button type="button" data-testid="appearance-delete" disabled={used && !by} onClick={remove}>
          {look.source ? 'Vrátit podobu z knihovny' : 'Smazat'}
        </button>
      )}
    </>
  );
}

export function AppearanceTypesBody({ s }: { s: Session }) {
  const id = s.typeEditor && s.typeEditor !== APPEARANCES_TAB ? s.typeEditor : null;
  const look = id ? findAppearance(s.model.display, id) : undefined;
  return (
    <div class="te-body">
      <List s={s} current={look?.id ?? null} />
      {look ? <Sample s={s} look={look} /> : <p class="hint">Vyberte povrch ze stromu vlevo.</p>}
      {look && (
        <div class="te-props" data-testid="appearance-type-editor">
          <Manage key={look.id} s={s} look={look} />
          <AppearanceEditor s={s} look={look} />
        </div>
      )}
    </div>
  );
}
