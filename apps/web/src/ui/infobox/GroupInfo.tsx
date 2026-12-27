// Info box vybrané skupiny (pravidla-interakce: Skupiny prvků 2, 5, 6): název (přejmenovat), propojení,
// kopie s volbou Propojená / Samostatná (výchozí = poslední použitá), Upravit, Odpojit, Zrušit, Smazat.
import { elementsWord } from '../content-list/types.ts';
import { groupOf, instancesOf, leafMembers, wholeKind, type Id } from '@bim-light/core';
import { groupActionLabel, groupActionNote, selectAssembly } from '../../session/assembly-group.ts';
import { useState } from 'preact/hooks';
import {
  groupUi,
  selectedGroups,
  selectedIds,
  startEdit,
  startGroup,
  ungroupSelected,
} from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';
import { GroupInstance } from './GroupInstance.tsx';
import { MemberList } from '../group-edit/MemberList.tsx';
import { Input } from '../kit/Input.tsx';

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

/** Skupina jen z nábytku: Převést na nábytkovou sestavu nahoře (navrh-skupina-sestava 3.2). */
function ToAssembly({ s, groupId }: { s: Session; groupId: Id }) {
  const g = s.model.groups[groupId];
  if (!g || groupOf(s.model, groupId) || wholeKind(s.model, g.memberIds, g.id).kind !== 'assembly')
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
      title="Skupina je jen nábytek: nábytková sestava má editor nábytku, společné díly, výkres kusu a knihovnu"
      onClick={run}
    >
      Převést na nábytkovou sestavu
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
        <Input
          data-testid="group-name"
          value={type.name}
          onChange={(e) => s.run('group.rename', { groupId, name: e.currentTarget.value })}
        />
      </label>
      <p class="muted" data-testid="group-summary">
        {elementsWord(leafMembers(s.model, groupId).length)} ·{' '}
        {n > 1 ? `propojená (${n} instancí)` : 'samostatná'}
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
      <MemberList key={groupId} s={s} groupId={groupId} />
      <GroupInstance s={s} groupId={groupId} />
      <CopyFields s={s} groupId={groupId} />
    </>
  );
}

/** Viditelné Seskupit nad výběrem (Ctrl+G jen zkratka): popisek říká, co vznikne (navrh-skupina-sestava 3.1). */
function GroupButton({ s }: { s: Session }) {
  const within = groupUi(s).edit?.groupId;
  const label = groupActionLabel(s.model, selectedIds(s), within);
  const title = wholeKind(s.model, selectedIds(s), within).reason;
  return (
    <>
      <button class="primary" data-testid="group-do" title={title} onClick={() => startGroup(s)}>
        {label} <kbd>Ctrl+G</kbd>
      </button>
      <p class="muted" data-testid="group-do-note">
        {groupActionNote(s.model, selectedIds(s), within)}
      </p>
    </>
  );
}

export function SelectedGroupsInfo({ s }: { s: Session }) {
  const groups = selectedGroups(s);
  const first = groups[0];
  const ids = selectedIds(s);
  if (!first) {
    if (!ids.length) return null;
    return (
      <Section
        title="Výběr"
        info="Seskupit (Ctrl+G) spojí vybrané prvky do skupiny; samý volný nábytek do nábytkové sestavy."
        testid="group-select-info"
      >
        <GroupButton s={s} />
      </Section>
    );
  }
  // Skupina sama nemá co seskupovat; tlačítko je jen když je vybráno i něco dalšího.
  const inGroups = new Set(groups.flatMap((g) => leafMembers(s.model, g)));
  const more = ids.some((id) => !inGroups.has(id));
  return (
    <Section
      title={groups.length > 1 ? `Skupiny (${groups.length})` : 'Skupina'}
      info="Klik vybere celou skupinu, Tab jeden prvek uvnitř, dvojklik Upravit skupinu. Del na prvku vybraném Tabem ho z instance vyloučí. Alt+G pozastaví skupiny. Ctrl+Shift+G skupinu zruší."
      testid="group-info"
    >
      {groups.length === 1 && <OneGroup key={first} s={s} groupId={first} />}
      {(more || groups.length > 1) && <GroupButton s={s} />}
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
