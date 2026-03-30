export class UnauthorizedError extends Error {
  constructor() { super('Unauthorized') }
}

export interface KList {
  id: string
  name: string
  description: string
  icon: string
  parentId: string | null
  type: string
  public: boolean
  hasCollaborators: boolean
  userRole: string
}

export interface KListNode extends KList {
  children: KListNode[]
}

export interface KTag {
  id: string
  name: string
  numBookmarks: number
}


export interface KBookmarkContent {
  type: string
  url?: string
  title?: string
  description?: string
  favicon?: string
  screenshotAssetId?: string
  imageUrl?: string
  imageAssetId?: string
}

export interface KBookmark {
  id: string
  title?: string
  note?: string
  favourited?: boolean
  archived?: boolean
  createdAt: string
  tags: { id: string; name: string }[]
  content: KBookmarkContent
}

export async function fetchTags(serverUrl: string, apiKey: string): Promise<KTag[]> {
  const res = await fetch(`${serverUrl}/api/v1/tags`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
  const data = await res.json() as { tags: KTag[] }
  return data.tags
}

export async function fetchLists(serverUrl: string, apiKey: string): Promise<KList[]> {
  const res = await fetch(`${serverUrl}/api/v1/lists`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
  const data = await res.json() as { lists: KList[] }
  return data.lists
}

export async function fetchBookmarks(
  serverUrl: string,
  apiKey: string,
  listId: string | null,
  cursor?: string,
  query?: string
): Promise<{ bookmarks: KBookmark[]; nextCursor: string | null }> {
  const params = new URLSearchParams()
  if (cursor) params.set('cursor', cursor)
  let base: string
  if (query) {
    const json: Record<string, unknown> = { text: query, sortOrder: 'relevance', direction: 'forward' }
    if (cursor) json.cursor = cursor
    const input = encodeURIComponent(JSON.stringify({ '0': { json } }))
    const res = await fetch(
      `${serverUrl}/api/trpc/bookmarks.searchBookmarks?batch=1&input=${input}`,
      { headers: { Authorization: `Bearer ${apiKey}` } }
    )
    if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
    const data = await res.json() as [{ result: { data: { json: { bookmarks: KBookmark[]; nextCursor: string | null } } } }]
    return data[0].result.data.json
  }

  if (listId === '__favourites__') {
    base = `${serverUrl}/api/v1/bookmarks`
    params.set('favourited', 'true')
  } else if (listId === '__archived__') {
    base = `${serverUrl}/api/v1/bookmarks`
    params.set('archived', 'true')
  } else if (listId?.startsWith('__tag__')) {
    const tagId = listId.slice(7)
    base = `${serverUrl}/api/v1/tags/${tagId}/bookmarks`
  } else if (listId) {
    base = `${serverUrl}/api/v1/lists/${listId}/bookmarks`
  } else {
    base = `${serverUrl}/api/v1/bookmarks`
  }
  const res = await fetch(`${base}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
  const data = await res.json() as { bookmarks: KBookmark[]; nextCursor: string | null }
  return data
}

export async function fetchListStats(
  serverUrl: string,
  apiKey: string
): Promise<Map<string, number>> {
  try {
    const res = await fetch(
      `${serverUrl}/api/trpc/lists.stats?batch=1&input=${encodeURIComponent('{"0":{"json":null}}')}`,
      { headers: { Authorization: `Bearer ${apiKey}` } }
    )
    if (!res.ok) return new Map()
    const data = await res.json() as [{ result: { data: { json: { stats: [string, number][] } } } }]
    return new Map(data[0].result.data.json.stats)
  } catch {
    return new Map()
  }
}

export async function patchList(
  serverUrl: string,
  apiKey: string,
  id: string,
  patch: { name?: string; icon?: string; description?: string; parentId?: string | null }
): Promise<void> {
  const res = await fetch(`${serverUrl}/api/v1/lists/${id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
}

export async function deleteList(serverUrl: string, apiKey: string, id: string): Promise<void> {
  const res = await fetch(`${serverUrl}/api/v1/lists/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
}

export async function createList(
  serverUrl: string,
  apiKey: string,
  name: string,
  icon: string,
  parentId?: string
): Promise<KList> {
  const body: Record<string, unknown> = { name, icon }
  if (parentId) body.parentId = parentId
  const res = await fetch(`${serverUrl}/api/v1/lists`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
  return res.json() as Promise<KList>
}

export async function patchBookmark(
  serverUrl: string,
  apiKey: string,
  id: string,
  patch: { title?: string; url?: string; note?: string; favourited?: boolean; archived?: boolean }
): Promise<KBookmark> {
  const res = await fetch(`${serverUrl}/api/v1/bookmarks/${id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
  return res.json() as Promise<KBookmark>
}

export async function deleteBookmark(serverUrl: string, apiKey: string, id: string): Promise<void> {
  const res = await fetch(`${serverUrl}/api/v1/bookmarks/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
}

export async function addBookmarkToList(serverUrl: string, apiKey: string, listId: string, bookmarkId: string): Promise<void> {
  const res = await fetch(`${serverUrl}/api/v1/lists/${listId}/bookmarks/${bookmarkId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
}

export async function removeBookmarkFromList(serverUrl: string, apiKey: string, listId: string, bookmarkId: string): Promise<void> {
  const res = await fetch(`${serverUrl}/api/v1/lists/${listId}/bookmarks/${bookmarkId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status === 401) throw new UnauthorizedError()
  if (!res.ok) throw new Error(`${res.status}`)
}

export function findNode(nodes: KListNode[], id: string): KListNode | null {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findNode(node.children, id)
    if (found) return found
  }
  return null
}

export function buildTree(lists: KList[]): KListNode[] {
  const map = new Map<string, KListNode>()
  for (const l of lists) map.set(l.id, { ...l, children: [] })

  const roots: KListNode[] = []
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const sort = (nodes: KListNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name))
    nodes.forEach((n) => sort(n.children))
  }
  sort(roots)
  return roots
}
