import { Slideshow } from "@/components/Slideshow";
import { getAllPhotos } from "@/lib/photos";

// The home page shows the header and a slideshow of all photos.
export default async function Home() {
  const photos = await getAllPhotos();
  return <Slideshow photos={photos} />;
}
