/**
 * Uploads local photos to Cloudinary.
 *
 *   npm run photos:sync              upload new or changed photos one time
 *   npm run photos:watch             sync, then upload new photos as you add them
 *   npm run photos:clean             list old copies in Cloudinary (renamed or deleted files)
 *   npm run photos:clean -- --yes    delete those old copies
 *   add -- --dir ~/Pictures/website  to any command to use a different folder
 *
 * Folder layout (one subfolder = one album):
 *   photos/
 *     japan-2026/
 *       IMG_0001.jpg
 *       captions.json   optional: { "IMG_0001.jpg": "Kyoto at dawn" }
 *       _.jpg           optional: album cover (thumbnail), any image type
 *
 * Duplicates: sync skips a file if it has the same content as a file that is
 * already uploaded, or if it would get the same Cloudinary name as another file
 * (for example 1.jpg and 1.png in one album).
 *
 * Sync and watch never delete photos in Cloudinary. Only "photos:clean -- --yes"
 * deletes, and only images with the site tag that no local file uses any more.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { site } from "../src/site.config";

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".heic", ".heif", ".tif", ".tiff", ".gif"]);
// Cloudinary free plan limit for one image file.
const MAX_BYTES = 10 * 1024 * 1024;
const STATE_FILE = ".uploaded.json";
const CAPTIONS_FILE = "captions.json";
// A file named "_" (for example _.png or _.jpg) is the album cover.
// It is the album thumbnail and the first photo inside the album.
const COVER_NAME = "_";
const COVER_PUBLIC_ID = "_cover";

type StateEntry = { size: number; mtimeMs: number; publicId: string; caption: string; hash?: string };
type State = Record<string, StateEntry>;
type Result = "uploaded" | "updated" | "skipped" | "duplicate";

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
const CONFIRMED = args.includes("--yes");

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
const hashFile = (file: string) => createHash("sha1").update(readFileSync(file)).digest("hex");
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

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

function plannedPublicId(album: string, fileName: string) {
  const isCover = path.parse(fileName).name === COVER_NAME;
  const name = isCover ? COVER_PUBLIC_ID : slugify(path.parse(fileName).name);
  return `${site.photoTag}/${slugify(album)}/${name}`;
}

// State entries whose local file still exists.
const liveEntries = () =>
  Object.entries(state).filter(([rel]) => existsSync(path.join(ROOT, rel)));

// Files over the free plan limit: on macOS, make a JPEG copy that fits.
// The local file does not change.
function shrinkForUpload(absFile: string): { file: string; cleanup: () => void } | null {
  if (process.platform !== "darwin") return null;
  const dir = mkdtempSync(path.join(tmpdir(), "photos-"));
  const out = path.join(dir, `${path.parse(absFile).name}.jpg`);
  const cleanup = () => rmSync(dir, { recursive: true, force: true });
  // First keep the full size and only change to JPEG, then make it smaller step by step.
  for (const maxSide of [null, 6000, 4000, 3000]) {
    const sipsArgs = ["-s", "format", "jpeg", "-s", "formatOptions", "90"];
    if (maxSide) sipsArgs.push("-Z", String(maxSide));
    execFileSync("sips", [...sipsArgs, absFile, "--out", out], { stdio: "ignore" });
    if (statSync(out).size <= MAX_BYTES) return { file: out, cleanup };
  }
  cleanup();
  return null;
}

// ---------- sync ----------

// Uploads one photo if it is new or changed, or updates its caption if only the caption changed.
async function processPhoto(absFile: string): Promise<Result> {
  const album = albumOf(absFile);
  const rel = path.relative(ROOT, absFile);
  if (!album) {
    console.warn(`! Skipped ${rel}: put photos in an album folder, for example photos/japan-2026/.`);
    return "skipped";
  }

  const { size, mtimeMs } = statSync(absFile);
  const fileName = path.basename(absFile);
  const isCover = path.parse(fileName).name === COVER_NAME;
  const caption = isCover ? "" : (readCaptions(path.dirname(absFile))[fileName] ?? "");
  const context: Record<string, string> = { album: slugify(album), album_title: album, caption };
  if (isCover) context.cover = "true";
  const previous = state[rel];

  // Unchanged file: only the caption can need an update.
  if (previous && previous.size === size && previous.mtimeMs === mtimeMs) {
    if (!previous.hash) {
      state[rel] = { ...previous, hash: hashFile(absFile) };
      saveState();
    }
    if (previous.caption === caption) return "skipped";
    await cloudinary.uploader.explicit(previous.publicId, { type: "upload", context });
    state[rel] = { ...state[rel], caption };
    saveState();
    console.log(`✎ Caption updated: ${rel}`);
    return "updated";
  }

  const hash = hashFile(absFile);
  const publicId = plannedPublicId(album, fileName);
  const others = liveEntries().filter(([otherRel]) => otherRel !== rel);

  // Duplicate check 1: same content as another uploaded file.
  const sameContent = others.find(([, e]) => e.hash === hash);
  if (sameContent) {
    console.warn(`! Duplicate skipped: ${rel} has the same content as ${sameContent[0]}.`);
    return "duplicate";
  }
  // Duplicate check 2: same Cloudinary name as another file (for example 1.jpg and 1.png).
  const sameName = others.find(([, e]) => e.publicId === publicId);
  if (sameName) {
    console.warn(`! Skipped ${rel}: it gets the same name as ${sameName[0]}. Rename one of the files.`);
    return "duplicate";
  }

  let uploadFile = absFile;
  let cleanup = () => {};
  if (size > MAX_BYTES) {
    const small = shrinkForUpload(absFile);
    if (!small) {
      console.warn(`! Skipped ${rel}: ${mb(size)} is more than the 10 MB free plan limit. Export a smaller JPEG.`);
      return "skipped";
    }
    console.log(`  ${rel} is ${mb(size)}: uploading a ${mb(statSync(small.file).size)} JPEG copy.`);
    uploadFile = small.file;
    cleanup = small.cleanup;
  }

  try {
    const result = await cloudinary.uploader.upload(uploadFile, {
      resource_type: "image",
      folder: path.posix.dirname(publicId),
      public_id: path.posix.basename(publicId),
      overwrite: true,
      invalidate: true,
      tags: [site.photoTag],
      context,
    });
    state[rel] = { size, mtimeMs, publicId: result.public_id, caption, hash };
    saveState();
  } finally {
    cleanup();
  }
  console.log(`↑ Uploaded: ${rel}${isCover ? " (album cover)" : ""}`);
  return "uploaded";
}

async function listPhotos(): Promise<string[]> {
  const entries = await readdir(ROOT, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && isImage(e.name))
    .map((e) => path.join(e.parentPath, e.name))
    .sort();
}

async function listRemote(): Promise<{ public_id: string; bytes: number }[]> {
  const all: { public_id: string; bytes: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await cloudinary.api.resources_by_tag(site.photoTag, {
      resource_type: "image",
      max_results: 500,
      next_cursor: cursor,
    });
    all.push(...page.resources);
    cursor = page.next_cursor;
  } while (cursor);
  return all;
}

// Cloudinary images with the site tag that no local file uses.
async function findOldCopies() {
  // If two local files have the same content, only the first one counts.
  const keep = new Set<string>();
  const seenHashes = new Set<string>();
  for (const [, entry] of liveEntries().sort(([a], [b]) => a.localeCompare(b))) {
    if (entry.hash && seenHashes.has(entry.hash)) continue;
    if (entry.hash) seenHashes.add(entry.hash);
    keep.add(entry.publicId);
  }
  const remote = await listRemote();
  return { keep, old: remote.filter((r) => !keep.has(r.public_id)) };
}

async function sync() {
  const files = await listPhotos();
  const counts = { uploaded: 0, updated: 0, skipped: 0, duplicate: 0, failed: 0 };
  for (const file of files) {
    try {
      counts[await processPhoto(file)] += 1;
    } catch (err) {
      counts.failed += 1;
      console.error(`✗ Failed: ${path.relative(ROOT, file)}:`, (err as { message?: string }).message ?? err);
    }
  }
  console.log(
    `Done. ${counts.uploaded} uploaded, ${counts.updated} captions updated, ` +
      `${counts.skipped} unchanged or skipped, ${counts.duplicate} duplicates skipped, ${counts.failed} failed.`,
  );

  try {
    const { old } = await findOldCopies();
    if (old.length > 0) {
      console.log(`\n${old.length} old copies in Cloudinary (renamed or deleted files). Run "npm run photos:clean" to see them.`);
    }
  } catch {
    // Only a hint; the sync itself is complete.
  }
  return counts;
}

// ---------- clean ----------

async function clean() {
  const localFiles = await listPhotos();
  if (localFiles.length === 0) {
    console.error(`No photos found in ${ROOT}. Clean stops, so that it does not delete all photos in Cloudinary.`);
    process.exit(1);
  }

  const { old } = await findOldCopies();
  if (old.length === 0) {
    console.log("No old copies. Cloudinary matches your local photos.");
  } else {
    console.log(`${old.length} images in Cloudinary that no local file uses:`);
    for (const r of old) console.log(`  - ${r.public_id} (${mb(r.bytes)})`);

    if (!CONFIRMED) {
      console.log('\nNothing deleted. To delete them permanently, run:\n  npm run photos:clean -- --yes');
      return;
    }
    const ids = old.map((r) => r.public_id);
    for (let i = 0; i < ids.length; i += 100) {
      await cloudinary.api.delete_resources(ids.slice(i, i + 100), { invalidate: true });
    }
    console.log(`\nDeleted ${ids.length} images from Cloudinary.`);
  }

  // Forget local files that no longer exist.
  let removed = 0;
  for (const rel of Object.keys(state)) {
    if (!existsSync(path.join(ROOT, rel))) {
      delete state[rel];
      removed += 1;
    }
  }
  if (removed > 0) {
    saveState();
    console.log(`Removed ${removed} deleted files from ${STATE_FILE}.`);
  }
}

// ---------- watch ----------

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

// ---------- main ----------

if (command === "sync") {
  const { failed } = await sync();
  process.exit(failed > 0 ? 1 : 0);
} else if (command === "watch") {
  await watch();
} else if (command === "clean") {
  await clean();
} else {
  console.log("Usage: tsx scripts/photos.mts <sync|watch|clean> [--dir <folder>] [--yes]");
  process.exit(1);
}
