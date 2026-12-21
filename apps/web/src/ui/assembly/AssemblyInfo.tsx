// Sestava nábytku v info boxu (A5): vybraná celá sestava ukáže označení, název, členy
// a společné díly s × (vyjmout / smazat), + Přidat kus, + Společný díl ▾, výkres atypu sestavy, rozpustit; vybrané skříně mimo sestavu
// nabídnou Vytvořit sestavu, člen vybraný Tabem Vyjmout ze sestavy. Vše jsou příkazy assembly.* (jeden krok Zpět).
import {
  assemblyOfMember,
  assemblyRows,
  assemblyPickIds,
  nearestAssemblies,
  type Cabinet,
  type FurnitureAssembly,
} from '@bim-light/core';
import { openAssemblyEditor } from '../../session/assembly-editor.ts';
import { selectIds } from '../../session/groups.ts';
import { openSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';
import { LibraryLink } from '../atyp-library/LibraryLink.tsx';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';
import { MenuButton } from './MenuButton.tsx';
import { RowList } from '../group-edit/MemberList.tsx';
import { assemblyFlag } from '../../session/assembly-group.ts';
import { AssemblyAddButtons, AssemblyPartList } from './AssemblyParts.tsx';

export { selectedAssembly } from '../../session/assembly-editor.ts';

export function openDrawing(s: Session, a: FurnitureAssembly) {
  const r = s.run('assembly.createDrawingViews', { assemblyId: a.id });
  const id = s.model.furnitureAssemblies[a.id]?.drawing?.frontId;
  if (r.ok && id) {
    s.toast(`Výkres atypu ${a.mark}: půdorys, pohled A, řezy členů a legenda jsou ve složce Atypy`);
    openSection(s, id);
  }
}

/** S1 (sestava-seskupit): Upravit v editoru jako první tlačítko a seznam Členové sestavy (návrh 3.3, 3.4). */
function AssemblyTop({ s, a }: { s: Session; a: FurnitureAssembly }) {
  if (!assemblyFlag()) return null;
  return (
    <>
      <button
        class="primary"
        data-testid="assembly-editor-open"
        title="Editor celé sestavy (i dvojklik na sestavu)"
        onClick={() => openAssemblyEditor(s, a.id)}
      >
        Upravit v editoru
      </button>
      <RowList key={a.id} s={s} rows={assemblyRows(s.model, a.id)} title="Členové sestavy" />
    </>
  );
}

export function AssemblyInfo({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const s1 = assemblyFlag();
  return (
    <section data-testid="assembly-info">
      <AssemblyTop s={s} a={a} />
      <p>
        <b>{a.mark}</b> – sestava nábytku. Klik vybere celou sestavu, Tab jeden kus.
      </p>
      <Txt
        label="Název"
        testid="assembly-name"
        value={a.name}
        on={(name) => s.run('assembly.setName', { assemblyId: a.id, name })}
      />
      <LibraryLink s={s} id={a.id} link={a.library} />
      {!s1 && <AssemblyPartList s={s} a={a} />}
      <AssemblyAddButtons s={s} a={a} />
      {!s1 && (
        <button
          data-testid="assembly-editor-open"
          title="Editor celé sestavy (i dvojklik na sestavu)"
          onClick={() => openAssemblyEditor(s, a.id)}
        >
          Upravit sestavu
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
      <SaveAtypButton
        s={s}
        id={a.id}
        kind="assembly"
        link={a.library}
        suggest={[a.mark, a.name].filter(Boolean).join(' ') || 'Sestava'}
      />
    </section>
  );
}

/** Vybrané skříně: Vytvořit sestavu (žádná není v sestavě), nebo Vyjmout ze sestavy (jeden člen). */
export function AssemblyButtons({ s, cabinets }: { s: Session; cabinets: readonly Cabinet[] }) {
  if (!cabinets.length) return null;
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
  if (owners.some(Boolean) || cabinets.some((c) => c.shared)) return null;
  const create = () => {
    const r = s.run('assembly.create', { memberIds: cabinets.map((c) => c.id), name: 'Sestava' });
    const id = r.ok ? r.created[0] : undefined;
    const a = id ? s.model.furnitureAssemblies[id] : undefined;
    if (a) selectIds(s, assemblyPickIds(s.model, a));
  };
  return (
    <>
      <button
        data-testid="assembly-create"
        title="Vybrané atypy jako jeden celek (kuchyňská linka, pracovní místo): označení A.., členové A...1, A...2"
        onClick={create}
      >
        Vytvořit sestavu
      </button>
      <JoinMenu s={s} cabinets={cabinets} />
    </>
  );
}

/** Přidat do sestavy ▾ – sestavy podlaží od nejbližší (A5c bod 8). */
function JoinMenu({ s, cabinets }: { s: Session; cabinets: readonly Cabinet[] }) {
  const first = cabinets[0];
  if (!first) return null;
  const join = (a: FurnitureAssembly) => {
    const r = s.run('assembly.addMember', { assemblyId: a.id, memberIds: cabinets.map((c) => c.id) });
    const now = r.ok ? s.model.furnitureAssemblies[a.id] : undefined;
    if (now) selectIds(s, assemblyPickIds(s.model, now));
  };
  const items = nearestAssemblies(s.model, first).map(
    (a) => [a.id, `${a.mark} ${a.name}`, () => join(a)] as const,
  );
  return <MenuButton label="Přidat do sestavy" testid="assembly-join" items={items} />;
}
