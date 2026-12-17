// Pravý panel editoru skříně podle R7 A (přepínač rozhrani-editory, návrh od Fable var. A „seznam
// s obrázky“): záhlaví se značkou a Šablonou ▾, pole „Změnit slovy“ (AI), akordeon 8 skupin – otevřená vždy
// jen jedna, řádek skupiny = obrázek, název a souhrn hodnot (příručka vzhledu 5). Vybraný dílec, tyč nebo
// kování ukáže místo skupin jejich vlastnosti (stejné jako dosud) s návratem ke skříni.
import { CABINET_TEMPLATES, type Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { askAi } from '../../ai/ai-actions.ts';
import { aiState } from '../../ai/ai-state.ts';
import { svgToPng } from '../../ai/svg-png.ts';
import { pickBoard, pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { EditorProps } from '../cabinet-editor/EditorProps.tsx';
import { Thumb } from '../cabinet-editor/TemplatePick.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { GroupBody } from './groups.tsx';
import { currentLeaf, groupSummary, GROUPS, leavesOf, type GroupKey } from './summary.ts';
import { GroupIcon } from './pics-groups.tsx';
import '../../styles/cabinet-panel.css';

export interface PanelCtx {
  readonly s: Session;
  readonly c: Cabinet;
  /** Pořadí vybrané přihrádky v leavesOf(c). */
  readonly sel: number;
  readonly pick: (i: number) => void;
}

function Templates({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <Dropdown
      button="Šablona ▾"
      class="btn btn-sm"
      testid="cp-template"
      right
      title="Nahradit rozdělení skříně šablonou"
    >
      {(close) =>
        CABINET_TEMPLATES.map((t) => (
          <MenuItem
            key={t.key}
            testid={`cp-template-${t.key}`}
            icon={<Thumb t={t} />}
            label={t.name}
            onClick={() => {
              s.run('cabinet.fromTemplate', { cabinetId: c.id, template: t.key });
              close();
            }}
          />
        ))
      }
    </Dropdown>
  );
}

/** Pole „Změnit slovy“: text pošle AI se skříní; okno AI ukáže náhled změny k Potvrdit / Zahodit. */
function AskWords({ s, c }: { s: Session; c: Cabinet }) {
  const [text, setText] = useState('');
  const send = () => {
    const t = text.trim();
    if (!t) return;
    void askAi(s, `Skříň ${c.mark} (id ${c.id}): ${t}`, { toPng: svgToPng });
    aiState(s).request++;
    setText('');
    s.changed();
  };
  return (
    <div class="cp-ask">
      <input
        data-testid="cp-ask"
        placeholder="Změnit slovy… např. „dvě zásuvky dole“"
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && send()}
      />
      <button
        type="button"
        class="btn btn-sm"
        data-testid="cp-ask-send"
        disabled={!text.trim()}
        onClick={send}
      >
        Poslat
      </button>
    </div>
  );
}

function Group(p: { ctx: PanelCtx; g: GroupKey; name: string; open: boolean; toggle: () => void }) {
  const { s, c } = p.ctx;
  return (
    <section class={`cp-group${p.open ? ' open' : ''}`} data-testid={`cp-group-${p.g}`}>
      <button
        type="button"
        class="cp-row"
        aria-expanded={p.open}
        data-testid={`cp-row-${p.g}`}
        onClick={p.toggle}
      >
        <GroupIcon g={p.g} />
        <span class="cp-row-text">
          <strong>{p.name}</strong>
          <span class="cp-sum" data-testid={`cp-sum-${p.g}`}>
            {groupSummary(s.model, c, p.g)}
          </span>
        </span>
        <span class="cp-arrow">{p.open ? '▾' : '▸'}</span>
      </button>
      {p.open && (
        <div class="cp-body-wrap">
          <GroupBody ctx={p.ctx} g={p.g} />
        </div>
      )}
    </section>
  );
}

export function CabinetPanel({ s, c }: { s: Session; c: Cabinet }) {
  const [open, setOpen] = useState<GroupKey | null>('rozmery');
  const boards = pickedBoardsOf(c.id);
  const sel = currentLeaf(c, pickedSpacesOf(c.id));
  const ctx: PanelCtx = {
    s,
    c,
    sel,
    pick: (i) => {
      const leaf = leavesOf(c)[i];
      if (leaf) pickSpaces(s, c.id, [leaf.path]);
    },
  };
  return (
    <div class="cp" data-testid="cabinet-panel">
      <div class="cp-head">
        <strong data-testid="cp-title">{`${c.mark} ${c.name}`}</strong>
        <Templates s={s} c={c} />
      </div>
      <AskWords s={s} c={c} />
      {boards.length ? (
        <div class="cp-board">
          <button
            type="button"
            class="btn-link"
            data-testid="cp-back"
            onClick={() => pickBoard(s, c.id, null)}
          >
            ‹ Zpět na skříň
          </button>
          <EditorProps s={s} c={c} />
        </div>
      ) : (
        GROUPS.map(([g, name]) => (
          <Group
            key={g}
            ctx={ctx}
            g={g}
            name={name}
            open={open === g}
            toggle={() => setOpen(open === g ? null : g)}
          />
        ))
      )}
    </div>
  );
}
