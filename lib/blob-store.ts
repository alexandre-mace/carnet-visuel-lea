import { del, head, list, put } from "@vercel/blob"
import { randomUUID } from "node:crypto"
import { detectImageType } from "@/lib/image-upload"
import type { Photo } from "@/lib/photos"

// Une liste n'est jamais réécrite : chaque changement en crée une nouvelle, numérotée. Le CDN de
// Blob garde un fichier au moins une minute, un fichier réécrit y reste donc lisible dans son
// ancienne version, et le changement suivant effacerait le précédent.
const LISTS_PREFIX = "photos/lists/"
const LEGACY_LIST = "photos/photos.json"
const KEPT_LISTS = 5
const MAX_ATTEMPTS = 5

type StoredList = { pathname: string; url: string }

const listPathname = (version: number) => `${LISTS_PREFIX}${String(version).padStart(8, "0")}.json`
const listVersion = ({ pathname }: StoredList) => Number.parseInt(pathname.slice(LISTS_PREFIX.length), 10)

// De la plus récente à la plus ancienne.
async function findLists(): Promise<StoredList[]> {
  const { blobs } = await list({ prefix: LISTS_PREFIX, token: process.env.BLOB_READ_WRITE_TOKEN })
  return blobs.sort((a, b) => listVersion(b) - listVersion(a))
}

async function findLegacyList(): Promise<StoredList | undefined> {
  const { blobs } = await list({ prefix: LEGACY_LIST, token: process.env.BLOB_READ_WRITE_TOKEN })
  return blobs.find((b) => b.pathname === LEGACY_LIST)
}

async function readList(latest: StoredList | undefined): Promise<Photo[] | null> {
  const entry = latest ?? (await findLegacyList())
  if (!entry) return null
  const res = await fetch(entry.url, { cache: "no-store" })
  if (!res.ok) throw new Error(`Liste des photos illisible (${res.status})`)
  const data = (await res.json()) as { photos: Photo[] } | Photo[]
  const photos = Array.isArray(data) ? data : data.photos
  if (!Array.isArray(photos)) throw new Error("Liste des photos illisible (format)")
  return photos
}

// `null` : aucune liste enregistrée. Une panne lève une erreur : confondue avec une liste
// vide, elle ferait réécrire le stockage sans les photos existantes.
export async function readPhotos(): Promise<Photo[] | null> {
  const [latest] = await findLists()
  return readList(latest)
}

// Pour l'affichage seulement : une panne y vaut une liste absente.
export async function getPhotosFromBlob(): Promise<Photo[] | null> {
  try {
    return await readPhotos()
  } catch {
    return null
  }
}

// `change` peut être rappelée : Blob refuse un numéro déjà pris, et un changement arrivé entre la
// lecture et l'écriture fait repartir de la nouvelle liste au lieu de l'effacer.
export async function updatePhotos(change: (photos: Photo[] | null) => Photo[]) {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) {
    throw new Error("BLOB_READ_WRITE_TOKEN non configuré – ajoutez-le à vos variables d'environnement")
  }
  for (let attempt = 1; ; attempt++) {
    const lists = await findLists()
    const photos = change(await readList(lists[0]))
    const pathname = listPathname(lists[0] ? listVersion(lists[0]) + 1 : 1)
    try {
      await put(pathname, JSON.stringify({ photos }), {
        access: "public",
        contentType: "application/json",
        allowOverwrite: false,
        token,
      })
    } catch (error) {
      const taken = await head(pathname, { token }).then(() => true, () => false)
      if (!taken || attempt === MAX_ATTEMPTS) throw error
      await new Promise((resolve) => setTimeout(resolve, attempt * 200))
      continue
    }
    await deleteFromBlob(lists.slice(KEPT_LISTS - 1).map((l) => l.url))
    return
  }
}

async function deleteFromBlob(urls: string[]) {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token || urls.length === 0) return
  try {
    await del(urls, { token })
  } catch {
    // best-effort cleanup
  }
}

export const deleteImageFromBlob = (url: string) => deleteFromBlob([url])

export async function uploadImageToBlob(file: File) {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) {
    throw new Error("BLOB_READ_WRITE_TOKEN non configuré – ajoutez-le à vos variables d'environnement")
  }
  const contentType = detectImageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()))
  if (!contentType) {
    throw new Error("Format non supporté (JPEG, PNG ou WebP)")
  }
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[contentType]
  const key = `photos/images/${randomUUID()}.${ext}`
  const res = await put(key, file, { access: "public", contentType, token })
  return res.url
}
