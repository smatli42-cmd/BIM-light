// Výběr písma (pokyn uživatele 2026-11-30: „písmo, co mám ve Windows“): jméno se dá napsat, nebo vybrat ze
// seznamu s náhledem. Seznam = písma nainstalovaná v systému přes rozhraní Platform (základ 13, v prohlížeči
// Local Font Access API – Chrome / Edge se zeptá na povolení); bez něj běžná písma (COMMON_FONTS).
import { COMMON_FONTS } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { browserPlatform } from '../../platform/browser.ts';

/** Načtená systémová písma (sdílená mezi výběry, načítají se jednou). */
let installed: readonly string[] | null = null;

const preview = (name: string) => `"${name}", ISOCPEUR, osifont, sans-serif`;

export interface FontPickerProps {
  readonly testid: string;
  readonly label: string;
  /** Uložené jméno; null = výchozí (`nullLabel`). */
  readonly value: string | null;
  readonly nullLabel: string;
  readonly onSet: (name: string | null) => void;
}

function FontList(p: { query: string; fonts: readonly string[]; testid: string; pick: (f: string) => void }) {
  const q = p.query.trim().toLowerCase();
  const shown = p.fonts.filter((f) => !q || f.toLowerCase().includes(q)).slice(0, 200);
  return (
    <ul class="font-list" data-testid={`${p.testid}-list`}>
      {shown.map((f) => (
        <li key={f}>
          <button type="button" style={{ fontFamily: preview(f) }} title={f} onClick={() => p.pick(f)}>
            {f} <span class="font-sample">0123456789</span>
          </button>
        </li>
      ))}
      {shown.length === 0 && <li class="muted">Žádné písmo – Enter uloží napsané jméno.</li>}
    </ul>
  );
}

function FontDrop(
  p: FontPickerProps & { query: string; set: (n: string | null) => void; close: () => void },
) {
  const [note, setNote] = useState('');
  const [, bump] = useState(0);
  const load = async () => {
    installed = await browserPlatform.listFonts();
    setNote(installed.length ? '' : 'Prohlížeč seznam písem nedal – vyber z běžných nebo napiš jméno.');
    bump((n) => n + 1);
  };
  return (
    <div class="font-drop">
      <div class="font-actions">
        <button type="button" data-testid={`${p.testid}-default`} onClick={() => p.set(null)}>
          {p.nullLabel}
        </button>
        {!installed?.length && (
          <button type="button" data-testid={`${p.testid}-load`} onClick={() => void load()}>
            Písma z Windows…
          </button>
        )}
        <button type="button" onClick={p.close}>
          Zavřít
        </button>
      </div>
      {note && <p class="muted">{note}</p>}
      <FontList
        query={p.query}
        fonts={installed?.length ? installed : COMMON_FONTS}
        testid={p.testid}
        pick={p.set}
      />
    </div>
  );
}

export function FontPicker(p: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const reopen = () => {
    setOpen(true);
    setQuery('');
  };
  const set = (name: string | null) => {
    p.onSet(name);
    setOpen(false);
    setQuery('');
  };
  return (
    <div class="font-picker">
      <label class="dim-row">
        {p.label}
        <input
          data-testid={p.testid}
          placeholder={p.nullLabel}
          value={open ? query : (p.value ?? '')}
          style={{ fontFamily: p.value ? preview(p.value) : undefined }}
          onFocus={reopen}
          onClick={() => open || reopen()}
          onInput={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={(e) => {
            // Prázdné pole nic nevybralo: jen zavře (u různých písem by jinak zapsalo výchozí všem).
            if (e.key === 'Enter') {
              if (query.trim()) set(query.trim());
              else setOpen(false);
            }
            // Esc zavře nejdřív seznam písem, další Esc patří oknu.
            if (e.key !== 'Escape' || !open) return;
            e.stopPropagation();
            setOpen(false);
          }}
        />
      </label>
      {open && <FontDrop {...p} query={query} set={set} close={() => setOpen(false)} />}
    </div>
  );
}
