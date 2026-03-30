/**
 * Appels tRPC pour l'authentification — via fetch plain, sans client tRPC.
 * Format : POST /api/trpc/{proc}?batch=1 avec body {"0":{"json":{...}}}
 * Réponse  : [{"result":{"data":{"json":{...}}}}] ou [{"error":{...}}]
 */

async function trpcMutate<T>(
  serverUrl: string,
  proc: string,
  input: unknown,
  apiKey?: string
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  const res = await fetch(`${serverUrl}/api/trpc/${proc}?batch=1`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ '0': { json: input } }),
  })
  const data = (await res.json()) as [
    { result?: { data: { json: T } }; error?: { json: { message: string } } },
  ]
  if (data[0].error) throw new Error(data[0].error.json.message)
  return data[0].result!.data.json
}

async function trpcQuery<T>(
  serverUrl: string,
  proc: string,
  input: unknown,
  apiKey: string
): Promise<T> {
  const res = await fetch(
    `${serverUrl}/api/trpc/${proc}?batch=1&input=${encodeURIComponent(JSON.stringify({ '0': { json: input } }))}`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  )
  const data = (await res.json()) as [
    { result?: { data: { json: T } }; error?: { json: { message: string } } },
  ]
  if (data[0].error) throw new Error(data[0].error.json.message)
  return data[0].result!.data.json
}

// ─── API publique ─────────────────────────────────────────────────────────────

export interface ExchangeResult {
  key: string
  id: string
}

/**
 * Login email + mot de passe.
 * Crée une clé API nommée sur le serveur et la retourne.
 */
export async function apiKeyExchange(
  serverUrl: string,
  email: string,
  password: string
): Promise<ExchangeResult> {
  const randStr = (Math.random() + 1).toString(36).substring(5)
  return trpcMutate(serverUrl, 'apiKeys.exchange', {
    email,
    password,
    keyName: `Karakeep Compact (${randStr})`,
  })
}

/**
 * Valide qu'une clé API existante est correcte.
 * Lève une erreur si la clé est invalide.
 */
export async function apiKeyValidate(serverUrl: string, apiKey: string): Promise<void> {
  await trpcMutate(serverUrl, 'apiKeys.validate', { apiKey })
}

/**
 * Révoque une clé API sur le serveur (logout propre).
 * @param id — l'apiKeyId stocké lors du login
 */
export async function apiKeyRevoke(
  serverUrl: string,
  apiKey: string,
  id: string
): Promise<void> {
  await trpcMutate(serverUrl, 'apiKeys.revoke', { id }, apiKey)
}

/**
 * Retourne les infos de l'utilisateur connecté.
 */
export async function whoami(
  serverUrl: string,
  apiKey: string
): Promise<{ email: string }> {
  return trpcQuery(serverUrl, 'users.whoami', null, apiKey)
}
