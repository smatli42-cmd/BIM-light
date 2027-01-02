// Hranice chyb (základ 35d): pád jedné části rozhraní (panel, info box, okno pohledu, 3D, dialog)
// neshodí aplikaci. Na jejím místě se ukáže krátká hláška a „Zkusit znovu“ (vykreslí část znovu).
import { Component, type ComponentChildren } from 'preact';
import { CrashProbe } from './crash-probe.ts';

type Reporter = (part: string, error: unknown) => void;
let reporter: Reporter = (part, error) => console.error(`[část „${part}“]`, error);

/** Kdo se dozví o pádu části (výchozí výpis do konzole; most k AI si přidá zápis pro app_state – M2). */
export function setBoundaryReporter(r: Reporter) {
  reporter = r;
}

/** Záznam kroků se o pádu dozví vždy, i když hlášení převzal most. */
let watcher: (error: unknown) => void = () => undefined;
export const onBoundaryError = (fn: (error: unknown) => void) => void (watcher = fn);

interface Props {
  /** Název části pro hlášku („Info box“, „3D okno“…). */
  name: string;
  /** Dialog nebo plovoucí okno: hláška se ukáže jako plovoucí rámeček. */
  floating?: boolean;
  /** Záchranné stažení projektu přímo v hlášce: část, ve které je jinak jediné (Horní lišta, 05-5). */
  onRescue?: () => void;
  /** Co patří k části a má zůstat vidět i po pádu (hlášky aktivního okna pohledu, K6-4). */
  keep?: ComponentChildren;
  children?: ComponentChildren;
}

interface State {
  error: Error | null;
}

export class Guard extends Component<Props, State> {
  override state: State = { error: null };

  static override getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: unknown) {
    watcher(error);
    reporter(this.props.name, error);
  }

  override render() {
    const { name, floating, onRescue, keep, children } = this.props;
    const { error } = this.state;
    if (!error)
      return (
        <>
          <CrashProbe name={name} />
          {children}
        </>
      );
    return (
      <div
        class={floating ? 'guard-error floating' : 'guard-error'}
        role="alert"
        data-testid="guard-error"
        data-part={name}
        title={error.message}
      >
        <span>Část „{name}“ narazila na chybu, zbytek aplikace běží dál.</span>
        <button data-testid="guard-retry" onClick={() => this.setState({ error: null })}>
          Zkusit znovu
        </button>
        {onRescue && (
          <button data-testid="guard-rescue" onClick={onRescue}>
            Stáhnout projekt (záchrana)
          </button>
        )}
        {keep}
      </div>
    );
  }
}
