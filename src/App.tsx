import { useEffect, useRef, useState } from "react";
import { EnvelopeView } from "./components/EnvelopeView";
import { LetterEditor } from "./components/LetterEditor";
import { LetterView } from "./components/LetterView";
import { QrExportPanel } from "./components/QrExportPanel";
import { SAMPLE_LETTERS } from "./data/sampleLetters";
import {
  fetchLetterBySlug,
  fetchLetterByToken,
  isSupabaseConfigured,
  publishLetter,
  updateLetterByToken,
} from "./lib/supabase";
import { LetterData, LetterTheme } from "./types";

const DRAFT_STORAGE_KEY = "sealed.draft.v1";

const THEMES: { id: LetterTheme; label: string }[] = [
  { id: "cream", label: "Cream" },
  { id: "rose", label: "Rose" },
  { id: "sage", label: "Sage" },
  { id: "midnight", label: "Midnight" },
];

type ParsedRoute =
  | { kind: "home" }
  | { kind: "view"; slug: string }
  | { kind: "edit"; token: string };

function parseHashRoute(): ParsedRoute {
  const hash = window.location.hash.replace(/^#/, "");
  const viewMatch = hash.match(/^\/l\/([A-Za-z0-9_-]+)$/);
  if (viewMatch) {
    return { kind: "view", slug: viewMatch[1] };
  }
  const editMatch = hash.match(/^\/edit\/([A-Za-z0-9_-]+)$/);
  if (editMatch) {
    return { kind: "edit", token: editMatch[1] };
  }
  return { kind: "home" };
}

function getPublicBaseUrl(): string {
  const configured = import.meta.env.VITE_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return configured || window.location.origin;
}

function buildShareUrl(slug: string): string {
  return `${getPublicBaseUrl()}/#/l/${slug}`;
}

function buildEditUrl(token: string): string {
  return `${getPublicBaseUrl()}/#/edit/${token}`;
}

function createDefaultDraft(): LetterData {
  return {
    slug: "my-gift-letter",
    title: "My Custom Letter",
    date: new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
    toName: "Alex",
    fromName: "You",
    coverMessage: "A small note just for you — tap the seal to open.",
    sealInitials: "Y",
    theme: "cream",
    signature: "With love, You",
    blocks: [
      {
        type: "heading",
        text: "A Little Surprise",
        align: "center",
      },
      {
        type: "paragraph",
        text: "Write something personal here, add photos or a YouTube video, then publish to get your shareable QR code.",
        size: "md",
        align: "left",
      },
    ],
  };
}

function loadDraft(): LetterData {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return createDefaultDraft();
    const parsed = JSON.parse(raw) as Partial<LetterData>;
    if (!parsed || !Array.isArray(parsed.blocks)) return createDefaultDraft();
    return { ...createDefaultDraft(), ...parsed };
  } catch {
    return createDefaultDraft();
  }
}

export default function App() {
  const [route, setRoute] = useState<ParsedRoute>(parseHashRoute);
  const [mode, setMode] = useState<"preview" | "create">("preview");
  const [selectedSlug, setSelectedSlug] = useState(SAMPLE_LETTERS[0].slug);
  const [themeOverride, setThemeOverride] = useState<LetterTheme | null>(null);
  const [stage, setStage] = useState<"envelope" | "opening" | "letter">("envelope");
  const [draft, setDraft] = useState<LetterData>(loadDraft);
  const [createTab, setCreateTab] = useState<"envelope" | "letter" | "qr">("envelope");

  // Shared / cloud viewer state
  const [sharedLetter, setSharedLetter] = useState<LetterData | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  // Publish / edit-token state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [activeEditToken, setActiveEditToken] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"share" | "edit" | null>(null);

  const openTimerRef = useRef<number | null>(null);

  const baseLetter =
    SAMPLE_LETTERS.find((item) => item.slug === selectedSlug) ?? SAMPLE_LETTERS[0];
  const activeTheme =
    route.kind === "view" && sharedLetter
      ? sharedLetter.theme
      : mode === "create"
        ? draft.theme
        : themeOverride ?? baseLetter.theme;
  const previewLetter = { ...baseLetter, theme: activeTheme };
  const publishedShareUrl = publishedSlug ? buildShareUrl(publishedSlug) : null;
  const publishedEditUrl = activeEditToken ? buildEditUrl(activeEditToken) : null;

  function clearOpenTimer() {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      clearOpenTimer();
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      clearOpenTimer();
      setStage("envelope");
      setRoute(parseHashRoute());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors (e.g., very large embedded images)
    }
  }, [draft]);

  // Load letter when visiting #/l/<slug> or #/edit/<token>
  useEffect(() => {
    let cancelled = false;

    if (route.kind === "view") {
      setSharedLetter(null);
      setCloudError(null);
      if (!isSupabaseConfigured) {
        setCloudError("Cloud storage is not configured in this build yet.");
        return;
      }
      setLoadingCloud(true);
      fetchLetterBySlug(route.slug)
        .then((result) => {
          if (cancelled) return;
          if (!result) {
            setCloudError("This letter could not be found.");
          } else {
            setSharedLetter(result);
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setCloudError(err instanceof Error ? err.message : "Could not load letter.");
        })
        .finally(() => {
          if (!cancelled) setLoadingCloud(false);
        });
    } else if (route.kind === "edit") {
      setMode("create");
      setCloudError(null);
      if (!isSupabaseConfigured) {
        setSaveError("Cloud storage is not configured in this build yet.");
        return;
      }
      setLoadingCloud(true);
      fetchLetterByToken(route.token)
        .then((result) => {
          if (cancelled) return;
          if (!result) {
            setSaveError("Edit link is invalid or letter no longer exists.");
          } else {
            setDraft(result);
            setPublishedSlug(result.slug);
            setActiveEditToken(route.token);
            setSaveError(null);
          }
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setSaveError(err instanceof Error ? err.message : "Could not load letter for editing.");
        })
        .finally(() => {
          if (!cancelled) setLoadingCloud(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [route]);

  function handleSelectMode(nextMode: "preview" | "create") {
    clearOpenTimer();
    if (route.kind !== "home") {
      window.location.hash = "";
    }
    setMode(nextMode);
    setStage("envelope");
  }

  function handleSelectSample(slug: string) {
    clearOpenTimer();
    setSelectedSlug(slug);
    setThemeOverride(null);
    setStage("envelope");
  }

  function handleOpen() {
    clearOpenTimer();
    setStage("opening");
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      if (route.kind !== "view" && mode === "create") {
        setCreateTab("letter");
        setStage("envelope");
      } else {
        setStage("letter");
      }
    }, 900);
  }

  function handleClose() {
    clearOpenTimer();
    if (route.kind !== "view" && mode === "create") {
      setCreateTab("envelope");
    }
    setStage("envelope");
  }

  function handleResetDraft() {
    const fresh = createDefaultDraft();
    setDraft(fresh);
    setPublishedSlug(null);
    setActiveEditToken(null);
    setSaveError(null);
    setCreateTab("envelope");
    setStage("envelope");
    if (route.kind === "edit") {
      window.location.hash = "";
    }
  }

  async function handlePublishOrUpdate() {
    setSaveError(null);
    setIsSaving(true);
    try {
      if (activeEditToken) {
        const result = await updateLetterByToken(activeEditToken, draft);
        setDraft((prev) => ({ ...prev, slug: result.slug, blocks: result.blocks }));
        setPublishedSlug(result.slug);
      } else {
        const result = await publishLetter(draft);
        setDraft((prev) => ({ ...prev, slug: result.slug, blocks: result.blocks }));
        setPublishedSlug(result.slug);
        setActiveEditToken(result.editToken);
        setCreateTab("qr");
      }
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Could not save letter.");
    } finally {
      setIsSaving(false);
    }
  }

  async function copyLink(url: string, key: "share" | "edit") {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  }

  function handleDownloadLinksBackup() {
    if (!publishedShareUrl || !publishedEditUrl) return;
    const lines = [
      "Sealed — Your Letter Links Backup",
      "=================================",
      `To: ${draft.toName}`,
      `From: ${draft.fromName}`,
      `Date: ${draft.date}`,
      "",
      `Shareable Link (for QR code):`,
      publishedShareUrl,
      "",
      `Private Edit Link (KEEP THIS SECRET!):`,
      publishedEditUrl,
    ];
    if (draft.revealAt) {
      lines.push("", `Reveal Date: ${draft.revealAt}`);
    }
    if (draft.passcode && /^\d{4}$/.test(draft.passcode)) {
      lines.push(`Passcode: ${draft.passcode}`);
      if (draft.passcodeHint) lines.push(`Passcode Hint: ${draft.passcodeHint}`);
    }
    lines.push(
      "",
      "Tip: Anyone with the Private Edit Link can edit this letter anytime,",
      "even after the QR code has already been printed."
    );
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sealed-${publishedSlug ?? "letter"}-links.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Dedicated recipient viewer for shared QR links (#/l/<slug>)
  if (route.kind === "view") {
    return (
      <div className="app-shell" data-theme={activeTheme}>
        <main className="stage-container">
          {loadingCloud && <p className="status-message">Opening your envelope...</p>}
          {!loadingCloud && cloudError && (
            <div className="status-card">
              <h2>Unable to Open Letter</h2>
              <p>{cloudError}</p>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  window.location.hash = "";
                }}
              >
                Go Home
              </button>
            </div>
          )}
          {!loadingCloud && sharedLetter && stage === "letter" && (
            <LetterView letter={sharedLetter} onClose={handleClose} />
          )}
          {!loadingCloud && sharedLetter && stage !== "letter" && (
            <EnvelopeView
              letter={sharedLetter}
              isOpening={stage === "opening"}
              onOpen={handleOpen}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell" data-theme={activeTheme}>
      <header className="preview-bar no-print">
        <div className="brand-group">
          <div className="brand">Sealed</div>
          <div className="pill-group" role="tablist" aria-label="App mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "preview"}
              className={`pill ${mode === "preview" ? "is-active" : ""}`}
              onClick={() => handleSelectMode("preview")}
            >
              Samples
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "create"}
              className={`pill ${mode === "create" ? "is-active" : ""}`}
              onClick={() => handleSelectMode("create")}
            >
              Create Letter
            </button>
          </div>
        </div>

        {mode === "preview" && (
          <div className="controls">
            <div className="pill-group" role="group" aria-label="Sample letters">
              {SAMPLE_LETTERS.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  aria-pressed={item.slug === selectedSlug}
                  className={`pill ${item.slug === selectedSlug ? "is-active" : ""}`}
                  onClick={() => handleSelectSample(item.slug)}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="pill-group" role="group" aria-label="Envelope theme">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={t.id === activeTheme}
                  className={`pill ${t.id === activeTheme ? "is-active" : ""}`}
                  onClick={() => setThemeOverride(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {mode === "preview" ? (
        <main className="stage-container">
          {stage === "letter" ? (
            <LetterView letter={previewLetter} onClose={handleClose} />
          ) : (
            <EnvelopeView
              letter={previewLetter}
              isOpening={stage === "opening"}
              onOpen={handleOpen}
            />
          )}
        </main>
      ) : (
        <main className="create-layout">
          <div className="editor-column no-print">
            <div className="publish-card">
              <div className="publish-row">
                <div>
                  <h2 className="section-heading">
                    {activeEditToken ? "Editing Published Letter" : "Cloud Save & Share"}
                  </h2>
                  <p className="publish-sub">
                    {isSupabaseConfigured
                      ? activeEditToken
                        ? "Changes update the live link without changing the printed QR code."
                        : "Uploads images to Supabase Storage and creates a permanent link + secret edit link."
                      : "Local draft mode — add Supabase keys in .env.local to enable shareable links."}
                  </p>
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={!isSupabaseConfigured || isSaving || loadingCloud}
                  onClick={handlePublishOrUpdate}
                >
                  {isSaving
                    ? "Saving..."
                    : activeEditToken
                      ? "Update Letter"
                      : "Save & Publish"}
                </button>
              </div>

              {loadingCloud && <p className="publish-sub">Loading saved letter...</p>}
              {saveError && <p className="field-error">{saveError}</p>}

              {publishedShareUrl && publishedEditUrl && (
                <div className="published-links">
                  <div className="link-box">
                    <span className="field-label">Shareable Link (for QR code)</span>
                    <div className="field-row">
                      <input type="text" readOnly value={publishedShareUrl} />
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => copyLink(publishedShareUrl, "share")}
                      >
                        {copiedKey === "share" ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                  <div className="link-box">
                    <span className="field-label">Private Edit Link (save this!)</span>
                    <div className="field-row">
                      <input type="text" readOnly value={publishedEditUrl} />
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => copyLink(publishedEditUrl, "edit")}
                      >
                        {copiedKey === "edit" ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                  <div className="backup-row">
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={handleDownloadLinksBackup}
                    >
                      Download Links Backup (.txt)
                    </button>
                  </div>
                </div>
              )}
            </div>

            <LetterEditor
              letter={draft}
              onChange={setDraft}
              onReset={handleResetDraft}
            />
          </div>

          <section className="live-pane" aria-label="Live preview and QR export">
            <div className="pill-group live-tabs no-print" role="tablist" aria-label="Preview view">
              <button
                type="button"
                role="tab"
                aria-selected={createTab === "envelope"}
                className={`pill ${createTab === "envelope" ? "is-active" : ""}`}
                onClick={() => {
                  clearOpenTimer();
                  setStage("envelope");
                  setCreateTab("envelope");
                }}
              >
                Envelope Preview
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={createTab === "letter"}
                className={`pill ${createTab === "letter" ? "is-active" : ""}`}
                onClick={() => {
                  clearOpenTimer();
                  setStage("envelope");
                  setCreateTab("letter");
                }}
              >
                Letter Preview
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={createTab === "qr"}
                className={`pill ${createTab === "qr" ? "is-active" : ""}`}
                onClick={() => {
                  clearOpenTimer();
                  setStage("envelope");
                  setCreateTab("qr");
                }}
              >
                QR Code Export
              </button>
            </div>

            <div className="live-stage">
              {createTab === "envelope" && (
                <EnvelopeView
                  letter={draft}
                  isOpening={stage === "opening"}
                  onOpen={handleOpen}
                  isPreview
                />
              )}
              {createTab === "letter" && (
                <LetterView letter={draft} onClose={handleClose} />
              )}
              {createTab === "qr" && (
                <QrExportPanel letter={draft} publishedUrl={publishedShareUrl} />
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
