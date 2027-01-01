import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { LetterData, LetterTheme } from "../types";

interface QrExportPanelProps {
  letter: LetterData;
  publishedUrl?: string | null;
}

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
  const [svgMarkup, setSvgMarkup] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const darkColor = colorMode === "black" ? "#111111" : THEME_DARK_COLORS[letter.theme];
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
        setSvgMarkup(svg);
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
  }, [targetUrl, darkColor]);

  function handleDownloadSvg() {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl, `sealed-${safeSlug}.svg`);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  async function handleDownloadPng() {
    const trimmed = targetUrl.trim();
    if (!trimmed) return;
    try {
      const dataUrl = await QRCode.toDataURL(trimmed, {
        errorCorrectionLevel: "H",
        width: 1024,
        margin: 2,
        color: {
          dark: darkColor,
          light: "#ffffff",
        },
      });
      triggerDownload(dataUrl, `sealed-${safeSlug}.png`);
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

  return (
    <div className="qr-panel">
      <div className="qr-card-print">
        <p className="qr-card-to">For {letter.toName || "Someone Special"}</p>
        <div
          className="qr-preview-box"
          role="img"
          aria-label={`QR code pointing to ${targetUrl}`}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
        {caption.trim() && <p className="qr-card-caption">{caption}</p>}
        <p className="qr-card-from">From {letter.fromName || "You"}</p>
      </div>

      {error && <p className="field-error">{error}</p>}

      <div className="qr-controls no-print">
        <label className="field">
          <span className="field-label">Target URL encoded in QR</span>
          <div className="field-row">
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://your-domain.com/l/a7x9k2"
            />
            <button type="button" className="secondary-btn" onClick={handleCopyUrl}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </label>

        {isLocalhost && (
          <p className="qr-note">
            Note: Printed QR codes are permanent. Before printing a real gift, swap in your
            deployed HTTPS domain (Phase 3/4).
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
          <span className="field-label">QR ink color (High error correction H)</span>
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
            onClick={() => window.print()}
            disabled={!svgMarkup}
          >
            Print Card
          </button>
        </div>
      </div>
    </div>
  );
}
