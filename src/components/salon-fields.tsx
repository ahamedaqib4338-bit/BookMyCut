"use client";

import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { IMAGE_LIBRARY } from "@/data/images";
import { DAY_NAMES } from "@/lib/format";
import type { DayHours } from "@/lib/types";
import { Photo } from "./photo";
import { Button, Field, inputClass, Modal } from "./ui";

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
  cover,
  gallery,
  onCover,
  onGallery,
}: {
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
          used={picking === "cover" ? [cover] : gallery}
          onClose={() => setPicking(null)}
          onPick={(src) => {
            if (picking === "cover") onCover(src);
            else onGallery([...gallery, src]);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}

function ImagePicker({ used, onPick, onClose }: { used: string[]; onPick: (src: string) => void; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const submitLink = () => {
    const src = url.trim();
    if (!/^https:\/\/\S+\.\S+/.test(src)) setError("Paste a link that starts with https://");
    else if (used.includes(src)) setError("You're already using that image");
    else onPick(src);
  };
  return (
    <Modal title="Choose an image" wide onClose={onClose}>
      {/* Not a <form>: this opens inside the profile form, and forms can't nest. */}
      <Field label="Image link" error={error} hint="Or pick one from the sample library below." className="mb-6">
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
          <Button onClick={submitLink}>Use link</Button>
        </span>
      </Field>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {IMAGE_LIBRARY.filter((src) => !used.includes(src)).map((src, i) => (
          <button
            key={src}
            type="button"
            aria-label={`Use sample image ${i + 1}`}
            onClick={() => onPick(src)}
            className="relative aspect-square overflow-hidden rounded-xl bg-sand ring-rose ring-offset-2 transition-shadow hover:ring-2"
          >
            <Photo src={src} alt="" sizes="160px" />
          </button>
        ))}
      </div>
    </Modal>
  );
}
