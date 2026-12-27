import { NextResponse } from "next/server"
import { getGalleryPhotos } from "@/lib/gallery"

export async function GET() {
  return NextResponse.json({ photos: await getGalleryPhotos() })
}
