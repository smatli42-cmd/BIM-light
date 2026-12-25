// Vybraný pas: izolace základu, vývody zemnicího pásku a sklopené řezy v půdorysu základů (návrh základů Z4).
import { earthStripOf, earthText, isCovered, parseNumber, type FootingSolved } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Section } from '../infobox/Section.tsx';
import { dec, Info, MmField } from './fields.tsx';
import { Input } from '../kit/Input.tsx';

type P = { s: Session; f: FootingSolved };
const COVER = { auto: null, on: true, off: false } as const;

/** Izolace: podle stěny (jen pod vnějšími), nebo ručně u těchto pasů. */
export function CoverField({ s, list }: { s: Session; list: readonly FootingSolved[] }) {
  const typed = list.filter((f) => f.type.cover?.length);
  const first = typed[0];
  if (!first || typed.length !== list.length) return null;
  const same = list.every((f) => f.footing.covered === first.footing.covered);
  const own = first.footing.covered;
  const byWall = isCovered(
    s.model,
    { ...first.footing, covered: undefined } as never,
    first.type,
    first.wall ?? null,
  );
  return (
    <label>
      Izolace základu
      <select
        data-testid="footing-covered"
        value={!same ? '' : own === undefined ? 'auto' : own ? 'on' : 'off'}
        onChange={(e) =>
          s.run('footing.setCovered', {
            footingIds: list.map((f) => f.footing.id),
            covered: COVER[e.currentTarget.value as keyof typeof COVER],
          })
        }
      >
        {!same && <option value="">(různé)</option>}
        <option value="auto">
          Podle stěny{same && list.length === 1 ? ` (${byWall ? 'má' : 'nemá'})` : ''}
        </option>
        <option value="on">Má</option>
        <option value="off">Nemá</option>
      </select>
    </label>
  );
}

const listText = (at: readonly number[]) => at.map((v) => Math.round(v)).join('; ');
const parsed = (text: string) =>
  text
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
    .map(parseNumber);

function EarthFields({ s, f }: P) {
  const earth = earthStripOf(s.model, f);
  if (!earth) return null;
  const text = listText(f.footing.earthOutlets ?? []);
  const set = (typed: string) => {
    const at = parsed(typed);
    if (typed !== text && at.every(Number.isFinite))
      s.run('footing.setEarthOutlets', { footingId: f.footing.id, at });
  };
  return (
    <>
      <Info
        label="Zemnicí pásek"
        testid="footing-earth"
        value={`${earthText(earth.strip)}, ${dec(earth.length)} m`}
      />
      <label>
        Vývody od začátku pasu (mm)
        <Input
          data-testid="footing-outlets"
          title="Vzdálenosti oddělené středníkem; prázdné = bez vývodů"
          placeholder="300; 8500"
          value={text}
          onChange={(e) => set(e.currentTarget.value.trim())}
        />
      </label>
    </>
  );
}

function Folded({ s, f }: P) {
  const footingId = f.footing.id;
  const list = f.footing.foldedSections ?? [];
  return (
    <>
      {list.map((x, i) => (
        <div key={x.id} class="ft-fold" data-testid="footing-fold">
          <MmField
            label="Sklopený řez od začátku"
            testid={`footing-fold-at-${i + 1}`}
            value={x.at}
            onSet={(at) =>
              at !== null && s.run('footing.updateFoldedSection', { footingId, sectionId: x.id, at })
            }
          />
          <IconButton
            icon="close"
            label="Odebrat sklopený řez"
            testid={`footing-fold-remove-${i + 1}`}
            onClick={() => s.run('footing.removeFoldedSection', { footingId, sectionId: x.id })}
          />
        </div>
      ))}
      <button data-testid="footing-fold-add" onClick={() => s.run('footing.addFoldedSection', { footingId })}>
        Přidat sklopený řez
      </button>
    </>
  );
}

/** Ručně posunuté poznámky pasu zpátky na místo, které si najdou samy. */
function NotesBack({ s, f }: P) {
  const { footing } = f;
  const moved = [
    ...(footing.noteOffset ? [{}] : []),
    ...(footing.steps ?? []).filter((x) => x.noteOffset).map((x) => ({ stepId: x.id })),
    ...(footing.openings ?? []).filter((x) => x.noteOffset).map((x) => ({ openingId: x.id })),
  ];
  if (!moved.length) return null;
  return (
    <button
      data-testid="footing-notes-back"
      onClick={() =>
        moved.forEach((p) => s.run('footing.setNoteOffset', { footingId: footing.id, ...p, offset: null }))
      }
    >
      Vrátit poznámky na místo
    </button>
  );
}

export function DrawingSection({ s, list }: { s: Session; list: readonly FootingSolved[] }) {
  const one = list.length === 1 ? list[0] : undefined;
  if (!one && !list.some((f) => f.type.cover?.length)) return null;
  return (
    <Section
      title="Výkres a izolace"
      info="Sklopený řez je příčný řez pasem otočený do půdorysu základů. Táhni ho podél pasu."
      testid="footing-drawing"
    >
      <CoverField s={s} list={list} />
      {one && <EarthFields s={s} f={one} />}
      {one && <Folded s={s} f={one} />}
      {one && <NotesBack s={s} f={one} />}
    </Section>
  );
}
