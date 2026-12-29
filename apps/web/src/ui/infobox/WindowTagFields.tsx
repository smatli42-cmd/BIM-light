// Info box okna / dveří – popiska a zateplení (pokyn uživatele 2026-11-30): označení v popisce (O01…,
// přepis s kontrolou duplicit), typ popisky (OpeningLabelFields), výchozí poloha popisky, přečíslování, přetažení zateplení přes rám.
import { insulationOverlapSetting, tagOf, type Opening, type WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { OpeningLabelFields } from './OpeningLabelFields.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import { common } from '../kit/mixed.tsx';

function TagButtons({ s, ops, t }: { s: Session; ops: Opening[]; t: WindowType }) {
  const first = ops[0] as Opening;
  const ids = ops.map((o) => o.id);
  return (
    <div class="row-buttons">
      {first.fill?.tagOffset && (
        <button
          data-testid="window-tag-reset"
          onClick={() => s.run('opening.setTagOffset', { openingIds: ids, offset: null })}
        >
          Popiska na výchozí místo
        </button>
      )}
      <button
        data-testid="window-renumber"
        title="Přečísluje všechna okna (dveře) v projektu podle polohy: podlaží, shora dolů, zleva doprava."
        onClick={() => s.run('opening.renumberTags', { kind: t.kind, order: 'position' })}
      >
        Přečíslovat {t.kind === 'door' ? 'dveře' : 'okna'}
      </button>
    </div>
  );
}

export function WindowTagFields({ s, ops, t }: { s: Session; ops: Opening[]; t: WindowType }) {
  const first = ops[0] as Opening;
  const ids = ops.map((o) => o.id);
  const overlap = common(ops, (o) => insulationOverlapSetting(s.model, o));
  const tag = tagOf(s.model, first) ?? '';
  return (
    <>
      {ops.length === 1 && (
        <label>
          Označení
          <Input
            data-testid="window-tag"
            value={tag}
            onChange={(e) => {
              const v = e.currentTarget.value.trim();
              s.run('opening.setTag', { openingId: first.id, tag: v || null });
            }}
          />
        </label>
      )}
      <OpeningLabelFields s={s} ops={ops} />
      <TagButtons s={s} ops={ops} t={t} />
      <label title="O kolik vnější zateplení stěny přesahuje přes rám (česká praxe 20–30 mm).">
        Zateplení přes rám (mm)
        <Input
          type="number"
          min={0}
          data-testid="window-insulation-overlap"
          value={overlap ?? ''}
          mixed={overlap === undefined}
          onChange={(e) => {
            const v = typedNumber(e.currentTarget.value);
            if (Number.isFinite(v)) s.run('opening.setInsulationOverlap', { openingIds: ids, overlap: v });
          }}
        />
      </label>
    </>
  );
}
