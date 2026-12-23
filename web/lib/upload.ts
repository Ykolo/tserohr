/**
 * Envoi d'un fichier vers une URL présignée de R2, avec son avancement.
 *
 * `XMLHttpRequest` plutôt que `fetch` : lui seul dit, dans tous les
 * navigateurs, combien d'octets sont partis. Aucun cookie ne l'accompagne
 * (`withCredentials` est faux par défaut), comme l'exige le CORS du bucket.
 */
import type { FileBody, OnUploadProgress } from '@core/cloud/client';

export function putWithProgress(url: string, body: FileBody, onProgress?: OnUploadProgress): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total);
    };
    // Un corps vide passe en `null` : `Response` refuse un corps sur un 204.
    xhr.onload = () => resolve(new Response(xhr.responseText || null, { status: xhr.status }));
    xhr.onerror = () => reject(new TypeError('envoi interrompu'));
    xhr.onabort = () => reject(new TypeError('envoi annulé'));
    xhr.send(body as XMLHttpRequestBodyInit);
  });
}
