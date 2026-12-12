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

// Gets all photos with the site tag from Cloudinary.
// The result is cached. The webhook route clears the cache after an upload.
export async function getPhotos(): Promise<Photo[]> {
  "use cache";
  cacheTag(PHOTOS_CACHE_TAG);
  // Fallback refresh if a webhook does not arrive.
  cacheLife("days");

  if (!cloudinaryIsConfigured()) return [];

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

  return resources
    .map((r) => {
      const custom = r.context?.custom ?? {};
      return {
        id: r.public_id,
        url: r.secure_url,
        width: r.width,
        height: r.height,
        album: custom.album || "uncategorized",
        albumTitle: custom.album_title || custom.album || "Uncategorized",
        caption: custom.caption || "",
        createdAt: r.created_at,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAlbums(): Promise<Album[]> {
  const photos = await getPhotos();
  const albums = new Map<string, Album>();
  for (const photo of photos) {
    const existing = albums.get(photo.album);
    if (existing) {
      existing.count += 1;
    } else {
      // Photos are newest first, so the first photo is the cover.
      albums.set(photo.album, {
        slug: photo.album,
        title: photo.albumTitle,
        cover: photo,
        count: 1,
      });
    }
  }
  return [...albums.values()];
}

export async function getAlbum(slug: string) {
  const photos = (await getPhotos()).filter((p) => p.album === slug);
  if (photos.length === 0) return null;
  return { slug, title: photos[0].albumTitle, photos };
}
