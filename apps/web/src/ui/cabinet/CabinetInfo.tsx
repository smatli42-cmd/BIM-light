// Skříň v info boxu (návrh nábytku N1): u nástroje Skříň výchozí rozměry pomůcky korpus, u vybrané skříně
// označení a název, rozměry (korpus – dílce se přegenerují), poloha, role dílců a seznam dílců s vybraným
// dílcem. Hodnoty jdou do příkazů cabinet.* (jeden krok Zpět).
import { PlinthStyle } from './PlinthStyle.tsx';
import { CabinetFillers } from './CabinetFillers.tsx';
import { atypKindOf, cabinetBox, type Cabinet } from '@bim-light/core';
import { LibraryLink } from '../atyp-library/LibraryLink.tsx';
import { SaveAtypButton } from '../atyp-library/SaveAtypButton.tsx';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { WorktopButton } from '../worktop/WorktopButton.tsx';
import { HostedItems } from '../item/HostedItems.tsx';
import { AssemblyButtons } from '../assembly/AssemblyInfo.tsx';
import { SharedPartInfo } from '../assembly/SharedPartInfo.tsx';
import { Num, Seg } from '../stair/StairFields.tsx';
import { PieceDrawingSection } from '../piece-drawing/PieceDrawingSection.tsx';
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
      <PieceDrawingSection s={s} id={c.id} />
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
