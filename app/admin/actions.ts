"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { getPhotosFromBlob, savePhotosToBlob, uploadImageToBlob, deleteImageFromBlob, setLocalPhotosCache } from "@/lib/blob-store"
import { closeAdminSession, openAdminSession, requireAdmin } from "@/lib/admin-session"
import { MAX_IMAGE_BYTES } from "@/lib/image-upload"
import type { Photo } from "@/lib/photos"
import { randomUUID } from "node:crypto"

export async function loginWithPasswordState(
  _prev: { success: true } | { success: false; error: string } | undefined,
  formData: FormData
) {
  const outcome = await openAdminSession(formData.get("password")?.toString() ?? "")
  if (outcome === "not-configured") {
    return { success: false as const, error: "Connexion non configurée" }
  }
  if (outcome === "refused") {
    return { success: false as const, error: "Mot de passe incorrect" }
  }
  return { success: true as const }
}

export async function logout() {
  await closeAdminSession()
  redirect("/admin")
}

export async function addPhoto(formData: FormData) {
  await requireAdmin()
  const file = formData.get("file")
  const alt = formData.get("alt")?.toString() || ""
  const location = formData.get("location")?.toString() || ""
  const camera = formData.get("camera")?.toString() || ""
  const lens = formData.get("lens")?.toString() || ""
  const focalLength = formData.get("focalLength")?.toString() || ""
  const aperture = formData.get("aperture")?.toString() || ""
  const shutter = formData.get("shutter")?.toString() || ""
  const iso = formData.get("iso")?.toString() || ""
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Fichier image manquant")
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Fichier trop lourd (max 2 MB)")
  }
  const src = await uploadImageToBlob(file)
  const current = (await getPhotosFromBlob()) ?? (await import("@/lib/photos")).photos
  const newPhoto: Photo = {
    id: randomUUID(),
    src,
    alt,
    ...(location && { location }),
    ...(camera && { camera }),
    ...(lens && { lens }),
    ...(focalLength && { focalLength }),
    ...(aperture && { aperture }),
    ...(shutter && { shutter }),
    ...(iso && { iso }),
  }
  const next = [newPhoto, ...current]
  await savePhotosToBlob(next)
  setLocalPhotosCache(next)
  revalidatePath("/")
  revalidatePath("/admin")
  revalidatePath("/api/photos")
  redirect("/admin")
}

export async function editPhoto(formData: FormData) {
  await requireAdmin()
  const id = formData.get("id")?.toString()
  if (!id) throw new Error("id manquant")
  const alt = formData.get("alt")?.toString() || ""
  const location = formData.get("location")?.toString() || ""
  const camera = formData.get("camera")?.toString() || ""
  const lens = formData.get("lens")?.toString() || ""
  const focalLength = formData.get("focalLength")?.toString() || ""
  const aperture = formData.get("aperture")?.toString() || ""
  const shutter = formData.get("shutter")?.toString() || ""
  const iso = formData.get("iso")?.toString() || ""
  const current = (await getPhotosFromBlob()) ?? []
  const next = current.map((p) =>
    p.id !== id
      ? p
      : {
          ...p,
          alt,
          location: location || undefined,
          camera: camera || undefined,
          lens: lens || undefined,
          focalLength: focalLength || undefined,
          aperture: aperture || undefined,
          shutter: shutter || undefined,
          iso: iso || undefined,
        }
  )
  await savePhotosToBlob(next)
  setLocalPhotosCache(next)
  revalidatePath("/")
  revalidatePath("/admin")
  revalidatePath("/api/photos")
}

export async function deletePhoto(formData: FormData) {
  await requireAdmin()
  const id = formData.get("id")?.toString()
  if (!id) throw new Error("id manquant")
  const current = (await getPhotosFromBlob()) ?? []
  const photo = current.find((p) => p.id === id)
  const next = current.filter((p) => p.id !== id)
  await savePhotosToBlob(next)
  if (photo) await deleteImageFromBlob(photo.src)
  setLocalPhotosCache(next)
  revalidatePath("/")
  revalidatePath("/admin")
  revalidatePath("/api/photos")
  redirect("/admin")
}
