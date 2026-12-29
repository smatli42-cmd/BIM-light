// Soubor projektu v prohlížeči (docs/STAV-ukladani.md 23, 29): co se stane, když zápis selže. Okna systému a soubory
// jsou falešné, chyby mají stejná jména jako v Chrome.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserFiles, type BrowserFileRef, type Handle } from './files-browser.ts';

/** Soubor na falešném disku; `fail` = chyba dalšího zápisu, `gone` = soubor ani složka nejsou. */
class FakeFile implements Handle {
  fail: string | undefined;
  gone = false;
  locked = false;
  constructor(
    readonly name: string,
    public text: string,
  ) {}
  async getFile() {
    if (this.gone) throw new DOMException('not found', 'NotFoundError');
    const { text, locked } = this;
    const read = async () => {
      if (locked) throw new DOMException('could not be read', 'NotReadableError');
      return text;
    };
    return { lastModified: 1000, size: text.length, text: read } as unknown as File;
  }
  async isSameEntry(o: Handle): Promise<boolean> {
    return o === this;
  }
  async createWritable() {
    if (this.gone) throw new DOMException('not found', 'NotFoundError');
    let next = '';
    return {
      write: async (t: string) => {
        const { fail } = this;
        this.fail = undefined;
        if (fail) throw new DOMException('failed', fail);
        next = t;
      },
      close: async () => void (this.text = next),
      abort: async () => undefined,
    };
  }
}

let file: FakeFile;
const ref = (): BrowserFileRef => ({ name: file.name, writable: true, handle: file });
const none = async () => undefined;

beforeEach(() => {
  file = new FakeFile('Dům.bim', 'původní práce');
  vi.stubGlobal('window', {
    showOpenFilePicker: async () => [file],
    // Chrome vybraný soubor vyprázdní hned při potvrzení „nahradit“.
    showSaveFilePicker: async () => ((file.text = ''), file),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('STAV-ukladani 23 / soubor v prohlížeči', () => {
  it('Uložit jako přes otevřený soubor: když zápis selže (plný disk), vrátí se původní obsah', async () => {
    file.fail = 'QuotaExceededError';
    await expect(browserFiles.saveAs('Dům.bim', 'nová práce', none, ref())).rejects.toThrow(
      'na disku není dost místa',
    );
    expect(file.text).toBe('původní práce');
  });

  it('Uložit jako přes otevřený soubor: když přepsání zastaví záloha, vrátí se původní obsah', async () => {
    const stop = async () => Promise.reject(new Error('záloha selhala'));
    await expect(browserFiles.saveAs('Dům.bim', 'nová práce', stop, ref())).rejects.toThrow('záloha selhala');
    expect(file.text).toBe('původní práce');
  });

  it.each([
    ['QuotaExceededError', 'na disku není dost místa'],
    ['NoModificationAllowedError', 'do souboru Dům.bim nejde zapisovat'],
  ])('Uložit řekne česky, proč to nejde (%s), a soubor zůstane', async (name, text) => {
    file.fail = name;
    await expect(browserFiles.save(ref(), 'nová práce')).rejects.toThrow(text);
    expect(file.text).toBe('původní práce');
  });

  it('odpojený disk a soubor, který drží jiný program, se poznají', async () => {
    file.locked = true;
    await expect(browserFiles.read(ref())).rejects.toThrow('soubor Dům.bim teď nejde přečíst');
    await expect(browserFiles.open()).rejects.toThrow('soubor Dům.bim teď nejde přečíst');
    file.gone = true;
    expect(await browserFiles.read(ref())).toBeUndefined();
    await expect(browserFiles.save(ref(), 'nová práce')).rejects.toThrow(/na disku není.*Zkus Uložit jako/);
  });
});
