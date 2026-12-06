interface CacheEntry<T> {
  expiresAt: number
  promise: Promise<T>
}

const requestCache = new Map<string, CacheEntry<unknown>>()

/** Reuse in-flight GET requests and their result for a short period. */
export function cachedRequest<T>(
  key: string,
  request: () => Promise<T>,
  ttlMs = 30_000,
): Promise<T> {
  const cached = requestCache.get(key) as CacheEntry<T> | undefined
  if (cached && cached.expiresAt > Date.now()) return cached.promise

  const promise = request().catch((error) => {
    const current = requestCache.get(key)
    if (current?.promise === promise) requestCache.delete(key)
    throw error
  })

  requestCache.set(key, { expiresAt: Date.now() + ttlMs, promise })
  return promise
}

export function invalidateRequestCache(prefix?: string) {
  if (!prefix) {
    requestCache.clear()
    return
  }

  for (const key of requestCache.keys()) {
    if (key.startsWith(prefix)) requestCache.delete(key)
  }
}
