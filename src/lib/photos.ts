import { cacheLife, cacheTag } from "next/cache";
import { site } from "@/site.config";
import { cloudinaryIsConfigured, getCloudinary } from "./cloudinary";

export const PHOTOS_CACHE_TAG = "photos";

export type Photo = {
  id: string;
  url: string;
  width: number;
  height: number;
  album: string;
  albumTitle: string;
  caption: string;
  createdAt: string;
};

export type Album = {
  slug: string;
  title: string;
  cover: Photo;
  count: number;
};

type CloudinaryResource = {
  public_id: string;
  secure_url: string;
  width: number;
  height: number;
  created_at: string;
  context?: { custom?: Record<string, string> };
};

type Library = {
  // Album photos, newest first. Covers are not included (getAlbum adds them).
  photos: Photo[];
  // Album slug -> cover image (a file named "_" in the album folder).
  covers: Record<string, Photo>;
};

// Gets all images with the site tag from Cloudinary.
// The result is cached. The webhook route clears the cache after an upload.
async function getLibrary(): Promise<Library> {
  "use cache";
  cacheTag(PHOTOS_CACHE_TAG);
  // Production: the webhook clears the cache; "days" is the fallback refresh.
  // Development: no webhook reaches your computer, so the server checks
  // Cloudinary again in the background 5 seconds after the last check.
  // Keep stale and expire at 5 minutes or more: shorter values remove the data
  // from the prerender and App Shell and cause "Blocking Route" errors.
  if (process.env.NODE_ENV === "development") {
    cacheLife({ stale: 300, revalidate: 5, expire: 3600 });
  } else {
    cacheLife("days");
  }

  if (!cloudinaryIsConfigured()) return { photos: [], covers: {} };

  const cloudinary = getCloudinary();
  const resources: CloudinaryResource[] = [];
  let cursor: string | undefined;

  // The Admin API "resources by tag" is up to date at once,
  // unlike the Search API index, which updates a few seconds later.
  do {
    const page = await cloudinary.api
      .resources_by_tag(site.photoTag, {
        resource_type: "image",
        context: true,
        max_results: 500,
        next_cursor: cursor,
      })
      .catch((err) => {
        // The SDK error object contains the API secret. Do not log or rethrow it.
        const { http_code, message } = err?.error ?? {};
        throw new Error(
          `Cloudinary request failed (${http_code ?? "no status"}): ${message ?? "unknown error"}`,
        );
      });
    resources.push(...(page.resources as CloudinaryResource[]));
    cursor = page.next_cursor;
  } while (cursor);

  const photos: Photo[] = [];
  const covers: Record<string, Photo> = {};

  for (const r of resources) {
    const custom = r.context?.custom ?? {};
    const photo: Photo = {
      id: r.public_id,
      url: r.secure_url,
      width: r.width,
      height: r.height,
      album: custom.album || "uncategorized",
      albumTitle: custom.album_title || custom.album || "Uncategorized",
      caption: custom.caption || "",
      createdAt: r.created_at,
    };
    const isCover = custom.cover === "true" || /(^|\/)_cover$/.test(r.public_id);
    if (isCover) covers[photo.album] = photo;
    else photos.push(photo);
  }

  photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { photos, covers };
}

export async function getPhotos(): Promise<Photo[]> {
  return (await getLibrary()).photos;
}

// Every image on the site: album photos and covers.
export async function getAllPhotos(): Promise<Photo[]> {
  const { photos, covers } = await getLibrary();
  return [...Object.values(covers), ...photos];
}

export async function getAlbums(): Promise<Album[]> {
  const { photos, covers } = await getLibrary();
  const albums = new Map<string, Album>();
  for (const photo of photos) {
    const existing = albums.get(photo.album);
    if (existing) {
      existing.count += 1;
    } else {
      // Use the "_" cover file. Without one, use the newest photo
      // (photos are newest first, so this is the first photo of the album).
      albums.set(photo.album, {
        slug: photo.album,
        title: photo.albumTitle,
        cover: covers[photo.album] ?? photo,
        count: 1,
      });
    }
  }
  return [...albums.values()];
}

// Last part of the Cloudinary id, which comes from the file name (for example "12").
const fileName = (photo: Photo) => photo.id.slice(photo.id.lastIndexOf("/") + 1);

// File name order with numbers in number order: 1, 2, 3, ... 10, not 1, 10, 2.
const byFileName = (a: Photo, b: Photo) =>
  fileName(a).localeCompare(fileName(b), undefined, { numeric: true });

export async function getAlbum(slug: string) {
  const { photos: all, covers } = await getLibrary();
  const photos = all.filter((p) => p.album === slug).sort(byFileName);
  if (photos.length === 0) return null;
  // The cover ("_" file) is also the first photo inside the album.
  const cover = covers[slug];
  return { slug, title: photos[0].albumTitle, photos: cover ? [cover, ...photos] : photos };
}
