import { del, list, put } from "@vercel/blob"
import { randomUUID } from "node:crypto"
import { detectImageType } from "@/lib/image-upload"
import type { Photo } from "@/lib/photos"

const JSON_KEY = "photos/photos.json"

// Local, per-instance hot cache to mitigate eventual consistency of Blob/CDN.
let localPhotosCache: { photos: Photo[]; ts: number } | null = null

export function setLocalPhotosCache(photos: Photo[]) {
  localPhotosCache = { photos, ts: Date.now() }
}

// `null` : aucune liste enregistrée. Une panne lève une erreur : confondue avec une liste
// vide, elle ferait réécrire le stockage sans les photos existantes.
export async function readPhotos(): Promise<Photo[] | null> {
  // Serve from recent local cache first (useful right after writes)
  if (localPhotosCache && Date.now() - localPhotosCache.ts < 60_000) {
    return localPhotosCache.photos
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN
  const { blobs } = await list({ prefix: JSON_KEY, token })
  const entry = blobs.find((b) => b.pathname === JSON_KEY)
  if (!entry) return null
  const base = entry.downloadUrl || entry.url
  const url = `${base}${base.includes("?") ? "&" : "?"}v=${Date.now()}`
  const res = await fetch(url, {
    cache: "no-store",
    headers: { "cache-control": "no-cache" } satisfies HeadersInit,
  })
  if (!res.ok) throw new Error(`Liste des photos illisible (${res.status})`)
  const data = (await res.json()) as { photos: Photo[] } | Photo[]
  const photos = Array.isArray(data) ? data : data.photos
  if (!Array.isArray(photos)) throw new Error("Liste des photos illisible (format)")
  return photos
}

// Pour l'affichage seulement : une panne y vaut une liste absente.
export async function getPhotosFromBlob(): Promise<Photo[] | null> {
  try {
    return await readPhotos()
  } catch {
    return null
  }
}

export async function savePhotosToBlob(photos: Photo[]) {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) {
    throw new Error("BLOB_READ_WRITE_TOKEN non configuré – ajoutez-le à vos variables d'environnement")
  }
  await put(JSON_KEY, JSON.stringify({ photos }), {
    access: "public",
    contentType: "application/json",
    // La liste est réécrite à chaque changement : sans cet accord, Blob refuse le deuxième envoi.
    allowOverwrite: true,
    // Le minimum accepté : une autre instance peut donc lire l'ancienne liste pendant une minute.
    cacheControlMaxAge: 60,
    token,
  })
}

export async function deleteImageFromBlob(url: string) {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) return
  try {
    await del(url, { token })
  } catch {
    // best-effort cleanup
  }
}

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
