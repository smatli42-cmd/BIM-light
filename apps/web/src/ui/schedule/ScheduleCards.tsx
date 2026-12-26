// Karty výkazu v okně (podoba „karty“): jeden řádek výkazu = jedna karta, stejná jako na výkrese – označení a počet,
// obrázek, pod ním údaje. Nic nepočítá samo.
import {
  cardFields,
  cardHead,
  cardsTotal,
  formatCell,
  type Model,
  type ScheduleDef,
  type ScheduleTable,
} from '@bim-light/core';
import { SchedulePicture, widestPicture } from './SchedulePicture.tsx';

export function ScheduleCards({ m, def, t }: { m: Model; def: ScheduleDef; t: ScheduleTable }) {
  const fields = cardFields(t);
  const total = cardsTotal(t);
  const widest = widestPicture(
    m,
    def,
    t.rows.map((r) => r.pictureOf),
  );
  return (
    <div class="schedule-scroll" data-testid="schedule-cards">
      <div class="schedule-cards" style={{ '--picture-w': `${widest}px` }}>
        {t.rows.map((r, i) => {
          if (r.kind !== 'item') return null;
          const head = cardHead(t, r);
          return (
            <article key={i} class="schedule-card" data-testid="schedule-card">
              <header>
                <strong>{head.title}</strong>
                <span>{head.count}</span>
              </header>
              {t.picture && (
                <div class="schedule-card-picture">
                  <span class="muted">{t.picture}</span>
                  <SchedulePicture m={m} def={def} id={r.pictureOf} label={`${t.picture} ${head.title}`} />
                </div>
              )}
              <dl>
                {fields.map((f) => (
                  <div key={f.key}>
                    <dt>{f.unit ? `${f.label} [${f.unit}]` : f.label}</dt>
                    <dd>{formatCell(f, r.cells[f.key])}</dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </div>
      {total && (
        <p class="schedule-cards-total" data-testid="schedule-cards-total">
          {total}
        </p>
      )}
    </div>
  );
}
