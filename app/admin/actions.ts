"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { readPhotos, updatePhotos, uploadImageToBlob, deleteImageFromBlob } from "@/lib/blob-store"
import { closeAdminSession, openAdminSession, requireAdmin } from "@/lib/admin-session"
import { MAX_IMAGE_BYTES } from "@/lib/image-upload"
import { photos as samplePhotos, type Photo } from "@/lib/photos"
import { randomUUID } from "node:crypto"

const text = (formData: FormData, name: string) => formData.get(name)?.toString() ?? ""

const readDetails = (formData: FormData) => ({
  alt: text(formData, "alt"),
  location: text(formData, "location") || undefined,
  camera: text(formData, "camera") || undefined,
  lens: text(formData, "lens") || undefined,
  focalLength: text(formData, "focalLength") || undefined,
  aperture: text(formData, "aperture") || undefined,
  shutter: text(formData, "shutter") || undefined,
  iso: text(formData, "iso") || undefined,
})

async function changePhotos(change: (photos: Photo[] | null) => Photo[]) {
  await updatePhotos(change)
  revalidatePath("/")
  revalidatePath("/admin")
  revalidatePath("/api/photos")
}

function findPhoto(photos: Photo[] | null, id: string) {
  const photo = photos?.find((p) => p.id === id)
  if (!photo) throw new Error("Photo introuvable")
  return photo
}

export async function login(formData: FormData): Promise<{ error?: string }> {
  const outcome = await openAdminSession(text(formData, "password"))
  if (outcome === "not-configured") return { error: "Connexion non configurée" }
  if (outcome === "refused") return { error: "Mot de passe incorrect" }
  return {}
}

export async function logout() {
  await closeAdminSession()
  redirect("/admin")
}

export async function addPhoto(formData: FormData) {
  await requireAdmin()
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Fichier image manquant")
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Fichier trop lourd (max 2 MB)")
  }
  // La liste d'abord : illisible, rien n'est envoyé ni réécrit.
  await readPhotos()
  const src = await uploadImageToBlob(file)
  const added = { id: randomUUID(), src, ...readDetails(formData) }
  await changePhotos((photos) => [added, ...(photos ?? samplePhotos).filter((p) => p.id !== added.id)])
}

export async function editPhoto(formData: FormData) {
  await requireAdmin()
  const id = text(formData, "id")
  const details = readDetails(formData)
  await changePhotos((photos) => {
    findPhoto(photos, id)
    return (photos ?? []).map((p) => (p.id === id ? { ...p, ...details } : p))
  })
}

export async function deletePhoto(formData: FormData) {
  await requireAdmin()
  const id = text(formData, "id")
  const { src } = findPhoto(await readPhotos(), id)
  await changePhotos((photos) => (photos ?? []).filter((p) => p.id !== id))
  await deleteImageFromBlob(src)
}
