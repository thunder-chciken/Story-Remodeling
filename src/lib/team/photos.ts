import "server-only";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

/**
 * Job photo files. Supabase Storage bucket "estimate-photos" (private) when the database is
 * connected; .data/photos/ for local development.
 * A path is <owner>/<estimateId>/<photoId>.jpg, where owner is the team member's id (or "admin").
 */

const BUCKET = "estimate-photos";
export const PHOTO_PATH = /^[\w-]{1,60}\/[\w-]{1,60}\/[\w-]{1,60}\.jpg$/;

interface PhotoStore {
  put(p: string, bytes: Buffer): Promise<void>;
  get(p: string): Promise<Buffer | null>;
  remove(p: string): Promise<void>;
}

function supabasePhotos(url: string, key: string): PhotoStore {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = () => db.storage.from(BUCKET);
  return {
    async put(p, bytes) {
      let r = await bucket().upload(p, bytes, { contentType: "image/jpeg", upsert: false });
      // First photo ever and the bucket isn't there yet: make it, then try again.
      if (r.error && /bucket/i.test(r.error.message)) {
        await db.storage.createBucket(BUCKET, { public: false, fileSizeLimit: 5 * 1024 * 1024, allowedMimeTypes: ["image/jpeg"] });
        r = await bucket().upload(p, bytes, { contentType: "image/jpeg", upsert: false });
      }
      if (r.error) throw new Error(r.error.message);
    },
    async get(p) {
      const r = await bucket().download(p);
      if (r.error || !r.data) return null;
      return Buffer.from(await r.data.arrayBuffer());
    },
    async remove(p) {
      const r = await bucket().remove([p]);
      if (r.error) throw new Error(r.error.message);
    },
  };
}

function filePhotos(): PhotoStore {
  const root = path.join(process.cwd(), ".data", "photos");
  const full = (p: string) => path.join(root, ...p.split("/"));
  return {
    async put(p, bytes) {
      fs.mkdirSync(path.dirname(full(p)), { recursive: true });
      fs.writeFileSync(full(p), bytes);
    },
    async get(p) {
      return fs.existsSync(full(p)) ? fs.readFileSync(full(p)) : null;
    },
    async remove(p) {
      fs.rmSync(full(p), { force: true });
    },
  };
}

let cached: PhotoStore | undefined;
export function photos(): PhotoStore {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  cached = url && key ? supabasePhotos(url, key) : filePhotos();
  return cached;
}
