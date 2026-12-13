import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Gallery } from "@/components/Gallery";
import { getAlbum, getAlbums } from "@/lib/photos";

// Placeholder used only when there are no albums yet.
// Cache Components needs at least one param at build time.
const PLACEHOLDER = "__no-albums__";

export async function generateStaticParams() {
  const albums = await getAlbums();
  if (albums.length === 0) return [{ album: PLACEHOLDER }];
  return albums.map((a) => ({ album: a.slug }));
}

export async function generateMetadata(props: PageProps<"/albums/[album]">) {
  const { album } = await props.params;
  const data = await getAlbum(album);
  return { title: data?.title ?? "Album" };
}

async function AlbumContent({ params }: Pick<PageProps<"/albums/[album]">, "params">) {
  const { album } = await params;
  const data = await getAlbum(album);
  if (!data) notFound();

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{data.title}</h1>
      <p className="mt-1 mb-8 text-sm text-neutral-500">
        {data.photos.length} {data.photos.length === 1 ? "photo" : "photos"}
      </p>
      <Gallery photos={data.photos} />
    </>
  );
}

export default function AlbumPage(props: PageProps<"/albums/[album]">) {
  return (
    <div className="pt-4">
      <Link href="/gallery" className="text-sm text-neutral-500 hover:text-foreground">
        ← Gallery
      </Link>
      <div className="mt-6">
        <Suspense fallback={<p className="text-neutral-500">Loading photos…</p>}>
          <AlbumContent params={props.params} />
        </Suspense>
      </div>
    </div>
  );
}
