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
```

| Command | What it does |
|---|---|
| `npm run photos:sync` | Uploads new or changed photos and captions one time. |
| `npm run photos:watch` | Syncs, then uploads each new photo when you add it. |
| `npm run photos:sync -- --dir ~/Pictures/website` | Uses a different folder. |

- The folder `photos/` is not in Git. `photos/.uploaded.json` records what is uploaded. Do not delete it, or the script uploads all photos again.
- Maximum file size is 10 MB (Cloudinary free plan).
- The script never deletes photos in Cloudinary. To remove a photo, delete it in the Cloudinary console.

## Webhook (live site updates)

After you deploy (for example to Vercel), set the webhook in the Cloudinary console:

1. Go to **Settings > Webhook Notifications > Add notification URL**.
2. URL: `https://<your-domain>/api/cloudinary-webhook`
3. Notification types: **Upload**, **Delete**, **Rename**, **Context changed**.

The route checks the Cloudinary signature, then clears the photo cache. New photos show on the next page visit. Without the webhook, the site refreshes the photo list one time each day.

In local development, refresh the page to see new photos.

## Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. Add the same 3 `CLOUDINARY_*` variables in **Project > Settings > Environment Variables**.
3. Deploy, then add the webhook URL (see above).
