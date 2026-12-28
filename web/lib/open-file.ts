/**
 * Remettre le fichier fusionné à une app de l'appareil, depuis le navigateur.
 *
 * Un site ne peut ni viser une app précise ni savoir si elle est installée :
 * le menu de partage du système est le seul passage, et c'est l'utilisateur
 * qui y choisit JW Library, si elle y figure.
 */

/** Vrai si le navigateur dit savoir partager ce fichier. */
export function canShareFile(file: File): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * - `shared` : le fichier a été remis au système, sans qu'on sache à quelle app ;
 * - `cancelled` : le menu a été refermé ;
 * - `refused` : le navigateur ne veut pas de ce fichier, il reste à le télécharger.
 */
export type OpenOutcome =
  | { state: 'shared' }
  | { state: 'cancelled' }
  | { state: 'refused'; cause: unknown };

/**
 * Ouvre le menu de partage sur ce fichier. `canShare` ne suffit pas à le
 * garantir : un navigateur peut répondre oui, puis refuser le type de fichier
 * au moment de `share`. D'où `refused`, qui n'est pas une erreur à afficher.
 */
export async function openFile(file: File): Promise<OpenOutcome> {
  try {
    // Le fichier seul : un titre arriverait en plus, comme un texte à part,
    // dans certaines apps.
    await navigator.share({ files: [file] });
    return { state: 'shared' };
  } catch (cause) {
    if ((cause as Error)?.name === 'AbortError') return { state: 'cancelled' };
    return { state: 'refused', cause };
  }
}
