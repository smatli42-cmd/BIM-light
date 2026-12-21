// Info box vybrané skupiny (pravidla-interakce: Skupiny prvků 2, 5, 6): název (přejmenovat), propojení,
// kopie s volbou Propojená / Samostatná (výchozí = poslední použitá), Upravit, Odpojit, Zrušit, Smazat.
import { groupOf, instancesOf, leafMembers, wholeKind, type Id } from '@bim-light/core';
import { assemblyFlag, selectAssembly } from '../../session/assembly-group.ts';
import { useState } from 'preact/hooks';
import { groupUi, selectedGroups, startEdit, ungroupSelected } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';
import { GroupInstance } from './GroupInstance.tsx';
import { flag } from '../../flags.ts';
import { MemberList } from '../group-edit/MemberList.tsx';

function CopyFields({ s, groupId }: { s: Session; groupId: Id }) {
  const ui = groupUi(s);
  const [dx, setDx] = useState(1000);
  const [dy, setDy] = useState(0);
  const [count, setCount] = useState(1);
  const [linked, setLinked] = useState(ui.linked);
  const run = () => {
    ui.linked = linked;
    s.run('group.copy', { groupId, vector: { x: dx, y: dy }, count, linked });
  };
  return (
    <>
      <div class="seg" role="radiogroup" aria-label="Kopie skupiny">
        {([true, false] as const).map((v) => (
          <button
            key={String(v)}
            aria-pressed={linked === v}
            data-testid={v ? 'group-linked' : 'group-independent'}
            onClick={() => setLinked(v)}
          >
            {v ? 'Propojená' : 'Samostatná'}
          </button>
        ))}
      </div>
      <label>
        Posun X (mm)
        <NumberInput testid="group-copy-x" value={dx} onSet={setDx} />
      </label>
      <label>
        Posun Y (mm)
        <NumberInput testid="group-copy-y" value={dy} onSet={setDy} />
      </label>
      <label>
        Počet kopií
        <NumberInput
          testid="group-copy-count"
          value={count}
          onSet={(v) => setCount(Math.max(1, Math.min(500, Math.round(v))))}
        />
      </label>
      <button data-testid="group-copy-run" onClick={run}>
        Kopírovat {count}× ({linked ? 'propojeně' : 'samostatně'})
      </button>
    </>
  );
}

/** Skupina jen z nábytku: Převést na sestavu nahoře (navrh-skupina-sestava 3.2, přepínač sestava-seskupit). */
function ToAssembly({ s, groupId }: { s: Session; groupId: Id }) {
  const g = s.model.groups[groupId];
  if (
    !g ||
    !assemblyFlag() ||
    groupOf(s.model, groupId) ||
    wholeKind(s.model, g.memberIds).kind !== 'assembly'
  )
    return null;
  const run = () => {
    const r = s.run('group.toAssembly', { groupId });
    const a = r.ok ? s.model.furnitureAssemblies[r.created?.[0] ?? ''] : undefined;
    if (a) selectAssembly(s, a);
  };
  return (
    <button
      class="primary"
      data-testid="group-to-assembly"
      title="Skupina je jen nábytek: sestava má editor sestavy, společné díly, výkres atypu a knihovnu"
      onClick={run}
    >
      Převést na sestavu
    </button>
  );
}

function OneGroup({ s, groupId }: { s: Session; groupId: Id }) {
  const g = s.model.groups[groupId];
  const type = g && s.model.groupTypes[g.typeId];
  if (!g || !type) return null;
  const n = instancesOf(s.model, g.typeId).length;
  return (
    <>
      <ToAssembly s={s} groupId={groupId} />
      <label>
        Název
        <input
          data-testid="group-name"
          value={type.name}
          onChange={(e) => s.run('group.rename', { groupId, name: e.currentTarget.value })}
        />
      </label>
      <p class="muted" data-testid="group-summary">
        {leafMembers(s.model, groupId).length} prvků · {n > 1 ? `propojená (${n} instancí)` : 'samostatná'}
      </p>
      <div class="row">
        <button data-testid="group-edit" onClick={() => startEdit(s, groupId)}>
          Upravit skupinu
        </button>
        {n > 1 && (
          <button data-testid="group-detach" onClick={() => s.run('group.detach', { groupId })}>
            Odpojit
          </button>
        )}
      </div>
      {flag('menu-skupiny') && <MemberList key={groupId} s={s} groupId={groupId} />}
      <GroupInstance s={s} groupId={groupId} />
      <CopyFields s={s} groupId={groupId} />
    </>
  );
}

export function SelectedGroupsInfo({ s }: { s: Session }) {
  const groups = selectedGroups(s);
  const first = groups[0];
  if (!first) return null;
  return (
    <Section
      title={groups.length > 1 ? `Skupiny (${groups.length})` : 'Skupina'}
      info="Klik vybere celou skupinu, Tab jeden prvek uvnitř, dvojklik Upravit skupinu. Del na prvku vybraném Tabem ho z instance vyloučí. Alt+G pozastaví skupiny. Ctrl+Shift+G skupinu zruší."
      testid="group-info"
    >
      {groups.length === 1 && <OneGroup key={first} s={s} groupId={first} />}
      <div class="row">
        <button data-testid="group-ungroup" onClick={() => ungroupSelected(s)}>
          Zrušit skupinu <kbd>Ctrl+Shift+G</kbd>
        </button>
        <button data-testid="group-delete" onClick={() => s.run('group.delete', { groupIds: groups })}>
          Smazat
        </button>
      </div>
    </Section>
  );
}
