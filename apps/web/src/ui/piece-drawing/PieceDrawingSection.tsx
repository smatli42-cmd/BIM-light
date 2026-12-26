// Oddíl Výkres kusu v info boxu vybraného kusu nábytku.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { PieceDrawingBox } from './PieceDrawingBox.tsx';

export const PieceDrawingSection = ({ s, id }: { s: Session; id: Id }) => (
  <Section
    title="Výkres kusu"
    info="Samostatný výkres přímo z modelu: jen tento kus, rovně podle jeho os. Posun v místnosti ho nezmění."
    testid="piece-drawing-section"
  >
    <PieceDrawingBox key={id} s={s} id={id} />
  </Section>
);
