// Panel editoru sestavy podle schválené makety A5d: název sestavy, skupina Kusy a skupina Společné díly (řádek
// s × = vyjmout / smazat, pod ním + Přidat kus / + Společný díl ▾), pod nimi detail výběru: nic = nápověda, kus =
// rozměry a „Otevřít kus“, společný díl = jeho vlastnosti (SharedDetail, pole po dvou jako v maketě). Vše příkazy assembly.*.
import {
  itemsOfAssembly,
  memberMarks,
  sharedParts,
  worktopsOfAssembly,
  type Cabinet,
  type FurnitureAssembly,
  type Id,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import {
  assemblyPick,
  assemblyPicks,
  openAssemblyPiece,
  setAssemblyPick,
  toggleAssemblyPick,
  dropAssemblyPick,
} from '../../session/assembly-editor.ts';
import { AssemblyWorktopDetail, AssemblyWorktopRows } from './AssemblyWorktops.tsx';
import { softItem, softTool } from '../../session/assembly-soft.ts';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { AssemblyAddButtons } from '../assembly/AssemblyParts.tsx';
import { AssemblyJoin } from './AssemblyJoin.tsx';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { Chevron } from '../cabinet-panel/fields.tsx';
import { groupSummary } from '../cabinet-panel/summary.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { AssemblyPlinth } from './AssemblyPlinth.tsx';
import { AssemblySoftDetail, AssemblySoftRows } from './AssemblySoft.tsx';
import { SharedDetail } from './SharedDetail.tsx';

const plural = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

function Group(p: {
  k: string;
  icon: IconName;
  name: string;
  sum: string;
  open: boolean;
  children: ComponentChildren;
}) {
  return (
    <section class={p.open ? 'open' : ''} data-testid={`asm-group-${p.k}`}>
      <div class="cp-gh asm-gh" aria-expanded={p.open}>
        <span class="asm-gi">
          <Icon name={p.icon} size={24} />
        </span>
        <span class="cp-gt">
          <b>{p.name}</b>
          <small>{p.sum}</small>
        </span>
        <Chevron />
      </div>
      {p.open && <div class="cp-gb asm-gb">{p.children}</div>}
    </section>
  );
}

function Row(p: { s: Session; a: FurnitureAssembly; c: Cabinet; mark: string; shared: boolean }) {
  const { s, a, c } = p;
  const on = assemblyPicks(a.id).includes(c.id);
  const drop = () => {
    const r = p.shared
      ? s.run('assembly.removeSharedPart', { ids: [c.id] })
      : s.run('assembly.removeMember', { assemblyId: a.id, memberIds: [c.id] });
    if (r.ok) dropAssemblyPick(s, a.id, c.id);
  };
  return (
    <li class={`ib-row asm-row${on ? ' active' : ''}`}>
      <button
        data-testid={`asm-row-${p.mark}`}
        onClick={(e) =>
          e.ctrlKey || e.shiftKey
            ? toggleAssemblyPick(s, a.id, c.id)
            : setAssemblyPick(s, a.id, on ? null : c.id)
        }
        onDblClick={() => !p.shared && openAssemblyPiece(s, c.id)}
      >
        <b>{p.mark}</b> {c.name}
      </button>
      <button
        class="ib-x"
        data-testid={`asm-x-${p.mark}`}
        title={p.shared ? 'Smazat společný díl' : 'Vyjmout ze sestavy'}
        onClick={drop}
      >
        ×
      </button>
    </li>
  );
}

function PieceDetail({ s, c }: { s: Session; c: Cabinet }) {
  const sum = (g: 'rozmery' | 'sokl' | 'cela') => groupSummary(s.model, c, g);
  return (
    <div class="asm-det" data-testid="asm-detail-piece">
      <div class="asm-det-h">
        <b>
          {c.mark} {c.name}
        </b>
      </div>
      <dl>
        <dt>Rozměry</dt>
        <dd>{sum('rozmery')} mm</dd>
        <dt>Sokl</dt>
        <dd>{sum('sokl')}</dd>
        <dt>Čela</dt>
        <dd>{sum('cela')}</dd>
      </dl>
      <button
        class="btn btn-sm btn-primary"
        data-testid="asm-open-piece"
        onClick={() => openAssemblyPiece(s, c.id)}
      >
        <Icon name="cabinet" size={16} />
        Otevřít kus
      </button>
    </div>
  );
}

function Detail({ s, a, id }: { s: Session; a: FurnitureAssembly; id: Id | null }) {
  const w = id ? s.model.worktops?.[id] : null;
  if (w) return <AssemblyWorktopDetail s={s} a={a} w={w} />;
  const c = id ? s.model.cabinets?.[id] : null;
  if (!c)
    return (
      <div class="asm-det" data-testid="asm-detail-none">
        <p>Klik vybere kus nebo společný díl, dvojklik kus otevře v editoru kusu.</p>
      </div>
    );
  if (c.shared?.assemblyId === a.id) return <SharedDetail s={s} a={a} c={c} b={c.shared} />;
  return <PieceDetail s={s} c={c} />;
}

/** Označení a název sestavy (název jde přepsat). */
function PanelHead({ s, a }: { s: Session; a: FurnitureAssembly }) {
  return (
    <>
      <header class="cp-ph">
        <h4 data-testid="asm-title">{`${a.mark} ${a.name}`}</h4>
      </header>
      <div class="asm-name">
        <Txt
          label="Název"
          testid="asm-name"
          value={a.name}
          on={(name) => s.run('assembly.setName', { assemblyId: a.id, name })}
        />
      </div>
    </>
  );
}

/** Skupina Pracovní desky (S3). */
function Worktops(p: { s: Session; a: FurnitureAssembly; pick: Id | null; open: boolean }) {
  const { s, a } = p;
  return (
    <Group
      k="worktops"
      icon="slab"
      name="Pracovní desky"
      sum={plural(worktopsOfAssembly(s.model, a).length, 'deska', 'desky', 'desek')}
      open={p.open}
    >
      <AssemblyWorktopRows s={s} a={a} />
    </Group>
  );
}

/** Skupina Čalounění: panely, sedáky a opěráky sestavy (přepínač nabytek-menu). */
function SoftGroup(p: { s: Session; a: FurnitureAssembly; open: boolean }) {
  const { s, a } = p;
  return (
    <Group
      k="soft"
      icon="part-cushion"
      name="Čalounění a díly"
      sum={plural(itemsOfAssembly(s.model, a).length, 'kus', 'kusy', 'kusů')}
      open={p.open}
    >
      <AssemblySoftRows s={s} a={a} />
    </Group>
  );
}

export function AssemblyPanel({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const marks = memberMarks(s.model, a);
  const members = [...marks.entries()].sort((p, q) => p[1].localeCompare(q[1], 'cs', { numeric: true }));
  const shared = sharedParts(s.model, a.id);
  const pick = assemblyPick(a.id);
  const pickShared = !!pick && shared.some((c) => c.id === pick);
  const pickPiece = !!pick && marks.has(pick);
  // Rozdělané čalounění sbalí ostatní skupiny, ať jsou jeho pole vidět (nový levý panel).
  const menu = flag('nabytek-menu');
  const soft = menu && !!(softTool(s, a) || softItem(s, a));
  return (
    <div class="cp asm-panel" data-testid="assembly-panel">
      <PanelHead s={s} a={a} />
      {soft && <AssemblySoftDetail s={s} a={a} />}
      <div class="cp-acc">
        <Group
          k="pieces"
          icon="pieces"
          name="Kusy"
          sum={plural(members.length, 'kus', 'kusy', 'kusů')}
          open={!pickShared && !soft}
        >
          <ul class="ib-list">
            {members.map(([id, mark]) => {
              const c = s.model.cabinets[id];
              return c && <Row key={id} s={s} a={a} c={c} mark={mark} shared={false} />;
            })}
          </ul>
          <AssemblyAddButtons s={s} a={a} only="piece" />
          <AssemblyJoin s={s} a={a} />
        </Group>
        <Group
          k="shared"
          icon="sharedG"
          name="Společné díly"
          sum={plural(shared.length, 'díl', 'díly', 'dílů')}
          open={!pickPiece && !soft}
        >
          <ul class="ib-list">
            {shared.map((c) => (
              <Row key={c.id} s={s} a={a} c={c} mark={c.mark} shared />
            ))}
          </ul>
          <AssemblyAddButtons s={s} a={a} only="shared" />
          <AssemblyPlinth s={s} a={a} />
        </Group>
        <Worktops s={s} a={a} pick={pick} open={!pickShared && !soft} />
        {menu && <SoftGroup s={s} a={a} open={!pickShared} />}
      </div>
      {!soft && <Detail s={s} a={a} id={pick} />}
      <SaveAtypButton
        s={s}
        id={a.id}
        kind="assembly"
        link={a.library}
        suggest={[a.mark, a.name].filter(Boolean).join(' ') || 'Nábytková sestava'}
        testid="asm-save-library"
      />
    </div>
  );
}
