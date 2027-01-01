import { LetterData } from "../types";

interface EnvelopeViewProps {
  letter: LetterData;
  isOpening: boolean;
  onOpen: () => void;
}

export function EnvelopeView({ letter, isOpening, onOpen }: EnvelopeViewProps) {
  return (
    <div className="envelope-stage">
      <div className="address-meta">
        <p className="address-line">
          <span className="address-label">To</span>
          <span className="address-value">{letter.toName}</span>
        </p>
        <p className="address-line">
          <span className="address-label">From</span>
          <span className="address-value">{letter.fromName}</span>
        </p>
      </div>

      <button
        type="button"
        className={`envelope-shell ${isOpening ? "is-opening" : ""}`}
        onClick={onOpen}
        disabled={isOpening}
        aria-label={`Open letter from ${letter.fromName} to ${letter.toName}`}
      >
        {/* Back of envelope */}
        <div className="env-back" />

        {/* Sliding letter peek */}
        <div className="env-paper">
          <p className="env-paper-greeting">Dear {letter.toName},</p>
          <div className="env-paper-lines">
            <span />
            <span />
            <span />
          </div>
        </div>

        {/* Front folds */}
        <div className="env-left" />
        <div className="env-right" />
        <div className="env-bottom" />

        {/* Top flap */}
        <div className="env-flap" />

        {/* Wax seal */}
        <span className="wax-seal" aria-hidden="true">
          <span>{letter.sealInitials}</span>
        </span>
      </button>

      <p className="cover-message">{letter.coverMessage}</p>
      <p className="tap-hint">{isOpening ? "Opening your letter..." : "Tap the envelope to open"}</p>
    </div>
  );
}
