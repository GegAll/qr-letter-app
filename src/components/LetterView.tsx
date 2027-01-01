import { LetterBlock, LetterData } from "../types";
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
  return (
    <article className="letter-card">
      <div className="letter-topbar">
        <span className="letter-meta-badge">
          From {letter.fromName} &middot; To {letter.toName}
        </span>
        <span className="letter-date">{letter.date}</span>
      </div>

      <div className="letter-body">{letter.blocks.map(renderBlock)}</div>

      <footer className="letter-footer">
        <p className="letter-signature">{letter.signature}</p>
        <button type="button" className="fold-btn" onClick={onClose}>
          Fold back into envelope
        </button>
      </footer>
    </article>
  );
}
