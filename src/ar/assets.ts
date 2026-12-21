// Share Blob data with workers, creating URLs within each worker's own origin.
export type AssetMap = Record<string, Blob>
export const embedded = (globalThis as typeof globalThis & { webshiftAssets?: AssetMap }).webshiftAssets
const urls = new WeakMap<Blob, string>()

export function asset(path: string, files = embedded, base = document.baseURI) {
  if (!files) return new URL(path, base).href
  const blob = files[path]
  if (!urls.has(blob)) urls.set(blob, URL.createObjectURL(blob))
  return urls.get(blob)!
}
