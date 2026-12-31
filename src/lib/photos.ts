import { createClient } from "./supabase/client";

/* Salon photos in Supabase Storage. Each is kept in two sizes: <id>.jpg and <id>-small.jpg. */

const BUCKET = "salon-photos";
const LARGE = 1600; // pixels wide
const SMALL = 640;
const MAX_MB = 25;
export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

const small = (path: string) => path.replace(/\.jpg$/, "-small.jpg");
/** The path inside storage, or undefined for a sample picture or a link to another site. */
const pathOf = (src: string) => src.split(`/object/public/${BUCKET}/`)[1];

/** The small copy when that is sharp enough, so pages stay quick on slow connections. */
export const photoUrl = (src: string, width: number) => (width <= SMALL && pathOf(src) ? small(src) : src);

/** Redrawing also drops what the camera hid in the file, such as where the photo was taken. */
async function shrink(picture: ImageBitmap, width: number): Promise<Blob> {
  const scale = Math.min(1, width / picture.width, (width * 1.5) / picture.height); // tall ones are capped too
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff"; // JPG has no transparency
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) =>
    canvas.toBlob((b) => (b ? done(b) : fail(new Error("Could not make the picture"))), "image/jpeg", 0.82),
  );
}

/** Gives back the photo's address, or a message to show. `folder` is the salon's database id. */
export async function uploadPhoto(file: File, folder: string): Promise<{ src: string } | { error: string }> {
  if (!PHOTO_TYPES.split(",").includes(file.type)) return { error: `${file.name} isn't a JPG, PNG or WebP photo.` };
  if (file.size > MAX_MB * 1024 * 1024) return { error: `${file.name} is over ${MAX_MB} MB. Choose a smaller photo.` };
  let sizes: Blob[];
  try {
    const picture = await createImageBitmap(file);
    sizes = await Promise.all([shrink(picture, LARGE), shrink(picture, SMALL)]);
    picture.close();
  } catch {
    return { error: `${file.name} couldn't be opened. Try another photo.` };
  }
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const bucket = createClient().storage.from(BUCKET);
  // The name is never reused, so browsers may keep it for a year.
  const options = { contentType: "image/jpeg", cacheControl: "31536000" };
  const sent = await Promise.all([
    bucket.upload(path, sizes[0], options),
    bucket.upload(small(path), sizes[1], options),
  ]);
  if (sent.some((r) => r.error)) {
    void bucket.remove([path, small(path)]);
    return { error: `${file.name} couldn't be uploaded. Check your connection and try again.` };
  }
  return { src: bucket.getPublicUrl(path).data.publicUrl };
}

/**
 * Run after saving. Removes the photos this save took off the page, and uploads that were never saved.
 * Those get a day first, because someone else may be editing the same salon. A failure only leaves a spare file.
 */
export async function tidyPhotos(folder: string, before: string[], now: string[]) {
  const bucket = createClient().storage.from(BUCKET);
  const both = (list: string[]) => list.flatMap((src) => pathOf(src) ?? []).flatMap((p) => [p, small(p)]);
  const keep = new Set(both(now));
  const { data } = await bucket.list(folder, { limit: 1000 });
  const old = (data ?? [])
    .filter((f) => f.created_at && Date.parse(f.created_at) < Date.now() - 86_400_000)
    .map((f) => `${folder}/${f.name}`);
  const spare = [...new Set([...both(before), ...old])].filter((p) => !keep.has(p));
  if (spare.length) await bucket.remove(spare);
}
