import { PhotoGallery } from "@/components/photo-gallery";
import { getGalleryPhotos } from "@/lib/gallery";

export const revalidate = 0
export const dynamic = "force-dynamic"

export default async function Home() {
  const photos = await getGalleryPhotos()
  return (
    <div className="min-h-screen bg-black text-white">
      <header>
        <div className="mx-auto px-4 py-1 sm:py-1.5">
          <h1 className="text-sm sm:text-base font-medium tracking-tight">Carnet visuel</h1>
          <p className="text-sm text-white/60">Journal photographique — grandes images et réglages.</p>
        </div>
      </header>
      <main className="mx-auto px-4 pt-1.5 pb-6 sm:pt-2 sm:pb-10">
        <PhotoGallery photos={photos} />
      </main>
    </div>
  );
}
