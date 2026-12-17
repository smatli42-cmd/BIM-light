// Panel bloku vpravo v okně Editoru 2D (ED2): název, účel (zatím jen Symbol – ostatní přijdou s dalšími
// etapami), jednotky, bod vložení číslem, počet položek a Hotovo / Zahodit. Každá změna = jeden příkaz.
// Obrys dílce skříně (A3b): jen název, kontrola obrysu a Hotovo (bod vložení = roh dílce, mm modelu).
import { flag } from '../../flags.ts';
import {
  BLOCK_PURPOSE_NAMES,
  BLOCK_PURPOSES_READY,
  BLOCK_UNITS,
  profileOfBlock,
  type Block2D,
  type BlockPurpose,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { ProfileCheck } from './ProfileCheck.tsx';
import { liveProfileCheck } from '../../session/profile-check.ts';

const UNIT_NAMES: Record<(typeof BLOCK_UNITS)[number], string> = {
  paper: 'mm papíru (značka, symbol)',
  model: 'mm modelu (detail, kresba ve skutečné velikosti)',
};

function Purpose({ s, b }: { s: Session; b: Block2D }) {
  const ready = new Set<BlockPurpose>(BLOCK_PURPOSES_READY);
  return (
    <div class="pi-row">
      <span class="pi-label">Účel</span>
      <select
        data-testid="editor2d-purpose"
        value={b.purpose}
        onChange={(e) => s.run('block.update', { blockId: b.id, purpose: e.currentTarget.value })}
      >
        {(Object.keys(BLOCK_PURPOSE_NAMES) as BlockPurpose[]).map((k) => (
          <option key={k} value={k} disabled={!ready.has(k)}>
            {BLOCK_PURPOSE_NAMES[k]}
            {ready.has(k) ? '' : ' (později)'}
          </option>
        ))}
      </select>
    </div>
  );
}

function Base({ s, b }: { s: Session; b: Block2D }) {
  const set = (x: number, y: number) => s.run('block.setBase', { blockId: b.id, point: { x, y } });
  return (
    <div class="pi-row">
      <span class="pi-label">Bod vložení</span>
      <NumberInput testid="editor2d-base-x" value={b.base.x} onSet={(v) => set(v, b.base.y)} />
      <NumberInput testid="editor2d-base-y" value={b.base.y} onSet={(v) => set(b.base.x, v)} />
    </div>
  );
}

function Units({ s, b }: { s: Session; b: Block2D }) {
  return (
    <div class="pi-row">
      <span class="pi-label">Jednotky</span>
      <select
        data-testid="editor2d-units"
        value={b.units}
        onChange={(e) => s.run('block.update', { blockId: b.id, units: e.currentTarget.value })}
      >
        {BLOCK_UNITS.map((u) => (
          <option key={u} value={u}>
            {UNIT_NAMES[u]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Název bloku; u profilu přejmenuje profil (blok se přejmenuje s ním). */
function rename(s: Session, b: Block2D, name: string) {
  const p = profileOfBlock(s.model, b.id);
  if (p) s.run('profile.update', { profileId: p.id, name });
  else s.run('block.update', { blockId: b.id, name });
}

/** Hotovo / Zahodit; u profilu s chybou obrysu navíc Zavřít bez použití (ED5). */
function Done(p: { s: Session; b: Block2D; done: (ok: boolean, skip?: boolean) => void }) {
  const bad = liveProfileCheck(p.s.model, p.b.id)?.ok === false;
  return (
    <div class="ed2-done">
      <button class="primary" data-testid="editor2d-done" onClick={() => p.done(true)}>
        Hotovo
      </button>
      {bad && (
        <button
          data-testid="editor2d-close-unused"
          title="Uloží kresbu, profil zůstane v předchozím tvaru"
          onClick={() => p.done(true, true)}
        >
          Zavřít bez použití
        </button>
      )}
      <button
        data-testid="editor2d-discard"
        title="Vrátí blok do stavu při otevření okna"
        onClick={() => p.done(false)}
      >
        Zahodit
      </button>
    </div>
  );
}

export function BlockPanel(p: { s: Session; b: Block2D; done: (ok: boolean, skip?: boolean) => void }) {
  const { s, b } = p;
  const profile = b.purpose === 'profile';
  // Obrys dílce a dráha lišty (A3b): pracovní kresba dílce skříně – bez názvu, účelu, jednotek a bodu vložení.
  const outline = b.purpose === 'boardOutline' || b.purpose === 'profilePath';
  const items = Object.values(s.model.drafts).filter(
    (d) => d.owner.kind === 'block' && d.owner.blockId === b.id,
  ).length;
  return (
    <aside class="panel ed2-panel" data-testid="editor2d-panel">
      <div class="infobox-head">
        <strong>{profile ? 'Profil' : outline ? BLOCK_PURPOSE_NAMES[b.purpose] : 'Blok 2D'}</strong>
        <span class="muted">{BLOCK_PURPOSE_NAMES[b.purpose]}</span>
      </div>
      {!outline && (
        <div class="pi-row">
          <span class="pi-label">Název</span>
          <input
            data-testid="editor2d-name"
            value={b.name}
            onChange={(e) => rename(s, b, e.currentTarget.value)}
          />
        </div>
      )}
      {outline && <p data-testid="editor2d-outline-name">{b.name}</p>}
      {!profile && !outline && <Purpose s={s} b={b} />}
      {!profile && !outline && <Units s={s} b={b} />}
      {!outline && <Base s={s} b={b} />}
      <p class="muted" data-testid="editor2d-items">
        Položek kresby: {items}. Kóty jsou jen pomůcka okna (netisknou se).
      </p>
      <ProfileCheck s={s} b={b} />
      {!flag('rozhrani-editory') && <Done s={s} b={b} done={p.done} />}
    </aside>
  );
}
