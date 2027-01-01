import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { LetterBlock, LetterData, LetterTheme } from "../types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const STORAGE_BUCKET = "letter-images";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let cachedClient: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!isSupabaseConfigured || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local."
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

interface LetterRow {
  slug: string;
  title: string;
  date: string;
  to_name: string;
  from_name: string;
  cover_message: string;
  seal_initials: string;
  theme: string;
  signature: string;
  blocks: LetterBlock[];
}

function rowToLetter(row: LetterRow): LetterData {
  const validThemes: LetterTheme[] = ["cream", "rose", "sage", "midnight"];
  const theme = validThemes.includes(row.theme as LetterTheme)
    ? (row.theme as LetterTheme)
    : "cream";

  return {
    slug: row.slug,
    title: row.title || "Sealed Letter",
    date: row.date || "",
    toName: row.to_name || "",
    fromName: row.from_name || "",
    coverMessage: row.cover_message || "",
    sealInitials: row.seal_initials || "",
    theme,
    signature: row.signature || "",
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
  };
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } {
  const [header, base64] = dataUrl.split(",", 2);
  const mimeMatch = header.match(/data:(image\/[a-zA-Z0-9.+-]+);base64/);
  const mimeType = mimeMatch?.[1] ?? "image/jpeg";
  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {
    blob: new Blob([bytes], { type: mimeType }),
    ext: extMap[mimeType] ?? "jpg",
  };
}

async function uploadPendingImages(blocks: LetterBlock[]): Promise<LetterBlock[]> {
  const client = getClient();
  const uploaded: LetterBlock[] = [];

  for (const block of blocks) {
    if (block.type === "image" && block.src.startsWith("data:image/")) {
      const { blob, ext } = dataUrlToBlob(block.src);
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const path = `letters/${id}.${ext}`;

      const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, blob, {
        contentType: blob.type,
        upsert: false,
      });
      if (error) {
        throw new Error(`Image upload failed: ${error.message}`);
      }

      const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
      uploaded.push({ ...block, src: data.publicUrl });
    } else {
      uploaded.push(block);
    }
  }

  return uploaded;
}

export interface PublishResult {
  slug: string;
  editToken: string;
  blocks: LetterBlock[];
}

export async function publishLetter(letter: LetterData): Promise<PublishResult> {
  const client = getClient();
  const blocks = await uploadPendingImages(letter.blocks);

  const { data, error } = await client.rpc("create_letter", {
    p_title: letter.title,
    p_date: letter.date,
    p_to_name: letter.toName,
    p_from_name: letter.fromName,
    p_cover_message: letter.coverMessage,
    p_seal_initials: letter.sealInitials,
    p_theme: letter.theme,
    p_signature: letter.signature,
    p_blocks: blocks,
  });

  if (error) {
    throw new Error(error.message);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.slug || !row?.edit_token) {
    throw new Error("Server did not return a slug and edit token.");
  }

  return {
    slug: row.slug as string,
    editToken: row.edit_token as string,
    blocks,
  };
}

export async function updateLetterByToken(
  editToken: string,
  letter: LetterData
): Promise<{ slug: string; blocks: LetterBlock[] }> {
  const client = getClient();
  const blocks = await uploadPendingImages(letter.blocks);

  const { data, error } = await client.rpc("update_letter_by_token", {
    p_token: editToken,
    p_title: letter.title,
    p_date: letter.date,
    p_to_name: letter.toName,
    p_from_name: letter.fromName,
    p_cover_message: letter.coverMessage,
    p_seal_initials: letter.sealInitials,
    p_theme: letter.theme,
    p_signature: letter.signature,
    p_blocks: blocks,
  });

  if (error) {
    throw new Error(error.message);
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.slug) {
    throw new Error("Could not update letter.");
  }

  return { slug: row.slug as string, blocks };
}

export async function fetchLetterBySlug(slug: string): Promise<LetterData | null> {
  const client = getClient();
  const { data, error } = await client.rpc("get_letter_by_slug", {
    p_slug: slug,
  });

  if (error) {
    throw new Error(error.message);
  }
  const row = (Array.isArray(data) ? data[0] : data) as LetterRow | undefined;
  return row ? rowToLetter(row) : null;
}

export async function fetchLetterByToken(editToken: string): Promise<LetterData | null> {
  const client = getClient();
  const { data, error } = await client.rpc("get_letter_by_token", {
    p_token: editToken,
  });

  if (error) {
    throw new Error(error.message);
  }
  const row = (Array.isArray(data) ? data[0] : data) as LetterRow | undefined;
  return row ? rowToLetter(row) : null;
}
