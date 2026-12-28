/** L'ouverture par le menu de partage, contre un `navigator` simulé. */
import { afterEach, expect, test } from 'bun:test';

import { canShareFile, openFile } from '../lib/open-file';

const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')!;
afterEach(() => { Object.defineProperty(globalThis, 'navigator', original); });

function fakeNavigator(value: object) {
  Object.defineProperty(globalThis, 'navigator', { value, configurable: true });
}

const file = new File(['x'], 'Fusion.jwlibrary', { type: 'application/octet-stream' });
const rejecting = (name: string) => ({ share: async () => { throw new DOMException('refus', name); } });

test('sans API de partage, le fichier n’est pas partageable', () => {
  fakeNavigator({});
  expect(canShareFile(file)).toBe(false);
  fakeNavigator({ canShare: () => { throw new TypeError('non'); } });
  expect(canShareFile(file)).toBe(false);
});

test('ne remet que le fichier au système', async () => {
  let given: unknown;
  fakeNavigator({ share: async (data: unknown) => { given = data; } });
  expect(await openFile(file)).toEqual({ state: 'shared' });
  expect(given).toEqual({ files: [file] });
});

test('distingue le menu refermé du fichier refusé', async () => {
  fakeNavigator(rejecting('AbortError'));
  expect((await openFile(file)).state).toBe('cancelled');
  fakeNavigator(rejecting('NotAllowedError'));
  expect((await openFile(file)).state).toBe('refused');
});
