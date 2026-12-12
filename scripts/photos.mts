/**
 * Uploads local photos to Cloudinary.
 *
 *   npm run photos:sync              upload new or changed photos one time
 *   npm run photos:watch             sync, then upload new photos as you add them
 *   npm run photos:sync -- --dir ~/Pictures/website   use a different folder
 *
 * Folder layout (one subfolder = one album):
 *   photos/
 *     japan-2026/
 *       IMG_0001.jpg
 *       captions.json   optional: { "IMG_0001.jpg": "Kyoto at dawn" }
 *
 * The script never deletes photos in Cloudinary. To remove a photo,
 * delete it in the Cloudinary console. The webhook then updates the site.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { site } from "../src/site.config";

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".heic", ".heif", ".tif", ".tiff", ".gif"]);
// Cloudinary free plan limit for one image file.
const MAX_BYTES = 10 * 1024 * 1024;
const STATE_FILE = ".uploaded.json";
const CAPTIONS_FILE = "captions.json";

type StateEntry = { size: number; mtimeMs: number; publicId: string; caption: string };
type State = Record<string, StateEntry>;

// ---------- setup ----------

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  console.error("Missing Cloudinary keys. Copy .env.example to .env.local and fill in the 3 values.");
  process.exit(1);
}
cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
  secure: true,
});

const args = process.argv.slice(2);
const command = args[0];
const dirFlag = args.indexOf("--dir");
const rawDir = dirFlag >= 0 ? args[dirFlag + 1] : "photos";
const ROOT = path.resolve(rawDir.replace(/^~(?=$|\/)/, homedir()));

if (!existsSync(ROOT)) {
  console.error(`Folder not found: ${ROOT}`);
  process.exit(1);
}

const statePath = path.join(ROOT, STATE_FILE);
const state: State = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
const saveState = () => writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");

// ---------- helpers ----------

const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "photo";

const isImage = (file: string) => IMAGE_EXT.has(path.extname(file).toLowerCase());

function readCaptions(albumDir: string): Record<string, string> {
  const file = path.join(albumDir, CAPTIONS_FILE);
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.warn(`! Cannot read ${file}: it is not valid JSON. Captions are skipped.`);
    return {};
  }
}

// Returns the album folder name, or null if the file is not inside an album folder.
function albumOf(absFile: string): string | null {
  const rel = path.relative(ROOT, absFile);
  const parts = rel.split(path.sep);
  return parts.length === 2 ? parts[0] : null;
}

// Uploads one photo if it is new or changed, or updates its caption if only the caption changed.
async function processPhoto(absFile: string): Promise<"uploaded" | "updated" | "skipped"> {
  const album = albumOf(absFile);
  const rel = path.relative(ROOT, absFile);
  if (!album) {
    console.warn(`! Skipped ${rel}: put photos in an album folder, for example photos/japan-2026/.`);
    return "skipped";
  }

  const { size, mtimeMs } = statSync(absFile);
  const fileName = path.basename(absFile);
  const caption = readCaptions(path.dirname(absFile))[fileName] ?? "";
  const albumSlug = slugify(album);
  const context = { album: albumSlug, album_title: album, caption };
  const previous = state[rel];

  if (previous && previous.size === size && previous.mtimeMs === mtimeMs) {
    if (previous.caption === caption) return "skipped";
    await cloudinary.uploader.explicit(previous.publicId, { type: "upload", context });
    state[rel] = { ...previous, caption };
    saveState();
    console.log(`✎ Caption updated: ${rel}`);
    return "updated";
  }

  if (size > MAX_BYTES) {
    console.warn(`! Skipped ${rel}: ${(size / 1024 / 1024).toFixed(1)} MB is more than the 10 MB free plan limit. Export a smaller JPEG.`);
    return "skipped";
  }

  const result = await cloudinary.uploader.upload(absFile, {
    resource_type: "image",
    folder: `${site.photoTag}/${albumSlug}`,
    public_id: slugify(path.parse(fileName).name),
    overwrite: true,
    invalidate: true,
    tags: [site.photoTag],
    context,
  });

  state[rel] = { size, mtimeMs, publicId: result.public_id, caption };
  saveState();
  console.log(`↑ Uploaded: ${rel}`);
  return "uploaded";
}

async function listPhotos(): Promise<string[]> {
  const entries = await readdir(ROOT, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && isImage(e.name))
    .map((e) => path.join(e.parentPath, e.name))
    .sort();
}

async function sync() {
  const files = await listPhotos();
  const counts = { uploaded: 0, updated: 0, skipped: 0, failed: 0 };
  for (const file of files) {
    try {
      counts[await processPhoto(file)] += 1;
    } catch (err) {
      counts.failed += 1;
      console.error(`✗ Failed: ${path.relative(ROOT, file)}:`, (err as { message?: string }).message ?? err);
    }
  }
  console.log(
    `Done. ${counts.uploaded} uploaded, ${counts.updated} captions updated, ${counts.skipped} unchanged or skipped, ${counts.failed} failed.`,
  );
  return counts;
}

async function watch() {
  await sync();
  const { watch: chokidarWatch } = await import("chokidar");
  console.log(`\nWatching ${ROOT} for new photos. Press Ctrl+C to stop.`);

  // Upload one file at a time, in order.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = (label: string, job: () => Promise<unknown>) => {
    queue = queue
      .then(job)
      .catch((err) => console.error(`✗ Failed: ${label}:`, err?.message ?? err));
  };

  chokidarWatch(ROOT, {
    ignoreInitial: true,
    ignored: (p) => path.basename(p) === STATE_FILE,
    // Wait until the file copy is complete before upload.
    awaitWriteFinish: { stabilityThreshold: 1500, pollInterval: 200 },
  }).on("all", (event, file) => {
    if (event !== "add" && event !== "change") return;
    if (isImage(file)) {
      enqueue(path.relative(ROOT, file), () => processPhoto(file));
    } else if (path.basename(file) === CAPTIONS_FILE) {
      // Captions changed: check each photo in that album.
      const albumDir = path.dirname(file);
      enqueue(path.relative(ROOT, file), async () => {
        const files = (await listPhotos()).filter((f) => path.dirname(f) === albumDir);
        for (const f of files) await processPhoto(f);
      });
    }
  });
}

if (command === "sync") {
  const { failed } = await sync();
  process.exit(failed > 0 ? 1 : 0);
} else if (command === "watch") {
  await watch();
} else {
  console.log("Usage: tsx scripts/photos.mts <sync|watch> [--dir <folder>]");
  process.exit(1);
}
