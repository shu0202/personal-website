# Personal website

Next.js 16 photo site. Photos live in Cloudinary. You upload them from a local folder.

## Setup

1. Make a free account at <https://cloudinary.com>.
2. Copy the env file and add the 3 values from **Settings > API Keys**:

   ```bash
   cp .env.example .env.local
   ```

3. Install and start:

   ```bash
   npm install
   npm run dev
   ```

4. Change your name and tagline in `src/site.config.ts`.

## Add photos

Put photos in `photos/`. Each subfolder is one album:

```
photos/
  Japan 2026/
    IMG_0001.jpg
    captions.json      optional: { "IMG_0001.jpg": "Kyoto at dawn" }
    _.jpg              optional: album cover (thumbnail)
```

### Album cover

Name one image `_` (for example `_.png` or `_.jpg`) to make it the album thumbnail on the Gallery page. Inside the album, the cover is also the first photo. Without a cover file, the thumbnail is the newest photo in the album. To change the cover, replace the `_` file and sync again.

| Command | What it does |
|---|---|
| `npm run photos:sync` | Uploads new or changed photos and captions one time. |
| `npm run photos:watch` | Syncs, then uploads each new photo when you add it. |
| `npm run photos:clean` | Lists old copies in Cloudinary (from renamed or deleted files). Deletes nothing. |
| `npm run photos:clean -- --yes` | Permanently deletes those old copies. |
| `npm run photos:sync -- --dir ~/Pictures/website` | Uses a different folder. |

- The folder `photos/` is not in Git. `photos/.uploaded.json` records what is uploaded. Do not delete it, or the script uploads all photos again.
- Maximum file size is 10 MB (Cloudinary free plan). On macOS, the script uploads a JPEG copy of a larger file (your local file does not change).
- **Duplicates:** sync skips a file with the same content as an uploaded file, and a file that gets the same name as another file in the album (for example `1.jpg` and `1.png`).
- **Renamed or deleted files:** the old copy stays in Cloudinary. The sync tells you when there are old copies. Run `npm run photos:clean` to see them, then `npm run photos:clean -- --yes` to delete them.
- Sync and watch never delete photos in Cloudinary. Only `photos:clean -- --yes` deletes.

## Webhook (live site updates)

After you deploy (for example to Vercel), set the webhook in the Cloudinary console:

1. Go to **Settings > Webhook Notifications > Add notification URL**.
2. URL: `https://<your-domain>/api/cloudinary-webhook`
3. Notification types: **Upload**, **Delete**, **Rename**, **Context changed**.

The route checks the Cloudinary signature, then clears the photo cache. New photos show on the next page visit. Without the webhook, the site refreshes the photo list one time each day.

In local development (`npm run dev`), the photo list refreshes in the background a few seconds after a change. Reload the page twice to see changes.

## Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. Add the same 3 `CLOUDINARY_*` variables in **Project > Settings > Environment Variables**.
3. Deploy, then add the webhook URL (see above).
