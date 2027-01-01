import { useEffect, useRef, useState } from "react";
import { LetterBlock, LetterData } from "../types";
import { AmbientPlayer, startAmbientMusic } from "../utils/music";
import { getYouTubeEmbedUrl } from "../utils/youtube";

interface LetterViewProps {
  letter: LetterData;
  onClose: () => void;
}

function renderBlock(block: LetterBlock, index: number) {
  switch (block.type) {
    case "heading":
      return (
        <h2
          key={index}
          className="letter-heading"
          style={{
            textAlign: block.align ?? "left",
            color: block.color,
          }}
        >
          {block.text}
        </h2>
      );
    case "paragraph":
      return (
        <p
          key={index}
          className={`letter-paragraph size-${block.size ?? "md"}`}
          style={{
            textAlign: block.align ?? "left",
            color: block.color,
            fontStyle: block.italic ? "italic" : "normal",
            fontWeight: block.bold ? 600 : 400,
          }}
        >
          {block.text}
        </p>
      );
    case "image":
      if (!block.src) return null;
      return (
        <figure key={index} className="letter-figure">
          <img src={block.src} alt={block.alt ?? ""} className="letter-image" />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case "youtube": {
      const embedUrl = getYouTubeEmbedUrl(block.url);
      if (!embedUrl) return null;
      return (
        <figure key={index} className="letter-figure">
          <div className="video-wrapper">
            <iframe
              src={embedUrl}
              title={block.caption ?? "Embedded YouTube video"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    }
    case "divider":
      return <hr key={index} className="letter-divider" />;
  }
}

export function LetterView({ letter, onClose }: LetterViewProps) {
  const [musicPlaying, setMusicPlaying] = useState(false);
  const playerRef = useRef<AmbientPlayer | null>(null);
  const hasMusic = Boolean(letter.musicTrack && letter.musicTrack !== "none");

  useEffect(() => {
    return () => {
      playerRef.current?.stop();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    playerRef.current?.stop();
    playerRef.current = null;
    setMusicPlaying(false);
  }, [letter.musicTrack, letter.slug]);

  function toggleMusic() {
    if (!hasMusic || !letter.musicTrack) return;
    if (musicPlaying) {
      playerRef.current?.stop();
      playerRef.current = null;
      setMusicPlaying(false);
    } else {
      playerRef.current = startAmbientMusic(letter.musicTrack);
      setMusicPlaying(Boolean(playerRef.current));
    }
  }

  function handleSavePdfCopy() {
    const cleanup = () => {
      document.body.removeAttribute("data-print-target");
      window.removeEventListener("afterprint", cleanup);
    };
    document.body.setAttribute("data-print-target", "letter");
    window.addEventListener("afterprint", cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  }

  return (
    <article className="letter-card letter-printable" data-font={letter.font ?? "classic"}>
      <div className="letter-topbar">
        <span className="letter-meta-badge">
          From {letter.fromName} &middot; To {letter.toName}
        </span>
        <div className="letter-topbar-right">
          {hasMusic && (
            <button
              type="button"
              className={`music-pill no-print ${musicPlaying ? "is-playing" : ""}`}
              onClick={toggleMusic}
              aria-pressed={musicPlaying}
            >
              {musicPlaying ? "♫ Mute Music" : "♫ Play Music"}
            </button>
          )}
          <span className="letter-date">{letter.date}</span>
        </div>
      </div>

      {letter.voiceNoteSrc && (
        <div className="voice-note-card no-print">
          <span className="voice-note-label">
            🎙 {letter.voiceNoteLabel?.trim() || "Voice note from " + (letter.fromName || "sender")}
          </span>
          <audio controls preload="metadata" src={letter.voiceNoteSrc} className="voice-audio" />
        </div>
      )}

      <div className="letter-body">{letter.blocks.map(renderBlock)}</div>

      <footer className="letter-footer">
        <p className="letter-signature">{letter.signature}</p>
        <div className="letter-footer-actions no-print">
          <button type="button" className="fold-btn" onClick={handleSavePdfCopy}>
            Save Copy (PDF)
          </button>
          <button type="button" className="fold-btn" onClick={onClose}>
            Fold back into envelope
          </button>
        </div>
      </footer>
    </article>
  );
}
