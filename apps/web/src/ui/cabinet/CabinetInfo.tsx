// Skříň v info boxu (návrh nábytku N1): u nástroje Skříň výchozí rozměry pomůcky korpus, u vybrané skříně
// označení a název, rozměry (korpus – dílce se přegenerují), poloha, role dílců a seznam dílců s vybraným
// dílcem. Hodnoty jdou do příkazů cabinet.* (jeden krok Zpět).
import { PlinthStyle } from './PlinthStyle.tsx';
import { CabinetFillers } from './CabinetFillers.tsx';
import { atypKindOf, cabinetBox, type Cabinet } from '@bim-light/core';
import { LibraryLink } from '../atyp-library/LibraryLink.tsx';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';
import { cabinetDefaults } from '../../session/cabinet-defaults.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { WorktopButton } from '../worktop/WorktopButton.tsx';
import { HostedItems } from '../item/HostedItems.tsx';
import { AssemblyButtons } from '../assembly/AssemblyInfo.tsx';
import { SharedPartInfo } from '../assembly/SharedPartInfo.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';
import { CabinetBoards, CabinetRoles } from './CabinetBoards.tsx';
import { CabinetParts } from './CabinetParts.tsx';
import { CabinetSlope } from './CabinetSlope.tsx';
import { Txt } from './fields.tsx';
import { FurnitureFacts } from '../furniture/FurnitureFacts.tsx';
import { editorOpenFor, openCabinetEditor } from '../../session/section-windows.ts';

const DOORS = [
  ['0', 'Bez dvířek'],
  ['1', 'Jedna'],
  ['2', 'Dvě'],
] as const;

/** Nástroj Skříň: rozměry nové skříně (klik do půdorysu, u stěny zády ke stěně). */
export function NewCabinetInfo({ s }: { s: Session }) {
  const d = cabinetDefaults(s);
  const set = (k: string, v: unknown) => {
    Object.assign(d, { [k]: v });
    s.changed();
  };
  return (
    <div data-testid="cabinet-new">
      <Section
        title="Korpus"
        info="Klik k zdi postaví skříň zády ke stěně, natočenou podle ní; klik volně = šířka po ose x."
      >
        <Num label="Šířka" testid="cabinet-new-width" value={d.width} on={(v) => set('width', v)} />
        <Num label="Výška" testid="cabinet-new-height" value={d.height} on={(v) => set('height', v)} />
        <Num
          label="Hloubka (i s dvířky)"
          testid="cabinet-new-depth"
          value={d.depth}
          on={(v) => set('depth', v)}
        />
        <Num
          label="Sokl (0 = bez)"
          testid="cabinet-new-plinth"
          value={d.plinth}
          on={(v) => set('plinth', v)}
        />
        <Num
          label="Počet polic"
          testid="cabinet-new-shelves"
          value={d.shelves}
          on={(v) => set('shelves', v)}
        />
        <Seg
          testid="cabinet-new-doors"
          value={String(d.doors)}
          items={DOORS}
          on={(v) => set('doors', Number(v))}
        />
        <Txt label="Označení atypu" testid="cabinet-new-mark" value={d.mark} on={(v) => set('mark', v)} />
      </Section>
    </div>
  );
}

/** Rozměry korpusu (bez dolištování – připomínka uživatele 2026-12-11 / 6). */
const DIMS = [
  ['width', 'Šířka', 'dx'],
  ['height', 'Výška', 'dz'],
  ['depth', 'Hloubka', 'dy'],
] as const;

function CabinetCorpus({ s, c }: { s: Session; c: Cabinet }) {
  const box = cabinetBox(c);
  const k = c.corpus;
  const set = (key: string, v: unknown) => s.run('cabinet.setCorpus', { cabinetId: c.id, [key]: v });
  return (
    <Section
      title="Rozměry (korpus)"
      info="Změna rozměru přegeneruje dílce pomůckou korpus (ruční úpravy dílců se zatím přepíšou)."
    >
      {DIMS.map(([key, label, of]) => (
        <Num
          key={key}
          label={label}
          testid={`cabinet-${key}`}
          value={Math.round(k?.[key] ?? box[of])}
          on={(v) => set(key, v)}
        />
      ))}
      <Num label="Sokl" testid="cabinet-plinth" value={k?.plinth ?? 0} on={(v) => set('plinth', v)} />
      <PlinthStyle s={s} c={c} testid="cabinet-plinth-style" />
      <Num
        label="Počet polic"
        testid="cabinet-shelves"
        value={k?.shelves ?? 0}
        on={(v) => set('shelves', v)}
      />
      <Seg
        testid="cabinet-doors"
        value={String(k?.doors ?? 0)}
        items={DOORS}
        on={(v) => set('doors', Number(v))}
      />
    </Section>
  );
}

/** Vlastnosti jedné skříně v info boxu (editor skříně má vlastní panel). */
function OneCabinet({ s, c }: { s: Session; c: Cabinet }) {
  const upd = (key: string, v: unknown) => s.run('cabinet.update', { cabinetId: c.id, [key]: v });
  return (
    <div data-testid="cabinet-sel">
      <HostedItems s={s} hosts={[c.id]} />
      <Section title="Skříň">
        <button data-testid="cabinet-open-editor" onClick={() => openCabinetEditor(s, c.id)}>
          Upravit v editoru
        </button>
        <SaveAtypButton
          s={s}
          id={c.id}
          kind={atypKindOf(c)}
          link={c.library}
          suggest={[c.mark, c.name].filter(Boolean).join(' ') || 'Atyp'}
        />
        <LibraryLink s={s} id={c.id} link={c.library} />
        <Txt label="Označení atypu" testid="cabinet-mark" value={c.mark} on={(v) => upd('mark', v)} />
        <Txt label="Název" testid="cabinet-name" value={c.name} on={(v) => upd('name', v)} />
        <FurnitureFacts s={s} id={c.id} mark={false} />
        <Num
          label="Natočení (°)"
          testid="cabinet-angle"
          value={Math.round(c.angle * 10) / 10}
          on={(v) => upd('angle', v)}
        />
        <Num
          label="Výška nad podlahou (mm)"
          testid="cabinet-elevation"
          value={c.elevation}
          on={(v) => upd('elevation', v)}
        />
      </Section>
      <CabinetCorpus s={s} c={c} />
      {c.corpus && <CabinetFillers s={s} c={c} />}
      <CabinetSlope s={s} c={c} />
      <CabinetRoles s={s} c={c} />
      <CabinetBoards key={c.id} s={s} c={c} />
      <CabinetParts s={s} c={c} />
    </div>
  );
}

function EditorLink({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <section data-testid="cabinet-sel-linked">
      <p>
        {c.mark} {c.name}: vlastnosti jsou v editoru skříně.
      </p>
      <button data-testid="cabinet-open-editor" onClick={() => openCabinetEditor(s, c.id)}>
        Upravit v editoru
      </button>
    </section>
  );
}

/** Vybrané skříně: jedna = celé vlastnosti, víc = jen počet (úpravy po jedné). */
export function SelectedCabinetInfo({ s, cabinets }: { s: Session; cabinets: Cabinet[] }) {
  const one = cabinets[0];
  // Otevřený editor má vlastnosti ve svém panelu; info box jen odkáže (jako box místnosti u výkresu obkladu).
  if (cabinets.length === 1 && one && editorOpenFor(s, one.id)) return <EditorLink s={s} c={one} />;
  if (cabinets.length === 1 && one?.shared) return <SharedPartInfo s={s} c={one} b={one.shared} />;
  if (cabinets.length === 1 && one)
    return (
      <>
        <OneCabinet s={s} c={one} />
        <WorktopButton s={s} cabinets={cabinets} />
        <AssemblyButtons s={s} cabinets={cabinets} />
      </>
    );
  return (
    <section data-testid="cabinet-many">
      <p>Vybráno skříní: {cabinets.length}. Vlastnosti se upravují po jedné skříni.</p>
      <WorktopButton s={s} cabinets={cabinets} />
      <AssemblyButtons s={s} cabinets={cabinets} />
    </section>
  );
}
