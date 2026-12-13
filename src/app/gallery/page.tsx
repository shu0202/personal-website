import type { Metadata } from "next";
import { AlbumGrid } from "@/components/AlbumGrid";
import { SetupNotice } from "@/components/SetupNotice";
import { getAlbums } from "@/lib/photos";

export const metadata: Metadata = { title: "Gallery" };

export default async function GalleryPage() {
  const albums = await getAlbums();

  return (
    <div className="pt-4">
      {albums.length === 0 ? <SetupNotice /> : <AlbumGrid albums={albums} />}
    </div>
  );
}
