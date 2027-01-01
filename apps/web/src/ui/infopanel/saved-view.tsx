// Uložený pohled v info boxu (navrh-obsah kap. 4): Nastavení pohledu a výčet úprav proti stylu
// patří k otevřenému oknu, ne pod seznam v Obsahu. Sadu, měřítko, výšku řezu a fázi má skupina Pohled nad tím.
import { orderedStyles, viewFolderName, workingViewOf, type View } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { deleteView } from '../../session/view-actions.ts';
import { ViewChanges } from '../content/ViewChanges.tsx';
import { Button } from '../kit/Button.tsx';
import { Input } from '../kit/Input.tsx';
import { Group, Row } from './parts.tsx';
import { shownDiff, slovo } from '../../session/sada-okna.ts';

/** Co pohled ukazuje: půdorys podlaží, základy pod ním, situace. */
function sourceName(s: Session, v: View): string {
  if (v.kind === 'site') return 'Situace';
  const storey = s.model.storeys[v.storeyId]?.name ?? '';
  if (v.kind === 'ceiling') return `Pohled na strop ${storey}`;
  return v.kind === 'foundation' ? `Půdorys základů pod ${storey}` : `Půdorys ${storey}`;
}

function Settings({ s, v }: { s: Session; v: View }) {
  const work = v.kind === 'site' ? null : workingViewOf(s.model, v.storeyId);
  const folder = viewFolderName(s.model, v.id);
  return (
    <Group s={s} k="ulozeny" icon="settings" title="Nastavení pohledu" sum={folder || 'bez složky'}>
      <Row label="Název">
        <Input
          data-testid="vs-name"
          value={v.name}
          onChange={(e) =>
            e.currentTarget.value !== v.name &&
            s.run('view.rename', { viewId: v.id, name: e.currentTarget.value })
          }
        />
      </Row>
      <Row label="Složka">
        <Input
          data-testid="vs-folder"
          value={folder}
          placeholder="bez složky"
          onChange={(e) =>
            e.currentTarget.value.trim() !== folder &&
            s.run('view.setFolder', { viewIds: [v.id], folder: e.currentTarget.value })
          }
        />
      </Row>
      {v.kind !== 'site' && (
        <Row label={slovo('Styl', 'Sada')}>
          <select
            data-testid="vs-style"
            value={v.styleId}
            title={slovo(
              'Všechny styly, i ty, které nejsou v přepínači sad',
              'Všechny sady, i ty, které nejsou v nabídce Sada nahoře',
            )}
            onChange={(e) => s.run('view.setStyle', { viewId: v.id, styleId: e.currentTarget.value })}
          >
            {orderedStyles(s.model.display).map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </Row>
      )}
      <Row label="Zdroj">
        <span data-testid="vs-source">{sourceName(s, v)}</span>
      </Row>
      {work && (
        <Button
          testid="vs-load"
          title={slovo(
            'Styl, měřítko, výška řezu a úpravy zobrazení z pracovního okna podlaží',
            'Sada, měřítko, výška řezu a úpravy zobrazení z pracovního okna podlaží',
          )}
          onClick={() => s.run('view.loadSettings', { viewId: v.id, fromViewId: work.id })}
        >
          Načíst z pracovního okna
        </Button>
      )}
      <Button testid="vs-delete" kind="danger" onClick={() => deleteView(s, v.id)}>
        Smazat pohled
      </Button>
    </Group>
  );
}

function changesText(s: Session, v: View): string {
  if (v.locked) return slovo('zamčeno na styl', 'zamčeno na sadu');
  const n = shownDiff(s.model.display, v).length;
  return n ? `${n} proti ${slovo('stylu', 'sadě')}` : slovo('přesně podle stylu', 'přesně podle sady');
}

/** Skupiny uloženého pohledu; pracovní okno podlaží je nemá. */
export function SavedViewGroups({ s, v }: { s: Session; v: View }) {
  if (!v.saved) return null;
  return (
    <>
      <Settings key={`s${v.id}`} s={s} v={v} />
      <Group s={s} k="upravy" icon="overrides" title="Úpravy pohledu" sum={changesText(s, v)}>
        <ViewChanges key={`c${v.id}`} s={s} v={v} />
      </Group>
    </>
  );
}

/** Kde se odemyká pohled zamčený na styl (hlášky); `inside` = „v …“. */
export function unlockPlace(inside = false): string {
  return `${inside ? 'v info boxu' : 'info box'} › Úpravy pohledu`;
}
