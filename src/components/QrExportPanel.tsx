import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { LetterData, LetterTheme } from "../types";

interface QrExportPanelProps {
  letter: LetterData;
  publishedUrl?: string | null;
}

type PrintTemplate = "card" | "tag" | "postcard" | "insert" | "sticker";
type QrFrame = "none" | "border" | "banner";
type QrCenterIcon = "none" | "heart" | "star" | "initials";

const THEME_DARK_COLORS: Record<LetterTheme, string> = {
  cream: "#2c241e",
  rose: "#5e1f33",
  sage: "#233524",
  midnight: "#1b2436",
};

function sanitizeSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "my-letter"
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function injectCenterIconIntoSvg(
  svg: string,
  icon: QrCenterIcon,
  initials: string,
  accentColor: string
): string {
  if (icon === "none") return svg;
  const viewBoxMatch = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const size = viewBoxMatch ? Number(viewBoxMatch[1]) : 41;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.14;
  const glyph =
    icon === "heart"
      ? "♥"
      : icon === "star"
        ? "★"
        : escapeXml((initials || "S").slice(0, 3));
  const fontSize = icon === "initials" ? r * 0.85 : r * 1.15;

  const badge = `<circle cx="${cx}" cy="${cy}" r="${r * 1.15}" fill="#ffffff"/><circle cx="${cx}" cy="${cy}" r="${r * 0.92}" fill="${accentColor}"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Georgia, serif" font-weight="700" font-size="${fontSize}" fill="#ffffff">${glyph}</text></svg>`;
  return svg.replace(/<\/svg>\s*$/, badge);
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function QrExportPanel({ letter, publishedUrl }: QrExportPanelProps) {
  const defaultOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";
  const safeSlug = sanitizeSlug(letter.slug);
  const [targetUrl, setTargetUrl] = useState(
    publishedUrl || `${defaultOrigin}/#/l/${safeSlug}`
  );
  const [caption, setCaption] = useState("Scan to open your letter");
  const [colorMode, setColorMode] = useState<"black" | "theme">("black");
  const [template, setTemplate] = useState<PrintTemplate>("card");
  const [qrFrame, setQrFrame] = useState<QrFrame>("banner");
  const [centerIcon, setCenterIcon] = useState<QrCenterIcon>("heart");
  const [svgMarkup, setSvgMarkup] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const darkColor = colorMode === "black" ? "#111111" : THEME_DARK_COLORS[letter.theme];
  const accentColor = letter.sealColor || THEME_DARK_COLORS[letter.theme];
  const isLocalhost =
    targetUrl.includes("localhost") ||
    targetUrl.includes("127.0.0.1") ||
    targetUrl.startsWith("http://");

  useEffect(() => {
    if (publishedUrl) {
      setTargetUrl(publishedUrl);
      return;
    }
    setTargetUrl((prev) => {
      if (prev.startsWith(`${defaultOrigin}/#/l/`)) {
        return `${defaultOrigin}/#/l/${safeSlug}`;
      }
      return prev;
    });
  }, [defaultOrigin, safeSlug, publishedUrl]);

  useEffect(() => {
    let active = true;
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setSvgMarkup("");
      setError("Enter a URL to generate a QR code.");
      return;
    }

    QRCode.toString(trimmed, {
      type: "svg",
      errorCorrectionLevel: "H",
      margin: 2,
      color: {
        dark: darkColor,
        light: "#ffffff",
      },
    })
      .then((svg) => {
        if (!active) return;
        setSvgMarkup(injectCenterIconIntoSvg(svg, centerIcon, letter.sealInitials, accentColor));
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setSvgMarkup("");
        setError(err instanceof Error ? err.message : "Could not generate QR code.");
      });

    return () => {
      active = false;
    };
  }, [targetUrl, darkColor, centerIcon, letter.sealInitials, accentColor]);

  function handleDownloadSvg() {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl, `sealed-${safeSlug}.svg`);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  async function handleDownloadPng() {
    if (!svgMarkup) return;
    try {
      const size = 1024;
      const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Could not render SVG to PNG."));
        img.src = svgUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      URL.revokeObjectURL(svgUrl);
      triggerDownload(canvas.toDataURL("image/png"), `sealed-${safeSlug}.png`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not export PNG.");
    }
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(targetUrl.trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function handlePrintCard() {
    const cleanup = () => {
      document.body.removeAttribute("data-print-target");
      window.removeEventListener("afterprint", cleanup);
    };
    document.body.setAttribute("data-print-target", "qr");
    window.addEventListener("afterprint", cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  }

  const qrElement = (extraClass = "") => (
    <div className={`qr-frame frame-${qrFrame} ${extraClass}`}>
      <div
        className="qr-preview-box"
        role="img"
        aria-label={`QR code pointing to ${targetUrl}`}
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
      {qrFrame === "banner" && <span className="qr-banner-label">Scan Me</span>}
    </div>
  );

  return (
    <div className="qr-panel">
      {template === "card" && (
        <div className="qr-card-print template-card">
          <p className="qr-card-to">For {letter.toName || "Someone Special"}</p>
          {qrElement()}
          {caption.trim() && <p className="qr-card-caption">{caption}</p>}
          <p className="qr-card-from">From {letter.fromName || "You"}</p>
        </div>
      )}

      {template === "tag" && (
        <div className="qr-card-print template-tag">
          <span className="tag-hole" aria-hidden="true" />
          <p className="tag-eyebrow">A note for</p>
          <p className="qr-card-to">{letter.toName || "Someone Special"}</p>
          {qrElement("tag-qr")}
          {caption.trim() && <p className="qr-card-caption">{caption}</p>}
          <p className="qr-card-from">From {letter.fromName || "You"}</p>
        </div>
      )}

      {template === "postcard" && (
        <div className="qr-card-print template-postcard">
          <div className="postcard-left">
            <p className="tag-eyebrow">Sealed Letter</p>
            <p className="postcard-to">For {letter.toName || "Someone Special"}</p>
            <p className="postcard-message">{letter.coverMessage}</p>
            <p className="qr-card-from">With love, {letter.fromName || "You"}</p>
          </div>
          <div className="postcard-divider" aria-hidden="true" />
          <div className="postcard-right">
            {qrElement("postcard-qr")}
            {caption.trim() && <p className="qr-card-caption">{caption}</p>}
          </div>
        </div>
      )}

      {template === "insert" && (
        <div className="qr-card-print template-insert">
          <div className="insert-inner">
            <p className="tag-eyebrow">Special Delivery</p>
            <p className="qr-card-to">{letter.toName || "Guest"}</p>
            <p className="postcard-message">{letter.coverMessage}</p>
            {qrElement("insert-qr")}
            {caption.trim() && <p className="qr-card-caption">{caption}</p>}
            <p className="qr-card-from">{letter.fromName || "Your Hosts"}</p>
          </div>
        </div>
      )}

      {template === "sticker" && (
        <div className="qr-card-print template-sticker">
          {qrElement("sticker-qr")}
          <p className="sticker-label">{caption.trim() || "Scan to open"}</p>
        </div>
      )}

      {error && <p className="field-error">{error}</p>}

      <div className="qr-controls no-print">
        <div className="field">
          <span className="field-label">Print Template</span>
          <div className="pill-group" role="group" aria-label="Print template">
            {(
              [
                ["card", "Standard Card"],
                ["tag", "Gift Tag"],
                ["postcard", "Postcard (A6)"],
                ["insert", "Wedding Insert"],
                ["sticker", "Mini Sticker"],
              ] as [PrintTemplate, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`pill ${template === id ? "is-active" : ""}`}
                aria-pressed={template === id}
                onClick={() => setTemplate(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="field-grid">
          <div className="field">
            <span className="field-label">QR Frame</span>
            <div className="pill-group" role="group" aria-label="QR frame">
              {(
                [
                  ["none", "None"],
                  ["border", "Border"],
                  ["banner", "Scan Me"],
                ] as [QrFrame, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`pill ${qrFrame === id ? "is-active" : ""}`}
                  aria-pressed={qrFrame === id}
                  onClick={() => setQrFrame(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Center Icon (Level H)</span>
            <div className="pill-group" role="group" aria-label="QR center icon">
              {(
                [
                  ["none", "None"],
                  ["heart", "♥"],
                  ["star", "★"],
                  ["initials", "Initials"],
                ] as [QrCenterIcon, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`pill ${centerIcon === id ? "is-active" : ""}`}
                  aria-pressed={centerIcon === id}
                  onClick={() => setCenterIcon(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="field">
          <span className="field-label">Target URL encoded in QR</span>
          <div className="field-row">
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://your-domain.com/#/l/a7x9k2"
            />
            <button type="button" className="secondary-btn" onClick={handleCopyUrl}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </label>

        {isLocalhost && (
          <p className="qr-note">
            Note: Printed QR codes are permanent. Before printing a real gift, swap in your
            deployed HTTPS domain.
          </p>
        )}

        <label className="field">
          <span className="field-label">Print card label</span>
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Scan to open your letter"
            maxLength={60}
          />
        </label>

        <div className="field">
          <span className="field-label">QR ink color</span>
          <div className="pill-group">
            <button
              type="button"
              className={`pill ${colorMode === "black" ? "is-active" : ""}`}
              aria-pressed={colorMode === "black"}
              onClick={() => setColorMode("black")}
            >
              Classic Black (Best for Print)
            </button>
            <button
              type="button"
              className={`pill ${colorMode === "theme" ? "is-active" : ""}`}
              aria-pressed={colorMode === "theme"}
              onClick={() => setColorMode("theme")}
            >
              Match Theme
            </button>
          </div>
        </div>

        <div className="qr-actions">
          <button
            type="button"
            className="primary-btn"
            onClick={handleDownloadSvg}
            disabled={!svgMarkup}
          >
            Download SVG
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleDownloadPng}
            disabled={!svgMarkup}
          >
            Download PNG (1024px)
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handlePrintCard}
            disabled={!svgMarkup}
          >
            Print Card
          </button>
        </div>
      </div>
    </div>
  );
}
