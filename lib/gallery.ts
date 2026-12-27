import { unstable_cache } from "next/cache"
import { readPhotos } from "@/lib/blob-store"
import { photos as samplePhotos, type Photo } from "@/lib/photos"

export const GALLERY_TAG = "gallery"

// Chaque lecture du stockage est une opération Blob comptée (facturée en Pro, plafonnée en Hobby) : les
// visites lisent cette copie, que l'admin périme à chaque changement, et qui tient pendant une panne. Les six heures sont un filet,
// pour une copie prise juste avant qu'un changement soit visible.
// `unstable_cache` et non `use cache`, dont la copie ne se partage pas entre les instances.
const readGallery = unstable_cache(readPhotos, ["gallery"], { tags: [GALLERY_TAG], revalidate: 6 * 3600 })

// Une panne n'est pas gardée en mémoire : la visite suivante relit le stockage.
export async function getGalleryPhotos(): Promise<Photo[]> {
  try {
    return (await readGallery()) ?? samplePhotos
  } catch {
    return samplePhotos
  }
}
