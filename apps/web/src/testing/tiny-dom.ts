// Miniaturní DOM pro testy panelů v Node (repo nemá jsdom): jen to, co potřebuje preact.render a hledání podle
// data-testid. Události se pouštějí ručně: fire(uzel, 'blur').
type Handler = (this: El, e: unknown) => void;

export class El {
  nodeType = 1;
  parentNode: El | null = null;
  childNodes: El[] = [];
  attributes: { name: string; value: string }[] = [];
  style: Record<string, unknown> = { setProperty: () => undefined };
  dataset: Record<string, string> = {};
  handlers = new Map<string, Handler>();
  namespaceURI = 'http://www.w3.org/1999/xhtml';
  data = '';
  private text = '';
  private dirty = false;
  /** Jako v prohlížeči: napsaná hodnota má přednost před defaultValue. */
  get value() {
    return this.text;
  }
  set value(v: string) {
    this.text = v;
    this.dirty = true;
  }
  checked = false;
  disabled = false;
  /** Pole typu number s nečitelným textem (prohlížeč za něj vrací prázdnou hodnotu). */
  badInput = false;
  get validity() {
    return { badInput: this.badInput };
  }
  className = '';
  offsetWidth = 240;
  onclick = null;
  onblur = null;
  onkeydown = null;
  onchange = null;
  oninput = null;
  constructor(readonly localName: string) {}
  get nodeName() {
    return this.localName.toUpperCase();
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get nextSibling(): El | null {
    const c = this.parentNode?.childNodes ?? [];
    return c[c.indexOf(this) + 1] ?? null;
  }
  get ownerDocument() {
    return document;
  }
  contains(n: El | null): boolean {
    for (let x = n; x; x = x.parentNode) if (x === this) return true;
    return false;
  }
  insertBefore(n: El, ref: El | null) {
    n.parentNode?.removeChild(n);
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n: El) {
    return this.insertBefore(n, null);
  }
  removeChild(n: El) {
    this.childNodes = this.childNodes.filter((c) => c !== n);
    n.parentNode = null;
    return n;
  }
  remove() {
    this.parentNode?.removeChild(this);
  }
  getAttribute(k: string) {
    return this.attributes.find((a) => a.name === k)?.value ?? null;
  }
  setAttribute(k: string, v: unknown) {
    this.removeAttribute(k);
    this.attributes.push({ name: k, value: String(v) });
    if (k === 'value') this.value = String(v);
  }
  removeAttribute(k: string) {
    this.attributes = this.attributes.filter((a) => a.name !== k);
  }
  set defaultValue(v: string) {
    if (!this.dirty) this.text = v;
  }
  get defaultValue() {
    return this.text;
  }
  focus() {}
  select() {}
  setSelectionRange() {}
  addEventListener(t: string, h: Handler) {
    this.handlers.set(t, h);
  }
  removeEventListener(t: string) {
    this.handlers.delete(t);
  }
  querySelector() {
    return null;
  }
  getContext() {
    return null;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 240, height: 100, right: 240, bottom: 100 };
  }
}

export function installDom() {
  const text = (t: unknown) => Object.assign(new El('#text'), { nodeType: 3, data: String(t) });
  const doc = {
    createElement: (n: string) => new El(n),
    createElementNS: (_: string, n: string) => new El(n),
    createTextNode: text,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    documentElement: new El('html'),
    body: new El('body'),
    activeElement: null,
  };
  const none = class {
    observe() {}
    disconnect() {}
  };
  const requestAnimationFrame = (run: () => void) => setTimeout(run, 0);
  const cancelAnimationFrame = clearTimeout;
  Object.assign(globalThis, {
    document: doc,
    ResizeObserver: none,
    requestAnimationFrame,
    cancelAnimationFrame,
  });
}

/** První uzel s data-testid. */
export function byId(root: El, id: string): El {
  const go = (n: El): El | null => {
    if (n.getAttribute('data-testid') === id) return n;
    for (const c of n.childNodes) {
      const r = go(c);
      if (r) return r;
    }
    return null;
  };
  const r = go(root);
  if (!r) throw new Error(`v panelu není ${id}`);
  return r;
}

export function ids(root: El): string[] {
  const own = root.getAttribute('data-testid');
  return [...(own ? [own] : []), ...root.childNodes.flatMap(ids)];
}

/** Událost na uzlu; v poli se vyvolá jen, když je uzel pořád na stránce. */
export function fire(n: El, type: string, extra: Record<string, unknown> = {}) {
  const e = {
    type,
    currentTarget: n,
    target: n,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
    ...extra,
  };
  n.handlers.get(type)?.call(n, e);
}

/** Hodnota, která v testu musí být (jinak test spadne srozumitelně). */
export function must<T>(x: T | null | undefined): T {
  if (x === null || x === undefined) throw new Error('V testu chybí očekávaná hodnota');
  return x;
}
