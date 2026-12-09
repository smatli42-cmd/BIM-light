// Falešný WebSocket pro testy mostu naživo ve stránce (jsdom WebSocket nemá): most na portu z `bridges`
// odpoví na hello welcome, jinde se spojení nepovede. Žádná síť.
import { parsePageMessage } from '@bim-light/core';

/** Falešný WebSocket: na portu `port` odpoví most welcome, jinde se spojení nepovede. */
export class FakeSocket {
  static bridges = new Set<number>();
  /** Porty, které neodpoví vůbec (zavřený port na Windows hlásí chybu až za sekundy). */
  static silent = new Set<number>();
  /** Složka okna a čas spuštění mostu na portu (welcome); bez záznamu = starší most bez nich. */
  static who = new Map<number, Record<string, unknown>>();
  static last: FakeSocket | null = null;
  /** Poslední spojení na port (most pošle welcome znovu – „volá vás“). */
  static byPort = new Map<number, FakeSocket>();
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readonly sent: string[] = [];
  closed = false;
  constructor(readonly url: string) {
    const port = Number(url.split(':').at(-1));
    FakeSocket.byPort.set(port, this);
    if (FakeSocket.silent.has(port)) return;
    queueMicrotask(() => (FakeSocket.bridges.has(port) ? this.onopen?.() : this.onerror?.()));
    if (FakeSocket.bridges.has(port)) FakeSocket.last = this;
  }
  send(t: string) {
    this.sent.push(t);
    const m = parsePageMessage(t);
    if (m?.type === 'hello') {
      const port = Number(this.url.split(':').at(-1));
      const who = FakeSocket.who.get(port) ?? {};
      queueMicrotask(() =>
        this.receive({ type: 'welcome', protocol: 1, client: 'claude-code', port, ...who }),
      );
    }
  }
  receive(msg: unknown) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    queueMicrotask(() => this.onclose?.());
  }
}
