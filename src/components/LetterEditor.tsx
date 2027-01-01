import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  EnvelopeLiner,
  LetterBlock,
  LetterData,
  LetterFont,
  LetterTheme,
  SealStyle,
} from "../types";
import { AmbientPlayer, MUSIC_TRACKS, startAmbientMusic } from "../utils/music";
import { getYouTubeEmbedUrl } from "../utils/youtube";

interface LetterEditorProps {
  letter: LetterData;
  onChange: (updated: LetterData) => void;
  onReset: () => void;
}

const THEMES: { id: LetterTheme; label: string }[] = [
  { id: "cream", label: "Cream" },
  { id: "rose", label: "Rose" },
  { id: "sage", label: "Sage" },
  { id: "midnight", label: "Midnight" },
];

const FONTS: { id: LetterFont; label: string }[] = [
  { id: "classic", label: "Classic Serif" },
  { id: "modern", label: "Modern Clean" },
  { id: "handwritten", label: "Handwritten" },
];

const SEAL_STYLES: { id: SealStyle; label: string }[] = [
  { id: "initials", label: "Initials" },
  { id: "heart", label: "♥ Heart" },
  { id: "star", label: "★ Star" },
  { id: "flower", label: "✿ Flower" },
  { id: "diamond", label: "◆ Gem" },
];

const LINER_STYLES: { id: EnvelopeLiner; label: string }[] = [
  { id: "solid", label: "Solid" },
  { id: "floral", label: "Botanical" },
  { id: "stripes", label: "Stripes" },
  { id: "gold-dots", label: "Gold Dots" },
];

const MAX_RECORD_SECONDS = 25;

const MAX_IMAGE_DIM = 1200;

function readAndCompressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.width, img.height));
        if (scale === 1 && file.size < 450_000) {
          resolve(result);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function createBlock(type: LetterBlock["type"]): LetterBlock {
  switch (type) {
    case "heading":
      return { type: "heading", text: "New Heading", align: "center" };
    case "paragraph":
      return { type: "paragraph", text: "Write your message here...", size: "md", align: "left" };
    case "image":
      return { type: "image", src: "", alt: "", caption: "" };
    case "youtube":
      return { type: "youtube", url: "", caption: "" };
    case "divider":
      return { type: "divider" };
  }
}

export function LetterEditor({ letter, onChange, onReset }: LetterEditorProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [musicPreviewing, setMusicPreviewing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const musicPlayerRef = useRef<AmbientPlayer | null>(null);

  useEffect(() => {
    return () => {
      musicPlayerRef.current?.stop();
      if (recordTimerRef.current !== null) window.clearInterval(recordTimerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function updateMeta<K extends keyof LetterData>(key: K, value: LetterData[K]) {
    onChange({ ...letter, [key]: value });
  }

  function stopMusicPreview() {
    musicPlayerRef.current?.stop();
    musicPlayerRef.current = null;
    setMusicPreviewing(false);
  }

  function toggleMusicPreview() {
    const track = letter.musicTrack ?? "none";
    if (track === "none") return;
    if (musicPreviewing) {
      stopMusicPreview();
    } else {
      musicPlayerRef.current = startAmbientMusic(track);
      setMusicPreviewing(Boolean(musicPlayerRef.current));
    }
  }

  async function startRecording() {
    setRecordError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordError("Voice recording is not supported in this browser. Paste an audio URL instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            updateMeta("voiceNoteSrc", reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS && recorder.state !== "inactive") {
            recorder.stop();
          }
          return next;
        });
      }, 1000);
    } catch {
      setRecordError("Microphone access denied. Check browser permissions or paste an audio URL.");
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  const voiceSizeKb =
    letter.voiceNoteSrc?.startsWith("data:")
      ? Math.round((letter.voiceNoteSrc.length * 0.75) / 1024)
      : null;

  function updateBlock(index: number, nextBlock: LetterBlock) {
    const blocks = letter.blocks.map((block, i) => (i === index ? nextBlock : block));
    onChange({ ...letter, blocks });
  }

  function addBlock(type: LetterBlock["type"]) {
    onChange({ ...letter, blocks: [...letter.blocks, createBlock(type)] });
  }

  function removeBlock(index: number) {
    onChange({ ...letter, blocks: letter.blocks.filter((_, i) => i !== index) });
  }

  function moveBlock(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= letter.blocks.length) return;
    const blocks = [...letter.blocks];
    [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
    onChange({ ...letter, blocks });
  }

  async function handleImageUpload(index: number, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const dataUrl = await readAndCompressImage(file);
    const current = letter.blocks[index];
    if (current?.type === "image") {
      updateBlock(index, { ...current, src: dataUrl, alt: current.alt || file.name });
    }
  }

  return (
    <section className="editor-panel" aria-label="Letter editor">
      <div className="editor-header">
        <h1 className="editor-title">Create Your Letter</h1>
        <button type="button" className="secondary-btn" onClick={onReset}>
          Reset Draft
        </button>
      </div>

      <div className="editor-card">
        <h2 className="section-heading">Envelope &amp; Theme</h2>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">To</span>
            <input
              type="text"
              value={letter.toName}
              onChange={(e) => updateMeta("toName", e.target.value)}
              placeholder="Recipient name"
            />
          </label>
          <label className="field">
            <span className="field-label">From</span>
            <input
              type="text"
              value={letter.fromName}
              onChange={(e) => updateMeta("fromName", e.target.value)}
              placeholder="Your name"
            />
          </label>
        </div>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">Wax Seal Initials</span>
            <input
              type="text"
              value={letter.sealInitials}
              maxLength={4}
              onChange={(e) => updateMeta("sealInitials", e.target.value)}
              placeholder="A"
            />
          </label>
          <label className="field">
            <span className="field-label">Date</span>
            <input
              type="text"
              value={letter.date}
              onChange={(e) => updateMeta("date", e.target.value)}
              placeholder="January 1, 2027"
            />
          </label>
        </div>

        <label className="field">
          <span className="field-label">Cover Message (shown under envelope)</span>
          <input
            type="text"
            value={letter.coverMessage}
            onChange={(e) => updateMeta("coverMessage", e.target.value)}
            placeholder="A small note — tap the seal to open."
          />
        </label>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">Signature</span>
            <input
              type="text"
              value={letter.signature}
              onChange={(e) => updateMeta("signature", e.target.value)}
              placeholder="With love, Alex"
            />
          </label>
          <label className="field">
            <span className="field-label">Short Link Slug</span>
            <input
              type="text"
              value={letter.slug}
              onChange={(e) => updateMeta("slug", e.target.value)}
              placeholder="birthday-note"
            />
          </label>
        </div>

        <div className="field">
          <span className="field-label">Theme</span>
          <div className="pill-group" role="group" aria-label="Draft theme">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={letter.theme === t.id}
                className={`pill ${letter.theme === t.id ? "is-active" : ""}`}
                onClick={() => updateMeta("theme", t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Wax Seal Style</span>
          <div className="style-row">
            <div className="pill-group" role="group" aria-label="Wax seal style">
              {SEAL_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={(letter.sealStyle ?? "initials") === s.id}
                  className={`pill ${(letter.sealStyle ?? "initials") === s.id ? "is-active" : ""}`}
                  onClick={() => updateMeta("sealStyle", s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <label className="color-picker">
              <span>Seal Color</span>
              <input
                type="color"
                value={letter.sealColor ?? "#9d3238"}
                onChange={(e) => updateMeta("sealColor", e.target.value)}
              />
            </label>
            {letter.sealColor && (
              <button
                type="button"
                className="link-btn"
                onClick={() => updateMeta("sealColor", undefined)}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Envelope Liner Pattern</span>
          <div className="pill-group" role="group" aria-label="Envelope liner pattern">
            {LINER_STYLES.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={(letter.envelopeLiner ?? "solid") === l.id}
                className={`pill ${(letter.envelopeLiner ?? "solid") === l.id ? "is-active" : ""}`}
                onClick={() => updateMeta("envelopeLiner", l.id)}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="editor-card">
        <h2 className="section-heading">Music &amp; Voice Note</h2>

        <div className="field">
          <span className="field-label">Background Ambient Music</span>
          <div className="style-row">
            <div className="pill-group" role="group" aria-label="Background music">
              {MUSIC_TRACKS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={(letter.musicTrack ?? "none") === m.id}
                  className={`pill ${(letter.musicTrack ?? "none") === m.id ? "is-active" : ""}`}
                  onClick={() => {
                    stopMusicPreview();
                    updateMeta("musicTrack", m.id);
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {(letter.musicTrack ?? "none") !== "none" && (
              <button type="button" className="secondary-btn" onClick={toggleMusicPreview}>
                {musicPreviewing ? "Stop Preview" : "♫ Preview"}
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Short Voice Note (up to {MAX_RECORD_SECONDS}s)</span>
          <div className="field-row">
            {!isRecording ? (
              <button type="button" className="secondary-btn" onClick={startRecording}>
                🎙 Record Voice Note
              </button>
            ) : (
              <button type="button" className="primary-btn" onClick={stopRecording}>
                ⏹ Stop ({recordSeconds}s / {MAX_RECORD_SECONDS}s)
              </button>
            )}
            <input
              type="url"
              value={letter.voiceNoteSrc?.startsWith("data:") ? "" : letter.voiceNoteSrc ?? ""}
              onChange={(e) => updateMeta("voiceNoteSrc", e.target.value || undefined)}
              placeholder={
                letter.voiceNoteSrc?.startsWith("data:")
                  ? `Recorded clip loaded${voiceSizeKb ? ` (~${voiceSizeKb} KB)` : ""}`
                  : "Or paste .mp3/.m4a audio URL"
              }
            />
            {letter.voiceNoteSrc && (
              <button
                type="button"
                className="icon-btn danger"
                onClick={() => updateMeta("voiceNoteSrc", undefined)}
                aria-label="Remove voice note"
              >
                ×
              </button>
            )}
          </div>
          {recordError && <span className="field-error">{recordError}</span>}
          {letter.voiceNoteSrc && (
            <div className="voice-editor-preview">
              <audio controls src={letter.voiceNoteSrc} className="voice-audio" />
              <input
                type="text"
                value={letter.voiceNoteLabel ?? ""}
                onChange={(e) => updateMeta("voiceNoteLabel", e.target.value || undefined)}
                placeholder="Label (e.g. Press play for a birthday wish!)"
                maxLength={80}
              />
            </div>
          )}
        </div>
      </div>

      <div className="editor-card">
        <h2 className="section-heading">Style, Opening &amp; Privacy</h2>

        <div className="field">
          <span className="field-label">Letter Font</span>
          <div className="pill-group" role="group" aria-label="Letter font">
            {FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={(letter.font ?? "classic") === f.id}
                className={`pill ${(letter.font ?? "classic") === f.id ? "is-active" : ""}`}
                onClick={() => updateMeta("font", f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={Boolean(letter.confetti)}
            onChange={(e) => updateMeta("confetti", e.target.checked)}
          />
          <span>Celebrate with a subtle confetti burst when opening</span>
        </label>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">Reveal Date (Optional)</span>
            <input
              type="date"
              value={letter.revealAt ?? ""}
              onChange={(e) => updateMeta("revealAt", e.target.value || undefined)}
            />
          </label>
          <label className="field">
            <span className="field-label">4-Digit Passcode (Optional)</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={letter.passcode ?? ""}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                updateMeta("passcode", digits || undefined);
              }}
              placeholder="e.g. 2027"
            />
          </label>
        </div>

        {letter.passcode && (
          <label className="field">
            <span className="field-label">Passcode Hint (Optional)</span>
            <input
              type="text"
              value={letter.passcodeHint ?? ""}
              onChange={(e) => updateMeta("passcodeHint", e.target.value || undefined)}
              placeholder="e.g. Our anniversary year"
              maxLength={80}
            />
          </label>
        )}

        {(letter.revealAt || letter.passcode) && (
          <p className="field-note">
            Note: Reveal date and passcode act as a fun privacy lock on the envelope screen.
            {letter.passcode && letter.passcode.length < 4
              ? " Enter all 4 digits to activate the passcode lock."
              : ""}
          </p>
        )}
      </div>

      <div className="editor-card">
        <div className="section-row">
          <h2 className="section-heading">Letter Content</h2>
          <div className="pill-group" role="group" aria-label="Add content block">
            <button type="button" className="pill" onClick={() => addBlock("heading")}>
              + Heading
            </button>
            <button type="button" className="pill" onClick={() => addBlock("paragraph")}>
              + Paragraph
            </button>
            <button type="button" className="pill" onClick={() => addBlock("image")}>
              + Image
            </button>
            <button type="button" className="pill" onClick={() => addBlock("youtube")}>
              + YouTube
            </button>
            <button type="button" className="pill" onClick={() => addBlock("divider")}>
              + Divider
            </button>
          </div>
        </div>

        {letter.blocks.length === 0 && (
          <p className="empty-state">No blocks yet — add a heading or paragraph above.</p>
        )}

        <div className="block-list">
          {letter.blocks.map((block, index) => (
            <div key={index} className="block-item">
              <div className="block-toolbar">
                <span className="block-type">{block.type}</span>
                <div className="block-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => moveBlock(index, -1)}
                    disabled={index === 0}
                    aria-label="Move block up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === letter.blocks.length - 1}
                    aria-label="Move block down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => removeBlock(index)}
                    aria-label="Delete block"
                  >
                    ×
                  </button>
                </div>
              </div>

              {block.type === "heading" && (
                <div className="block-fields">
                  <input
                    type="text"
                    value={block.text}
                    onChange={(e) => updateBlock(index, { ...block, text: e.target.value })}
                    placeholder="Heading text"
                  />
                  <div className="style-row">
                    <select
                      aria-label="Heading alignment"
                      value={block.align ?? "left"}
                      onChange={(e) =>
                        updateBlock(index, {
                          ...block,
                          align: e.target.value as "left" | "center" | "right",
                        })
                      }
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                    <label className="color-picker">
                      <span>Color</span>
                      <input
                        type="color"
                        value={block.color ?? "#2c241e"}
                        onChange={(e) => updateBlock(index, { ...block, color: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              )}

              {block.type === "paragraph" && (
                <div className="block-fields">
                  <textarea
                    rows={3}
                    value={block.text}
                    onChange={(e) => updateBlock(index, { ...block, text: e.target.value })}
                    placeholder="Write your message..."
                  />
                  <div className="style-row">
                    <select
                      aria-label="Paragraph size"
                      value={block.size ?? "md"}
                      onChange={(e) =>
                        updateBlock(index, {
                          ...block,
                          size: e.target.value as "sm" | "md" | "lg",
                        })
                      }
                    >
                      <option value="sm">Small</option>
                      <option value="md">Medium</option>
                      <option value="lg">Large</option>
                    </select>
                    <select
                      aria-label="Paragraph alignment"
                      value={block.align ?? "left"}
                      onChange={(e) =>
                        updateBlock(index, {
                          ...block,
                          align: e.target.value as "left" | "center" | "right",
                        })
                      }
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                    <button
                      type="button"
                      className={`pill ${block.bold ? "is-active" : ""}`}
                      aria-pressed={Boolean(block.bold)}
                      onClick={() => updateBlock(index, { ...block, bold: !block.bold })}
                    >
                      <strong>B</strong>
                    </button>
                    <button
                      type="button"
                      className={`pill ${block.italic ? "is-active" : ""}`}
                      aria-pressed={Boolean(block.italic)}
                      onClick={() => updateBlock(index, { ...block, italic: !block.italic })}
                    >
                      <em>I</em>
                    </button>
                    <label className="color-picker">
                      <span>Color</span>
                      <input
                        type="color"
                        value={block.color ?? "#2c241e"}
                        onChange={(e) => updateBlock(index, { ...block, color: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              )}

              {block.type === "image" && (
                <div className="block-fields">
                  <div className="field-row">
                    <input
                      type="url"
                      value={block.src.startsWith("data:") ? "" : block.src}
                      onChange={(e) => updateBlock(index, { ...block, src: e.target.value })}
                      placeholder={
                        block.src.startsWith("data:")
                          ? "Local image loaded (paste URL to replace)"
                          : "https://... image URL"
                      }
                    />
                    <label className="secondary-btn file-btn">
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(index, e)}
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={block.caption ?? ""}
                    onChange={(e) => updateBlock(index, { ...block, caption: e.target.value })}
                    placeholder="Optional caption"
                  />
                </div>
              )}

              {block.type === "youtube" && (
                <div className="block-fields">
                  <input
                    type="url"
                    value={block.url}
                    onChange={(e) => updateBlock(index, { ...block, url: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                  {block.url.trim() && !getYouTubeEmbedUrl(block.url) && (
                    <span className="field-error">
                      Enter a valid youtube.com or youtu.be video link.
                    </span>
                  )}
                  <input
                    type="text"
                    value={block.caption ?? ""}
                    onChange={(e) => updateBlock(index, { ...block, caption: e.target.value })}
                    placeholder="Optional caption"
                  />
                </div>
              )}

              {block.type === "divider" && (
                <p className="block-hint">Horizontal divider line</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
