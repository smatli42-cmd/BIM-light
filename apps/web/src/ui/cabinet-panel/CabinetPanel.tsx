// Levý panel editoru skříně podle schválené makety var. A „seznam s obrázky“ (R7):
// záhlaví se značkou a Šablonou, pole „Změnit slovy“ (AI) a 8 skupin – řádek skupiny = malá skříň, název
// a souhrn hodnot. V úzkém panelu je otevřená jedna skupina pod svým řádkem, v širokém (od 45 rem) je seznam
// vlevo a skupina má celou pravou stranu. Vybraný dílec, tyč nebo kování ukáže místo skupin svoje vlastnosti.
import { CABINET_TEMPLATES, FITTING_PREFIX, type Cabinet } from '@bim-light/core';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { askAi } from '../../ai/ai-actions.ts';
import { aiState } from '../../ai/ai-state.ts';
import { svgToPng } from '../../ai/svg-png.ts';
import { pickBoard, pickedBoardsOf, pickedSpacesOf, pickSpaces } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { EditorProps, Warnings } from '../cabinet-editor/EditorProps.tsx';
import { PaletteBar } from '../cabinet-editor/PaletteBar.tsx';
import { TableProps } from '../cabinet-editor/TableProps.tsx';
import { Thumb } from '../cabinet-editor/TemplatePick.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Chevron } from './fields.tsx';
import { GroupBody } from './groups.tsx';
import { currentLeaf, groupSummary, GROUPS, leavesOf, type GroupKey } from './summary.ts';
import { openGroupOf, setOpenGroup } from './open-group.ts';
import { GroupIcon } from './pics-groups.tsx';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-fields.css';
import '../../styles/cabinet-pics.css';

export interface PanelCtx {
  readonly s: Session;
  readonly c: Cabinet;
  /** Pořadí vybrané přihrádky v leavesOf(c). */
  readonly sel: number;
  readonly pick: (i: number) => void;
  /** Široký panel (seznam vlevo, skupina vpravo) a šířka obrázku v bodech (12 = 1 rem). */
  readonly wide: boolean;
  readonly w: number;
}

/** Od této šířky panelu (rem) jsou skupiny vedle seznamu; šířka obrázků v úzkém a širokém panelu. */
const WIDE_FROM = 45;
const PIC_W = { narrow: 248, wide: 356 };

/** Je panel široký? Měří se v rem, ať rozhoduje velikost rozhraní i tah dělítka. */
function useWide() {
  const ref = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 12;
      setWide(el.offsetWidth / rem >= WIDE_FROM);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, wide };
}

function Templates({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <Dropdown
      button={
        <>
          Šablona
          <Chevron />
        </>
      }
      class="btn btn-sm cp-template"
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
    <form
      class="cp-ask"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label for="cp-ask">Změnit slovy</label>
      <div class="cp-aif">
        <textarea
          id="cp-ask"
          data-testid="cp-ask"
          rows={1}
          placeholder="dvířka na dvě poloviny, 3 police"
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey) return;
            e.preventDefault();
            send();
          }}
        />
        <button type="submit" class="btn btn-sm btn-primary" data-testid="cp-ask-send">
          Upravit
        </button>
      </div>
    </form>
  );
}

function GroupRow(p: { ctx: PanelCtx; g: GroupKey; name: string; open: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      class="cp-b cp-gh"
      aria-expanded={p.open}
      data-testid={`cp-row-${p.g}`}
      onClick={p.toggle}
    >
      <GroupIcon g={p.g} />
      <span class="cp-gt">
        <b>{p.name}</b>
        <small data-testid={`cp-sum-${p.g}`}>{groupSummary(p.ctx.s.model, p.ctx.c, p.g)}</small>
      </span>
      <Chevron />
    </button>
  );
}

/** Úzký panel: skupiny pod sebou, otevřená jedna pod svým řádkem. */
function Accordion({ ctx, open, set }: GroupsProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Otevření sbalí skupinu nad ní, takže by řádek otevřené skupiny odjel nad okraj panelu.
  useLayoutEffect(() => {
    ref.current?.querySelector('.open > .cp-gh')?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  return (
    <div class="cp-acc" ref={ref}>
      {GROUPS.map(([g, name]) => (
        <section key={g} class={open === g ? 'open' : ''} data-testid={`cp-group-${g}`}>
          <GroupRow ctx={ctx} g={g} name={name} open={open === g} toggle={() => set(open === g ? null : g)} />
          {open === g && (
            <div class="cp-gb">
              <GroupBody ctx={ctx} g={g} />
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

/** Široký panel: seznam skupin vlevo, otevřená skupina přes celou pravou stranu. */
function Pages({ ctx, open, set }: GroupsProps) {
  const now = open ?? 'rozmery';
  return (
    <div class="cp-pages" data-testid="cp-pages">
      <nav aria-label="Skupiny">
        {GROUPS.map(([g, name]) => (
          <GroupRow key={g} ctx={ctx} g={g} name={name} open={now === g} toggle={() => set(g)} />
        ))}
      </nav>
      <section class="cp-page" data-testid={`cp-group-${now}`}>
        <h5 class="cp-pt">{GROUPS.find(([g]) => g === now)?.[1]}</h5>
        <GroupBody ctx={ctx} g={now} />
      </section>
    </div>
  );
}

interface GroupsProps {
  ctx: PanelCtx;
  open: GroupKey | null;
  set: (g: GroupKey | null) => void;
}

/** Vybrané je jen čalounění: potah má v panelu vlastní materiál, dekor desek na něj nepatří. */
const onlyUpholstery = (c: Cabinet, ids: readonly string[]) =>
  ids.every((id) => c.fittings?.some((f) => f.kind === 'upholstery' && FITTING_PREFIX + f.id === id));

export function CabinetPanel({ s, c }: { s: Session; c: Cabinet }) {
  const open = openGroupOf(c.id);
  const { ref, wide } = useWide();
  const boards = pickedBoardsOf(c.id);
  const ctx: PanelCtx = {
    s,
    c,
    sel: currentLeaf(c, pickedSpacesOf(c.id)),
    pick: (i) => {
      const leaf = leavesOf(c)[i];
      if (leaf) pickSpaces(s, c.id, [leaf.path]);
    },
    wide,
    w: wide ? PIC_W.wide : PIC_W.narrow,
  };
  const Groups = wide ? Pages : Accordion;
  return (
    <div class={`cp${wide ? ' wide' : ''}`} data-testid="cabinet-panel" ref={ref}>
      <header class="cp-ph">
        <h4 data-testid="cp-title">{`${c.mark} ${c.name}`}</h4>
        {c.kind !== 'table' && <Templates s={s} c={c} />}
      </header>
      <AskWords s={s} c={c} />
      <Warnings s={s} c={c} />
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
          {!onlyUpholstery(c, boards) && (
            <div class="cp-decor">
              <span>Dekor</span>
              <PaletteBar s={s} c={c} />
            </div>
          )}
          <EditorProps s={s} c={c} />
        </div>
      ) : c.kind === 'table' ? (
        <TableProps s={s} c={c} />
      ) : (
        <Groups ctx={ctx} open={open} set={(g) => setOpenGroup(s, c, g)} />
      )}
    </div>
  );
}
