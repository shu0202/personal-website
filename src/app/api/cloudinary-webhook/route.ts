import { revalidateTag } from "next/cache";
import { cloudinaryIsConfigured, getCloudinary } from "@/lib/cloudinary";
import { PHOTOS_CACHE_TAG } from "@/lib/photos";

// Cloudinary calls this URL after an upload, delete, rename or caption change.
// Set it in the Cloudinary console: Settings > Webhook Notifications.
export async function POST(request: Request) {
  if (!cloudinaryIsConfigured()) {
    return Response.json({ error: "Cloudinary is not configured" }, { status: 500 });
  }

  const body = await request.text();
  const timestamp = Number(request.headers.get("x-cld-timestamp"));
  const signature = request.headers.get("x-cld-signature") ?? "";

  // The signature proves that Cloudinary sent the request (it uses your API secret).
  const valid =
    Number.isFinite(timestamp) &&
    getCloudinary().utils.verifyNotificationSignature(body, timestamp, signature);
  if (!valid) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Expire the photo cache now, so the next visit shows the change.
  revalidateTag(PHOTOS_CACHE_TAG, { expire: 0 });

  let type = "unknown";
  try {
    type = JSON.parse(body).notification_type ?? type;
  } catch {}
  return Response.json({ revalidated: true, notification_type: type });
}
