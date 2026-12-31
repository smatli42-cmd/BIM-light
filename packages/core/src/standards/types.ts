// Převzít nastavení z projektu nebo šablony (návrh šablon a pohledů 5, etapa SP4): parametry a zpráva o tom,
// co se stane s každou položkou. Náhled (dotaz) i příkaz počítá tatáž funkce, takže náhled je přesný.
import type { CollisionMode } from '../clipboard/definitions.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export type { CollisionMode } from '../clipboard/definitions.ts';

/** Zdroj: šablona (má trvalé id a verzi) nebo jiný projekt. */
export interface StandardsSource {
  readonly kind: 'template' | 'project';
  readonly id: string;
  readonly name: string;
  readonly version?: number;
  readonly model: Model;
}

/** Výběr: část → true (vše) nebo seznam id / názvů položek. Bez výběru = všechny části. */
export type StandardsSelection = Readonly<Record<string, true | readonly string[]>>;

export interface StandardsOptions {
  readonly parts?: StandardsSelection;
  /** Režim pro všechny části; chybí = výchozí podle části (přepsat, knihovny a typy jen nové). */
  readonly mode?: CollisionMode;
  /** Režim jen pro vyjmenované části (má přednost před `mode`). */
  readonly modes?: Readonly<Record<string, CollisionMode>>;
}

/**
 * add = přibude, overwrite = přepíše položku projektu (id zůstane), rename = přibude jako „Název (2)“,
 * same = projekt ji už má se stejným obsahem, skip = projekt má pod stejným názvem jiný obsah a ponechá si ho.
 */
export type StandardsAction = 'add' | 'overwrite' | 'rename' | 'same' | 'skip';

/**
 * Stav položky zdroje proti projektu: new = v projektu není, same = stejný obsah, differs = jiný obsah.
 * U šablony projektu navíc podle otisků z posledního převzetí: template-changed = změnila se jen šablona,
 * project-changed = jen projekt, both-changed = obě strany, removed = v projektu smazaná nebo přejmenovaná.
 */
export type StandardsState =
  'new' | 'same' | 'differs' | 'template-changed' | 'project-changed' | 'both-changed' | 'removed';

export interface StandardsItem {
  /** Klíč části („styles“, „wallTypes“, „globals“). */
  readonly part: string;
  /** Id položky ve zdroji (u obecných nastavení klíč, např. „penTable“). */
  readonly id: Id;
  readonly name: string;
  readonly action: StandardsAction;
  readonly state: StandardsState;
  /** Název v projektu po převzetí. */
  readonly as: string;
  /** Id položky v projektu (přepsané, použité nebo nové). */
  readonly targetId: Id;
  /** Položku si vyžádala jiná vybraná položka (styl → kombinace vrstev, typ → materiál). */
  readonly dependency: boolean;
  /** Kolik prvků používá položku projektu, kterou by přepsání změnilo (typy, skladby, materiály). */
  readonly elements?: number;
  /** Kolik pohledů používá styl, který by přepsání změnilo. */
  readonly views?: number;
  /** Kolik výkresů má razítko nebo složku, kterou by přepsání změnilo. */
  readonly sheets?: number;
}

export interface StandardsSkipped {
  readonly part: string;
  readonly name: string;
  readonly reason: string;
}

export interface StandardsReport {
  readonly source: Omit<StandardsSource, 'model'>;
  readonly items: readonly StandardsItem[];
  /** Co se nepřevzalo a proč (pohled k podlaží, které v projektu není). */
  readonly skipped: readonly StandardsSkipped[];
  readonly counts: Readonly<Record<StandardsAction, number>>;
  /** Prvky, které změní přepsané typy, skladby a materiály; prvek dotčený víckrát (typ i skladba) jednou. */
  readonly elementsChanged: number;
  /** Pohledy, které změní přepsané styly. */
  readonly viewsChanged: number;
  /** Výkresy, které změní přepsaná razítka a složky výkresů. */
  readonly sheetsChanged: number;
}
