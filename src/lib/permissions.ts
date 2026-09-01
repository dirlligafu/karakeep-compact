/**
 * Accès réseau au serveur Karakeep.
 *
 * En MV3, une extension ne peut faire de requête cross-origin que vers les origines
 * qu'elle a déclarées. Comme l'URL du serveur n'est connue qu'à la configuration, on
 * ne peut pas la mettre en dur dans le manifest : on y déclare toutes les origines en
 * permission *optionnelle*, et on ne demande à l'utilisateur que la seule origine de
 * son serveur, au moment où il la saisit.
 *
 * Sans ça, l'extension dépend uniquement des en-têtes CORS renvoyés par Karakeep —
 * ça marche aujourd'hui, mais rien ne le garantit demain.
 */

/** Motif de permission Chrome pour une URL de serveur : https://exemple.com/* */
function originPattern(serverUrl: string): string {
  return `${new URL(serverUrl).origin}/*`
}

/** L'utilisateur a-t-il déjà accordé l'accès à ce serveur ? */
export async function hasServerPermission(serverUrl: string): Promise<boolean> {
  if (!serverUrl) return false
  try {
    return await chrome.permissions.contains({ origins: [originPattern(serverUrl)] })
  } catch {
    return false // URL invalide
  }
}

/**
 * Demande l'accès à ce serveur.
 * À appeler depuis un geste utilisateur (clic, submit) : Chrome refuse sinon.
 */
export async function requestServerPermission(serverUrl: string): Promise<boolean> {
  try {
    return await chrome.permissions.request({ origins: [originPattern(serverUrl)] })
  } catch {
    return false
  }
}
