// Sekce Výběr a zobrazení a tlačítko Seskupit (maketa panelu trámů, část 1): totéž co dnešní Výběr
// (GroupInfo.tsx) a Zobrazení v okně (TempSection.tsx) – dočasné skrytí, izolování a trvalé skrytí v pohledu.
import { wholeKind } from '@bim-light/core';
import { groupActionLabel } from '../../session/assembly-group.ts';
import { groupName, innerGroup } from '../../session/group-inner.ts';
import { groupUi, selectedIds, startGroup } from '../../session/groups.ts';
import {
  hiddenIn,
  hideInSet,
  hideInView,
  saveHiddenToSet,
  setHidden,
  unhideInView,
} from '../../session/hidden.ts';
import { HiddenCategoryList, HideCategoryButton } from '../infobox/HideCategory.tsx';
import { SetHiddenList } from '../infobox/SetHidden.tsx';
import type { Session } from '../../session/session.ts';
import {
  activeViewId,
  hideSelection,
  isolateSelection,
  resetTemporary,
  temporaryLabel,
  temporaryOf,
} from '../../session/temporary.ts';
import { Btn } from '../field-picture/parts.tsx';

export function GroupBtn({ s, wide }: { s: Session; wide?: boolean }) {
  const within = groupUi(s).edit?.groupId;
  const ids = selectedIds(s);
  return (
    <Btn
      testid="group-do"
      kind={wide ? 'wide apart' : ''}
      title={wholeKind(s.model, ids, within).reason}
      onClick={() => startGroup(s)}
    >
      {groupActionLabel(s.model, ids, within)} <kbd>Ctrl+G</kbd>
    </Btn>
  );
}

export function ViewSection({ s, single }: { s: Session; single: boolean }) {
  const viewId = activeViewId(s);
  const temp = temporaryOf(s, viewId);
  const hidden = hiddenIn(s, viewId).length;
  const set = setHidden(s);
  return (
    <>
      {single && <GroupBtn s={s} wide />}
      {temp && <p class="fp-note">{temporaryLabel(temp)}</p>}
      {hidden > 0 && <p class="fp-note">Skryto v pohledu: {hidden}</p>}
      <div class="fp-buttons" data-testid="temp-buttons">
        <Btn testid="temp-hide" title="Vybrané dočasně skrýt v okně – Alt+H" onClick={() => hideSelection(s)}>
          Skrýt
        </Btn>
        <Btn
          testid="temp-isolate"
          title="V okně ukázat jen vybrané – Alt+I"
          onClick={() => isolateSelection(s)}
        >
          Izolovat
        </Btn>
        <Btn
          testid="view-hide"
          title="Vybrané skrýt v tomto pohledu (pohled si to pamatuje)"
          onClick={() => hideInView(s, viewId)}
        >
          Skrýt v pohledu
        </Btn>
        {set && (
          <Btn
            testid="set-hide"
            title={`Vybrané skrýt ve všech pohledech se sadou ${set.name}, i v nových`}
            onClick={() => hideInSet(s)}
          >
            Skrýt v sadě
          </Btn>
        )}
        <HideCategoryButton s={s} class="fp-btn" />
        {hidden > 0 && (
          <Btn
            testid="view-unhide-all"
            title="Odkrýt prvky skryté v pohledu"
            onClick={() => unhideInView(s, viewId)}
          >
            Odkrýt vše
          </Btn>
        )}
        {hidden > 0 && set && (
          <Btn
            testid="hidden-to-set"
            title={`Skryje je sada ${set.name} ve všech svých pohledech; v jiné sadě budou vidět`}
            onClick={() => saveHiddenToSet(s, viewId)}
          >
            Uložit do sady
          </Btn>
        )}
        {temp && (
          <Btn testid="temp-show-all" title="Zrušit dočasné skrytí – Alt+R" onClick={() => resetTemporary(s)}>
            Zobrazit vše
          </Btn>
        )}
      </div>
      <SetHiddenList s={s} />
      <HiddenCategoryList s={s} />
    </>
  );
}

export function viewSummary(s: Session, count: number): string {
  const temp = temporaryOf(s, activeViewId(s));
  const group = innerGroup(s);
  const seen = temp ? 'dočasné zobrazení' : count > 1 ? 'viditelné' : 'viditelný';
  return `${seen} · ${group ? `skupina ${groupName(s, group)}` : 'bez skupiny'}`;
}
