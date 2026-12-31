"use client";

import { ImagePlus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { IMAGE_LIBRARY } from "@/data/images";
import { DAY_NAMES } from "@/lib/format";
import { PHOTO_TYPES, uploadPhoto } from "@/lib/photos";
import type { DayHours } from "@/lib/types";
import { Photo } from "./photo";
import { toast } from "./toast";
import { Button, Field, FormError, inputClass, Modal } from "./ui";

/* Editors shared by the admin builder and the owner's profile page. */

const MAX_GALLERY = 8;

export function HoursEditor({ hours, onChange }: { hours: DayHours[]; onChange: (h: DayHours[]) => void }) {
  const setDay = (d: number, patch: Partial<DayHours>) =>
    onChange(hours.map((h, i) => (i === d ? { ...h, ...patch } : h)));
  return (
    <div className="divide-y divide-line">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const h = hours[d];
        return (
          <div key={d} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3">
            <label className="flex min-h-11 w-36 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={!h.closed}
                onChange={(e) => setDay(d, { closed: !e.target.checked })}
                className="size-4 accent-rose"
              />
              {DAY_NAMES[d]}
            </label>
            {h.closed ? (
              <span className="text-sm text-muted">Closed</span>
            ) : (
              <span className="flex items-center gap-2 text-sm">
                <input
                  type="time"
                  aria-label={`${DAY_NAMES[d]} opens`}
                  value={h.open}
                  onChange={(e) => setDay(d, { open: e.target.value })}
                  className={inputClass}
                />
                to
                <input
                  type="time"
                  aria-label={`${DAY_NAMES[d]} closes`}
                  value={h.close}
                  onChange={(e) => setDay(d, { close: e.target.value })}
                  className={inputClass}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ImageFields({
  folder,
  cover,
  gallery,
  onCover,
  onGallery,
}: {
  /** The salon's database id, which names its photo folder. */
  folder: string;
  cover: string;
  gallery: string[];
  onCover: (src: string) => void;
  onGallery: (list: string[]) => void;
}) {
  const [picking, setPicking] = useState<"cover" | "gallery" | null>(null);
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <p className="mb-2 text-sm font-medium">Cover</p>
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-sand">
          <Photo src={cover} alt={cover ? "Current cover" : "No cover chosen"} sizes="480px" />
        </div>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setPicking("cover")}>
          {cover ? "Change cover" : "Choose cover"}
        </Button>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">
          Gallery ({gallery.length} of {MAX_GALLERY})
        </p>
        <div className="grid grid-cols-3 gap-2">
          {gallery.map((src, i) => (
            <div key={src} className="relative aspect-square overflow-hidden rounded-xl bg-sand">
              <Photo src={src} alt={`Gallery photo ${i + 1}`} sizes="160px" />
              <button
                type="button"
                aria-label={`Remove gallery photo ${i + 1}`}
                onClick={() => onGallery(gallery.filter((g) => g !== src))}
                className="absolute right-1.5 top-1.5 rounded-full bg-white/95 p-1.5 shadow-sm hover:text-red-700"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
          {gallery.length < MAX_GALLERY && (
            <button
              type="button"
              onClick={() => setPicking("gallery")}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-muted/50 text-sm text-muted transition-colors hover:border-rose hover:text-rose"
            >
              <ImagePlus className="size-5" /> Add
            </button>
          )}
        </div>
      </div>
      {picking && (
        <ImagePicker
          folder={folder}
          room={picking === "cover" ? 1 : MAX_GALLERY - gallery.length}
          used={picking === "cover" ? [cover] : gallery}
          onClose={() => setPicking(null)}
          onPick={(list) => {
            if (picking === "cover") onCover(list[0]);
            else onGallery([...gallery, ...list]);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}

function ImagePicker({
  folder,
  room,
  used,
  onPick,
  onClose,
}: {
  folder: string;
  /** How many photos can be added at once. */
  room: number;
  used: string[];
  onPick: (list: string[]) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  const [progress, setProgress] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: File[]) => {
    if (!files.length) return;
    if (files.length > room) return setFailed(`There's room for ${room} more. Choose fewer photos.`);
    setFailed("");
    const added: string[] = [];
    const problems: string[] = [];
    for (const [i, file] of files.entries()) {
      setProgress(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : "Uploading…");
      const result = await uploadPhoto(file, folder);
      if ("src" in result) added.push(result.src);
      else problems.push(result.error);
    }
    setProgress("");
    if (added.length) {
      onPick(added);
      toast(added.length > 1 ? `${added.length} photos added. Save to keep them.` : "Photo added. Save to keep it.");
    }
    if (problems.length) {
      setFailed(problems.join(" "));
      if (added.length) toast(problems.join(" "), "error");
    }
  };
  const submitLink = () => {
    const src = url.trim();
    if (!/^https:\/\/\S+\.\S+/.test(src)) setError("Paste a link that starts with https://");
    else if (used.includes(src)) setError("You're already using that image");
    else onPick([src]);
  };
  return (
    // Stays open while uploading, so nothing can be saved without the new photo.
    <Modal title="Choose an image" wide onClose={() => !progress && onClose()}>
      <input
        ref={input}
        type="file"
        accept={PHOTO_TYPES}
        multiple={room > 1}
        hidden
        aria-label="Photos from your device"
        onChange={(e) => {
          void upload([...(e.target.files ?? [])]);
          e.target.value = ""; // so the same file can be tried again
        }}
      />
      <Button size="lg" className="w-full" disabled={!!progress} onClick={() => input.current?.click()}>
        <Upload className="size-4 shrink-0" /> {progress || (room > 1 ? "Upload photos" : "Upload a photo")}
      </Button>
      <p className="mb-6 mt-2 text-sm text-muted">JPG, PNG or WebP, up to 25 MB each. We make them smaller for you.</p>
      <FormError>{failed}</FormError>
      <fieldset disabled={!!progress} className="mt-6 min-w-0">
        {/* Not a <form>: this opens inside the profile form, and forms can't nest. */}
        <Field label="Or use an image link" error={error} hint="You can also pick a sample picture below." className="mb-6">
          <span className="flex gap-2">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                submitLink();
              }}
              placeholder="https://"
              className={inputClass}
            />
            <Button variant="secondary" onClick={submitLink}>
              Use link
            </Button>
          </span>
        </Field>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {IMAGE_LIBRARY.filter((src) => !used.includes(src)).map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`Use sample image ${i + 1}`}
              onClick={() => onPick([src])}
              className="relative aspect-square overflow-hidden rounded-xl bg-sand ring-rose ring-offset-2 transition-shadow hover:ring-2"
            >
              <Photo src={src} alt="" sizes="160px" />
            </button>
          ))}
        </div>
      </fieldset>
    </Modal>
  );
}
