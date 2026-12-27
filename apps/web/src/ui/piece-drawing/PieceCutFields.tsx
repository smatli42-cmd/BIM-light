// Poloha a směr řezu výkresu kusu (připomínka uživatele 2026-12-27): v oddílu Výkres kusu, u vybrané značky řezu
// i v panelu otevřeného řezu stejná pole. Vodorovný řez se dívá vždy dolů, otočit se nedá.
import {
  cutReach,
  isCutSide,
  otherLook,
  PIECE_LOOK_NAMES,
  pieceCutPlace,
  pieceLook,
  piecePlace,
  pieceViewName,
  type PieceViewSide,
  type Section as SectionData,
} from '@bim-light/core';
import { windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Section } from '../infobox/Section.tsx';
import { Input } from '../kit/Input.tsx';

const FROM: Partial<Record<PieceViewSide, string>> = {
  section: 'zleva',
  sectionLong: 'od čela',
  sectionPlan: 'od spodku',
};
export const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Číslo, směr a otočení jednoho řezu kusu; `test` odliší stejná pole na dvou místech panelu. */
function cutParts(s: Session, sec: SectionData, test: string) {
  const p = sec.piece;
  const d = p && s.model.pieceDrawings[p.drawingId];
  const place = d && piecePlace(s.model, d);
  if (!p || !place || !isCutSide(p.side)) return null;
  const other = otherLook(p);
  const now = pieceCutPlace(s.model, sec);
  const input = (
    <Input
      type="number"
      min={0}
      max={Math.round(cutReach(place.box, p.side))}
      empty
      placeholder={now === null ? '' : String(Math.round(now))}
      title="Prázdné = uprostřed mimo příčky a police"
      data-testid={`${test}-${sec.mark}`}
      value={p.at ?? ''}
      onChange={(e) => {
        const t = e.currentTarget.value.trim();
        s.run('pieceDrawing.setCut', { sectionId: sec.id, at: t === '' ? null : Number(t) });
      }}
    />
  );
  const flip = other && (
    <button
      type="button"
      data-testid={`${test}-flip-${sec.mark}`}
      title={`Otočit řez: ${PIECE_LOOK_NAMES[other]}`}
      onClick={() => s.run('pieceDrawing.setCut', { sectionId: sec.id, look: other })}
    >
      Otočit směr
    </button>
  );
  const look = capital(PIECE_LOOK_NAMES[pieceLook(p)]);
  const lookText = <span data-testid={`${test}-look-${sec.mark}`}>{look}</span>;
  return { input, flip, look, lookText, from: FROM[p.side] };
}

/** Pole jednoho řezu; `name` = popisek před „zleva (mm)“. */
export function PieceCutFields(o: { s: Session; sec: SectionData; name: string; test?: string }) {
  const c = cutParts(o.s, o.sec, o.test ?? 'piece-cut');
  if (!c) return null;
  return (
    <>
      <label class="ib-inline">
        {o.name} {c.from} (mm)
        {c.input}
      </label>
      <div class="piece-cut-dir">
        {c.lookText}
        {c.flip}
      </div>
    </>
  );
}

/** Oddíl otevřeného řezu kusu nahoře v panelu, i když je v něm vybraný kus; vybraný řez má pole ve svém panelu. */
export function OpenPieceCut({ s }: { s: Session }) {
  const sec = windowSection(s, s.active);
  if (!sec?.piece || !isCutSide(sec.piece.side) || s.selection.sections.includes(sec.id)) return null;
  return (
    <Section title={capital(pieceViewName({ ...sec, piece: sec.piece }))}>
      <PieceCutFields s={s} sec={sec} name="Poloha řezu" test="open-cut" />
    </Section>
  );
}

/** Táž pole jako první skupina panelu, když v otevřeném řezu není nic vybráno. */
export function PieceCutGroup({ s, sec }: { s: Session; sec: SectionData }) {
  const c = cutParts(s, sec, 'open-cut');
  if (!c) return null;
  return (
    <Group s={s} k="rez-kusu" icon="section" title="Kde řez je" sum={c.look}>
      <Row label={`Poloha ${c.from}`}>
        <span class="ib5-unit" data-unit="mm">
          {c.input}
        </span>
      </Row>
      <div class="ib5-row">
        {c.lookText}
        {c.flip}
      </div>
    </Group>
  );
}
