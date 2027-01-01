// Správa stylu z nabídky v hlavičce sloupce (návrh šablon a pohledů 2.2 a 2.3, SP1): nový styl z předlohy
// nebo jako kopie, duplikovat (i s vlastními kombinacemi), přejmenovat, smazat s náhradou. Každé tlačítko
// = jeden příkaz registru (style.create / duplicate / rename / delete); kolik pohledů styl používá, říká jádro.
import { orderedStyles, styleUserCount, styleUsers, type NewStylePreset, type Style } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { slovo } from '../../session/sada-okna.ts';

type Mode = 'new' | 'rename' | 'delete' | null;

const PRESETS: readonly (readonly [NewStylePreset | 'copy', string])[] = [
  ['copy', slovo('kopie tohoto stylu', 'kopie této sady')],
  ['study', 'předloha Studie'],
  ['project', 'předloha Projekt'],
  ['electro', 'předloha Elektro'],
  ['empty', slovo('prázdný (vše vidět)', 'prázdná (vše vidět)')],
];

function NewStyle({ s, style, done }: { s: Session; style: Style; done: () => void }) {
  const [name, setName] = useState('');
  const [from, setFrom] = useState<string>('copy');
  const create = () => {
    const base = from === 'copy' ? { fromStyleId: style.id } : { preset: from };
    const r = s.run('style.create', { name: name.trim(), ...base });
    if (r.ok) done();
  };
  return (
    <div class="ds-style-form">
      <input
        data-testid="ds-style-new-name"
        placeholder={slovo('název nového stylu', 'název nové sady')}
        value={name}
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && name.trim() && create()}
      />
      <select data-testid="ds-style-new-from" value={from} onChange={(e) => setFrom(e.currentTarget.value)}>
        {PRESETS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <button data-testid="ds-style-new-ok" disabled={!name.trim()} onClick={create}>
        Založit
      </button>
    </div>
  );
}

function Rename({ s, style, done }: { s: Session; style: Style; done: () => void }) {
  const [name, setName] = useState(style.name);
  const rename = () => s.run('style.rename', { styleId: style.id, name }).ok && done();
  return (
    <div class="ds-style-form">
      <input
        data-testid="ds-style-rename-name"
        value={name}
        onInput={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && name.trim() && rename()}
      />
      <button data-testid="ds-style-rename-ok" disabled={!name.trim()} onClick={rename}>
        Přejmenovat
      </button>
    </div>
  );
}

function Delete({ s, style, done }: { s: Session; style: Style; done: () => void }) {
  const others = orderedStyles(s.model.display).filter((x) => x.id !== style.id);
  const [to, setTo] = useState(others[0]?.id ?? '');
  const [purge, setPurge] = useState(true);
  const used = styleUserCount(styleUsers(s.model, style.id));
  if (!others.length)
    return (
      <div class="ds-style-form muted">
        {slovo('Poslední styl smazat nejde.', 'Poslední sadu smazat nejde.')}
      </div>
    );
  const remove = () =>
    s.run('style.delete', { styleId: style.id, replaceWith: to, purgeCombinations: purge }).ok && done();
  return (
    <div class="ds-style-form" data-testid="ds-style-delete-form">
      <span data-testid="ds-style-delete-used">
        {slovo('Styl používá pohledů:', 'Sadu používá pohledů:')} {used}.{' '}
        {slovo('Nahradit stylem', 'Nahradit sadou')}
      </span>
      <select data-testid="ds-style-delete-to" value={to} onChange={(e) => setTo(e.currentTarget.value)}>
        {others.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
      <label
        title={slovo(
          'Kombinace vrstev a přepisů pojmenované jako styl, které jiný styl nepoužívá',
          'Kombinace vrstev a přepisů pojmenované jako sada, které jiná sada nepoužívá',
        )}
      >
        <input type="checkbox" checked={purge} onChange={(e) => setPurge(e.currentTarget.checked)} />
        smazat i jeho kombinace
      </label>
      <button data-testid="ds-style-delete-ok" onClick={remove}>
        Smazat
      </button>
    </div>
  );
}

export function StyleManage({ s, style, close }: { s: Session; style: Style; close: () => void }) {
  const [mode, setMode] = useState<Mode>(null);
  const button = (m: Exclude<Mode, null>, label: string) => (
    <button
      data-testid={`ds-style-${m}`}
      aria-pressed={mode === m}
      onClick={() => setMode(mode === m ? null : m)}
    >
      {label}
    </button>
  );
  return (
    <div class="ds-style-manage">
      <div class="ds-style-actions">
        {button('new', slovo('Nový styl…', 'Nová sada…'))}
        <button
          data-testid="ds-style-duplicate"
          title="Kopie i s vlastní kombinací vrstev a přepisů"
          onClick={() => s.run('style.duplicate', { styleId: style.id }).ok && close()}
        >
          Duplikovat
        </button>
        {button('rename', 'Přejmenovat…')}
        {button('delete', 'Smazat…')}
      </div>
      {mode === 'new' && <NewStyle s={s} style={style} done={close} />}
      {mode === 'rename' && <Rename s={s} style={style} done={close} />}
      {mode === 'delete' && <Delete s={s} style={style} done={close} />}
    </div>
  );
}
