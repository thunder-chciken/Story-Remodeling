"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Images, Loader2, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { viewing } from "@/lib/team/view";
import type { Estimate, EstimatePhoto } from "@/lib/types";
import { Sheet } from "@/components/ui";

const src = (p: EstimatePhoto) => `/api/photos?p=${encodeURIComponent(p.path)}`;

/** Shrinks a photo to at most 1600 px on the long side, as a JPEG (about 300 KB). */
async function shrink(file: File): Promise<Blob> {
  const MAX = 1600;
  let w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    [w, h] = [bmp.width, bmp.height];
    draw = (c, cw, ch) => c.drawImage(bmp, 0, 0, cw, ch);
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    URL.revokeObjectURL(url);
    [w, h] = [img.naturalWidth, img.naturalHeight];
    draw = (c, cw, ch) => c.drawImage(img, 0, 0, cw, ch);
  }
  const k = Math.min(1, MAX / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(h * k);
  draw(canvas.getContext("2d")!, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't read that photo."))), "image/jpeg", 0.8));
}

/** Job photos for an estimate: Add Photos (camera or library on phones), thumbnails, tap to view or delete. */
export default function EstimatePhotos({ est }: { est: Estimate }) {
  const { addPhoto, removePhoto } = useStore.getState();
  const camRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);
  const [chooser, setChooser] = useState(false);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<EstimatePhoto | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const readOnly = !!viewing();
  const list = est.photos ?? [];

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr("");
    const all = [...files].filter((f) => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name));
    setBusy((n) => n + all.length);
    let failed = 0;
    for (const f of all) {
      try {
        const blob = await shrink(f);
        const r = await fetch(`/api/photos?estimate=${encodeURIComponent(est.id)}`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob });
        if (!r.ok) throw new Error();
        const { id, path } = (await r.json()) as { id: string; path: string };
        addPhoto(est.id, { id, path, at: new Date().toISOString() });
      } catch {
        failed++;
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (failed) setErr(`${failed === 1 ? "A photo" : `${failed} photos`} didn't upload. Check the internet connection and try again.`);
  };

  const pickAdd = () => {
    // Phones and tablets get the choice of camera or library; computers go straight to the file picker.
    if (window.matchMedia("(pointer: coarse)").matches) setChooser(true);
    else libRef.current?.click();
  };

  const del = async (p: EstimatePhoto) => {
    removePhoto(est.id, p.id);
    setOpen(null);
    setConfirmDel(false);
    fetch(`/api/photos?p=${encodeURIComponent(p.path)}`, { method: "DELETE" }).catch(() => {});
  };

  if (readOnly && !list.length) return null;

  return (
    <div className="flex flex-col gap-2">
      {(list.length > 0 || busy > 0) && (
        <div className="rounded-2xl bg-card p-3">
          <div className="mb-2 px-1 text-[13px] font-medium tracking-wide text-label-2 uppercase">Photos · {list.length}</div>
          <div className="grid grid-cols-4 gap-2">
            {list.map((p) => (
              <button key={p.id} type="button" onClick={() => setOpen(p)} className="tap aspect-square overflow-hidden rounded-xl bg-fill" aria-label="Open photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(p)} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            ))}
            {Array.from({ length: busy }, (_, i) => (
              <div key={`up${i}`} className="grid aspect-square place-items-center rounded-xl bg-fill text-label-2">
                <Loader2 size={22} className="animate-spin" />
              </div>
            ))}
          </div>
        </div>
      )}

      {err && <p className="px-2 text-[14px] text-red">{err}</p>}

      {!readOnly && (
        <button onClick={pickAdd} className="tap flex items-center justify-center gap-2 rounded-2xl bg-card py-4 text-[16px] font-semibold text-accent">
          <ImagePlus size={20} /> Add Photos
        </button>
      )}

      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (upload(e.target.files), (e.target.value = ""))} />
      <input ref={libRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => (upload(e.target.files), (e.target.value = ""))} />

      <Sheet open={chooser} onClose={() => setChooser(false)} title="Add Photos">
        <div className="flex flex-col gap-2 px-4">
          <button
            onClick={() => (setChooser(false), camRef.current?.click())}
            className="tap flex items-center gap-3 rounded-2xl bg-card p-4 text-left text-[17px] font-semibold"
          >
            <Camera size={24} className="text-accent" /> Take a photo
          </button>
          <button
            onClick={() => (setChooser(false), libRef.current?.click())}
            className="tap flex items-center gap-3 rounded-2xl bg-card p-4 text-left text-[17px] font-semibold"
          >
            <Images size={24} className="text-accent" /> Choose from photos
          </button>
        </div>
      </Sheet>

      <Sheet open={!!open} onClose={() => (setOpen(null), setConfirmDel(false))} title="Photo">
        {open && (
          <div className="flex flex-col gap-3 px-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(open)} alt="Job photo" className="max-h-[65dvh] w-full rounded-xl bg-fill object-contain" />
            <p className="text-center text-[13px] text-label-2">Added {new Date(open.at).toLocaleString()}</p>
            {!readOnly &&
              (confirmDel ? (
                <div className="flex items-center gap-2 rounded-2xl bg-red/10 p-3">
                  <span className="flex-1 text-[15px]">Delete this photo? It can&apos;t be undone.</span>
                  <button onClick={() => setConfirmDel(false)} className="rounded-full px-3 py-1.5 font-semibold text-label-2">
                    Cancel
                  </button>
                  <button onClick={() => del(open)} className="rounded-full bg-red px-3 py-1.5 font-semibold text-white">
                    Delete
                  </button>
                </div>
              ) : (
                <button onClick={() => setConfirmDel(true)} className="tap flex items-center justify-center gap-2 rounded-2xl bg-card py-3 font-semibold text-red">
                  <Trash2 size={18} /> Delete photo
                </button>
              ))}
          </div>
        )}
      </Sheet>
    </div>
  );
}
