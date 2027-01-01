import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  EnvelopeLiner,
  LetterBlock,
  LetterData,
  LetterFont,
  LetterTheme,
  MusicTrack,
  SealStyle,
} from "../types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const STORAGE_BUCKET = "letter-images";

interface MetaBlock {
  type: "__meta__";
  font?: LetterFont;
  confetti?: boolean;
  revealAt?: string;
  passcode?: string;
  passcodeHint?: string;
  sealStyle?: SealStyle;
  sealColor?: string;
  envelopeLiner?: EnvelopeLiner;
  musicTrack?: MusicTrack;
  voiceNoteSrc?: string;
  voiceNoteLabel?: string;
}

type StoredBlock = LetterBlock | MetaBlock;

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
  blocks: StoredBlock[];
}

function packBlocksWithMeta(letter: LetterData, blocks: LetterBlock[]): StoredBlock[] {
  const hasMeta =
    (letter.font && letter.font !== "classic") ||
    Boolean(letter.confetti) ||
    Boolean(letter.revealAt?.trim()) ||
    Boolean(letter.passcode?.trim()) ||
    Boolean(letter.passcodeHint?.trim()) ||
    (letter.sealStyle && letter.sealStyle !== "initials") ||
    Boolean(letter.sealColor?.trim()) ||
    (letter.envelopeLiner && letter.envelopeLiner !== "solid") ||
    (letter.musicTrack && letter.musicTrack !== "none") ||
    Boolean(letter.voiceNoteSrc?.trim()) ||
    Boolean(letter.voiceNoteLabel?.trim());

  if (!hasMeta) return blocks;

  const meta: MetaBlock = {
    type: "__meta__",
    ...(letter.font && letter.font !== "classic" ? { font: letter.font } : {}),
    ...(letter.confetti ? { confetti: true } : {}),
    ...(letter.revealAt?.trim() ? { revealAt: letter.revealAt.trim() } : {}),
    ...(letter.passcode?.trim() ? { passcode: letter.passcode.trim() } : {}),
    ...(letter.passcodeHint?.trim() ? { passcodeHint: letter.passcodeHint.trim() } : {}),
    ...(letter.sealStyle && letter.sealStyle !== "initials" ? { sealStyle: letter.sealStyle } : {}),
    ...(letter.sealColor?.trim() ? { sealColor: letter.sealColor.trim() } : {}),
    ...(letter.envelopeLiner && letter.envelopeLiner !== "solid"
      ? { envelopeLiner: letter.envelopeLiner }
      : {}),
    ...(letter.musicTrack && letter.musicTrack !== "none"
      ? { musicTrack: letter.musicTrack }
      : {}),
    ...(letter.voiceNoteSrc?.trim() ? { voiceNoteSrc: letter.voiceNoteSrc.trim() } : {}),
    ...(letter.voiceNoteLabel?.trim() ? { voiceNoteLabel: letter.voiceNoteLabel.trim() } : {}),
  };

  return [meta, ...blocks];
}

function rowToLetter(row: LetterRow): LetterData {
  const validThemes: LetterTheme[] = ["cream", "rose", "sage", "midnight"];
  const validFonts: LetterFont[] = ["classic", "modern", "handwritten"];
  const validSeals: SealStyle[] = ["initials", "heart", "star", "flower", "diamond"];
  const validLiners: EnvelopeLiner[] = ["solid", "floral", "stripes", "gold-dots"];
  const validMusic: MusicTrack[] = ["none", "music-box", "soft-piano", "dreamy-harp"];
  const theme = validThemes.includes(row.theme as LetterTheme)
    ? (row.theme as LetterTheme)
    : "cream";

  const rawBlocks = Array.isArray(row.blocks) ? row.blocks : [];
  let meta: MetaBlock | undefined;
  const contentBlocks: LetterBlock[] = [];

  for (const item of rawBlocks) {
    if (item && typeof item === "object" && "type" in item && item.type === "__meta__") {
      meta = item as MetaBlock;
    } else {
      contentBlocks.push(item as LetterBlock);
    }
  }

  const font =
    meta?.font && validFonts.includes(meta.font) ? meta.font : undefined;
  const sealStyle =
    meta?.sealStyle && validSeals.includes(meta.sealStyle) ? meta.sealStyle : undefined;
  const envelopeLiner =
    meta?.envelopeLiner && validLiners.includes(meta.envelopeLiner)
      ? meta.envelopeLiner
      : undefined;
  const musicTrack =
    meta?.musicTrack && validMusic.includes(meta.musicTrack) ? meta.musicTrack : undefined;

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
    blocks: contentBlocks,
    ...(font ? { font } : {}),
    ...(meta?.confetti ? { confetti: true } : {}),
    ...(meta?.revealAt ? { revealAt: meta.revealAt } : {}),
    ...(meta?.passcode ? { passcode: meta.passcode } : {}),
    ...(meta?.passcodeHint ? { passcodeHint: meta.passcodeHint } : {}),
    ...(sealStyle ? { sealStyle } : {}),
    ...(meta?.sealColor ? { sealColor: meta.sealColor } : {}),
    ...(envelopeLiner ? { envelopeLiner } : {}),
    ...(musicTrack ? { musicTrack } : {}),
    ...(meta?.voiceNoteSrc ? { voiceNoteSrc: meta.voiceNoteSrc } : {}),
    ...(meta?.voiceNoteLabel ? { voiceNoteLabel: meta.voiceNoteLabel } : {}),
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
  const storedBlocks = packBlocksWithMeta(letter, blocks);

  const { data, error } = await client.rpc("create_letter", {
    p_title: letter.title,
    p_date: letter.date,
    p_to_name: letter.toName,
    p_from_name: letter.fromName,
    p_cover_message: letter.coverMessage,
    p_seal_initials: letter.sealInitials,
    p_theme: letter.theme,
    p_signature: letter.signature,
    p_blocks: storedBlocks,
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
  const storedBlocks = packBlocksWithMeta(letter, blocks);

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
    p_blocks: storedBlocks,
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
