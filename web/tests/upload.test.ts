/** L'envoi suivi vers R2, contre un `XMLHttpRequest` simulé. */
import { afterEach, expect, test } from 'bun:test';

import { putWithProgress } from '../lib/upload';

const original = globalThis.XMLHttpRequest;
afterEach(() => { globalThis.XMLHttpRequest = original; });

/** Installe un `XMLHttpRequest` dont `send` joue le scénario `play`. */
function fakeXhr(play: (xhr: any) => void) {
  globalThis.XMLHttpRequest = class {
    upload: Record<string, unknown> = {};
    status = 0;
    responseText = '';
    open() {}
    send() { play(this); }
  } as unknown as typeof XMLHttpRequest;
}

test('signale l’avancement et rend la réponse', async () => {
  fakeXhr((xhr) => {
    xhr.upload.onprogress({ lengthComputable: true, loaded: 1, total: 4 });
    xhr.upload.onprogress({ lengthComputable: false, loaded: 2, total: 0 });
    xhr.upload.onprogress({ lengthComputable: true, loaded: 4, total: 4 });
    xhr.status = 200;
    xhr.onload();
  });
  const ratios: number[] = [];
  const res = await putWithProgress('https://r2.test/x', new Uint8Array(4), (r) => ratios.push(r));
  expect(res.ok).toBe(true);
  expect(ratios).toEqual([0.25, 1]);
});

test('un refus de R2 garde son statut', async () => {
  fakeXhr((xhr) => { xhr.status = 403; xhr.responseText = '<Error/>'; xhr.onload(); });
  expect((await putWithProgress('https://r2.test/x', new Uint8Array(1))).status).toBe(403);
});

test('une coupure réseau rejette', async () => {
  fakeXhr((xhr) => xhr.onerror());
  expect(putWithProgress('https://r2.test/x', new Uint8Array(1))).rejects.toThrow('envoi interrompu');
});
