import Image from "next/image";
import Link from "next/link";
import { SetupNotice } from "@/components/SetupNotice";
import { getAlbums } from "@/lib/photos";
import { site } from "@/site.config";

export default async function Home() {
  const albums = await getAlbums();

  return (
    <>
      <section className="py-12">
        <h1 className="text-4xl font-semibold tracking-tight">{site.name}</h1>
        <p className="mt-3 text-lg text-neutral-500">{site.tagline}</p>
      </section>

      {albums.length === 0 ? (
        <SetupNotice />
      ) : (
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <Link key={album.slug} href={`/albums/${album.slug}`} className="group">
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-neutral-200 dark:bg-neutral-800">
                <Image
                  src={album.cover.url}
                  fill
                  alt={album.title}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <h2 className="mt-3 font-medium">{album.title}</h2>
              <p className="text-sm text-neutral-500">
                {album.count} {album.count === 1 ? "photo" : "photos"}
              </p>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
