import { ChangeEvent } from "react";
import { LetterBlock, LetterData, LetterTheme } from "../types";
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
  function updateMeta<K extends keyof LetterData>(key: K, value: LetterData[K]) {
    onChange({ ...letter, [key]: value });
  }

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
