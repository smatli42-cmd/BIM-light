// Sestava nábytku v info boxu (A5, za přepínačem sestavy): vybraná celá sestava ukáže označení, název, členy
// a společné díly s tlačítky (krycí deska, výkres atypu sestavy, rozpustit); vybrané skříně mimo sestavu
// nabídnou Vytvořit sestavu, člen vybraný Tabem Vyjmout ze sestavy. Vše jsou příkazy assembly.* (jeden krok Zpět).
import {
  assemblyOfMember,
  assemblyPickIds,
  memberMarks,
  type Cabinet,
  type FurnitureAssembly,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import { selectIds } from '../../session/groups.ts';
import { openSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';

/** Celá vybraná sestava (členové + společné díly, nic jiného); jinak null. */
export function selectedAssembly(s: Session): FurnitureAssembly | null {
  if (!flag('sestavy')) return null;
  const ids = s.selection.ids();
  const first = ids.flatMap((id) => assemblyOfMember(s.model, id) ?? [])[0];
  if (!first) return null;
  const whole = assemblyPickIds(s.model, first);
  return whole.length === ids.length && whole.every((id) => ids.includes(id)) ? first : null;
}

function openDrawing(s: Session, a: FurnitureAssembly) {
  const r = s.run('assembly.createDrawingViews', { assemblyId: a.id });
  const id = s.model.furnitureAssemblies[a.id]?.drawing?.frontId;
  if (r.ok && id) {
    s.toast(`Výkres atypu ${a.mark}: půdorys, pohled A, řezy členů a legenda jsou ve složce Atypy`);
    openSection(s, id);
  }
}

/** Přidá krycí desku a vybere celou sestavu i s ní. */
function addCover(s: Session, a: FurnitureAssembly) {
  if (s.run('assembly.addSharedPart', { assemblyId: a.id, kind: 'topCover' }).ok)
    selectIds(s, assemblyPickIds(s.model, a));
}

/** Seznam kusů (podle označení) a společných dílů; klik vybere jeden kus. */
function AssemblyParts({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const marks = memberMarks(s.model, a);
  const parts = Object.values(s.model.worktops).filter((w) => w.assemblyId === a.id);
  const members = [...marks.entries()].sort((p, q) => p[1].localeCompare(q[1], 'cs', { numeric: true }));
  const pick = (id: string) => selectIds(s, [id]);
  return (
    <ul data-testid="assembly-members">
      {members.map(([id, mark]) => (
        <li key={id}>
          <button class="link" onClick={() => pick(id)}>
            {mark} {s.model.cabinets[id]?.name}
          </button>
        </li>
      ))}
      {parts.map((w) => (
        <li key={w.id}>
          <button class="link" onClick={() => pick(w.id)}>
            {w.mark} {w.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AssemblyInfo({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const parts = Object.values(s.model.worktops).filter((w) => w.assemblyId === a.id);
  return (
    <section data-testid="assembly-info">
      <p>
        <b>{a.mark}</b> – sestava nábytku. Klik vybere celou sestavu, Tab jeden kus.
      </p>
      <Txt
        label="Název"
        testid="assembly-name"
        value={a.name}
        on={(name) => s.run('assembly.setName', { assemblyId: a.id, name })}
      />
      <AssemblyParts s={s} a={a} />
      {!parts.length && (
        <button
          data-testid="assembly-top-cover"
          title="Horní krycí deska přes nejvyšší členy sestavy (18 mm, přesah vpředu 20 mm)"
          onClick={() => addCover(s, a)}
        >
          + Horní krycí deska
        </button>
      )}
      <button data-testid="assembly-drawing" onClick={() => openDrawing(s, a)}>
        Výkres atypu sestavy
      </button>
      <button
        data-testid="assembly-dissolve"
        title="Členové zůstanou jako samostatné atypy s vlastním označením; společné díly se smažou"
        onClick={() => s.run('assembly.dissolve', { assemblyId: a.id })}
      >
        Rozpustit sestavu
      </button>
    </section>
  );
}

/** Vybrané skříně: Vytvořit sestavu (žádná není v sestavě), nebo Vyjmout ze sestavy (jeden člen). */
export function AssemblyButtons({ s, cabinets }: { s: Session; cabinets: readonly Cabinet[] }) {
  if (!flag('sestavy') || !cabinets.length) return null;
  const owners = cabinets.map((c) => assemblyOfMember(s.model, c.id));
  const own = owners[0];
  if (own && owners.every((a) => a?.id === own.id))
    return (
      <button
        data-testid="assembly-remove-member"
        title="Kus dostane vlastní označení; krycí deska se zkrátí"
        onClick={() =>
          s.run('assembly.removeMember', { assemblyId: own.id, memberIds: cabinets.map((c) => c.id) })
        }
      >
        Vyjmout ze sestavy {own.mark}
      </button>
    );
  if (owners.some(Boolean)) return null;
  const create = () => {
    const r = s.run('assembly.create', { memberIds: cabinets.map((c) => c.id), name: 'Sestava' });
    const id = r.ok ? r.created[0] : undefined;
    const a = id ? s.model.furnitureAssemblies[id] : undefined;
    if (a) selectIds(s, assemblyPickIds(s.model, a));
  };
  return (
    <button
      data-testid="assembly-create"
      title="Vybrané atypy jako jeden celek (kuchyňská linka, pracovní místo): označení A.., členové A...1, A...2"
      onClick={create}
    >
      Vytvořit sestavu
    </button>
  );
}
