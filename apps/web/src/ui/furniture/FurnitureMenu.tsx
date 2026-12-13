// Nabídka Nábytek v horní liště (připomínky uživatele 2026-12-11 / 1–3, po vzoru Revitu): klik rozbalí
// nabídku – nahoře hledání a Vytvořit novou skříň, pod tím druhy nábytku po kategoriích (šablony a typy
// z knihovny skříní, furniture.catalog). Položka se vloží do počátku aktivního podlaží a otevře se editor.
import { cabinetTemplate, furnitureCatalog, type FurnitureItem, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { CABINET_START, createCabinet, startNewCabinet } from '../../session/cabinet-intro.ts';
import { openCabinetEditor } from '../../session/section-windows.ts';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Thumb } from '../cabinet-editor/TemplatePick.tsx';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';

/** Vloží položku: šablona = nová skříň ze šablony (jeden krok Zpět), typ = cabinetType.place. */
function insert(s: Session, i: FurnitureItem): Id | null {
  if (i.source === 'type') {
    const r = s.run('cabinetType.place', {
      typeId: i.key,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      status: s.options.newStatus,
    });
    return r.ok ? (r.created[0] ?? null) : null;
  }
  const mark = s.editor.mark();
  const id = createCabinet(s, CABINET_START);
  if (!id) return null;
  if (!s.run('cabinet.fromTemplate', { cabinetId: id, template: i.key }).ok) return id;
  s.editor.squash(mark, `Nábytek: ${i.name}`);
  return id;
}

function Item({ s, i, done }: { s: Session; i: FurnitureItem; done: (id: Id | null) => void }) {
  const t = i.source === 'template' ? cabinetTemplate(i.key) : null;
  return (
    <li class="furniture-item">
      <button
        type="button"
        role="menuitem"
        data-testid="furniture-item"
        data-key={i.key}
        title={i.size ? `${i.size.width} × ${i.size.height} × ${i.size.depth} mm` : undefined}
        onClick={() => done(insert(s, i))}
      >
        {t && <Thumb t={t} />}
        <span>{i.name}</span>
        <span class="muted">{i.source === 'template' ? 'šablona' : 'knihovna'}</span>
      </button>
      {i.source === 'type' && (
        <IconButton
          icon="close"
          label="Smazat z knihovny skříní"
          onClick={() => s.run('cabinetType.delete', { typeId: i.key })}
        />
      )}
    </li>
  );
}

/** Šablony za přepínačem (E4b police a deska na stěnu) jen se zapnutým přepínačem. */
function shown(i: FurnitureItem): boolean {
  const f = i.source === 'template' ? cabinetTemplate(i.key)?.flag : undefined;
  return !f || flag(f);
}

function Catalog({ s, q, done }: { s: Session; q: string; done: (id: Id | null) => void }) {
  return (
    <>
      {furnitureCatalog(s.model, q).map((g) => (
        <section key={g.kind} class="furniture-kind" data-testid={`furniture-kind-${g.kind}`}>
          <strong>{g.name}</strong>
          {!g.categories.length && <p class="muted">Zatím nic – přijde později.</p>}
          {g.categories
            .filter((c) => c.items.length || !q)
            .map((c) => (
              <div key={c.key} class="furniture-cat" data-testid={`furniture-cat-${c.key}`}>
                <span class="furniture-cat-name">{c.name}</span>
                {!c.items.length && (
                  <p class="muted">Prázdná – skříň sem uložíš v editoru (Uložit do knihovny).</p>
                )}
                <ul>
                  {c.items.filter(shown).map((i) => (
                    <Item key={i.key} s={s} i={i} done={done} />
                  ))}
                </ul>
              </div>
            ))}
        </section>
      ))}
    </>
  );
}

/** Tlačítko Nábytek s rozbalovací nabídkou. */
export function FurnitureMenu({ s }: { s: Session }) {
  useSession(s);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const done = (id: Id | null) => {
    setOpen(false);
    if (id) openCabinetEditor(s, id);
  };
  return (
    <span class="furniture-menu-wrap">
      <button
        data-testid="furniture-menu"
        aria-expanded={open}
        title="Nábytek: vytvořit novou skříň nebo vložit z knihovny po kategoriích"
        onClick={() => (setQ(''), setOpen(!open))}
      >
        Nábytek
      </button>
      {open && (
        <div class="furniture-menu panel" role="menu" data-testid="furniture-menu-list">
          <input
            data-testid="furniture-search"
            placeholder="Hledat nábytek…"
            value={q}
            autoFocus
            onInput={(e) => setQ(e.currentTarget.value)}
            onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          />
          <button
            class="primary"
            data-testid="furniture-new-cabinet"
            onClick={() => (setOpen(false), startNewCabinet(s))}
          >
            Vytvořit novou skříň
          </button>
          <Catalog s={s} q={q} done={done} />
        </div>
      )}
    </span>
  );
}
