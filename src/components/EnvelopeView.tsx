import { FormEvent, useEffect, useState } from "react";
import { LetterData } from "../types";
import { ConfettiBurst } from "./ConfettiBurst";

interface EnvelopeViewProps {
  letter: LetterData;
  isOpening: boolean;
  onOpen: () => void;
  isPreview?: boolean;
}

function getRevealTimestamp(revealAt?: string): number | null {
  if (!revealAt || !/^\d{4}-\d{2}-\d{2}$/.test(revealAt)) return null;
  const [y, m, d] = revealAt.split("-").map(Number);
  const date = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

function formatReadableDate(revealAt: string): string {
  const ts = getRevealTimestamp(revealAt);
  if (ts === null) return revealAt;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getSealSymbol(letter: LetterData): string {
  switch (letter.sealStyle) {
    case "heart":
      return "♥";
    case "star":
      return "★";
    case "flower":
      return "✿";
    case "diamond":
      return "◆";
    default:
      return letter.sealInitials;
  }
}

export function EnvelopeView({
  letter,
  isOpening,
  onOpen,
  isPreview = false,
}: EnvelopeViewProps) {
  const [now, setNow] = useState(() => Date.now());
  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const revealTs = getRevealTimestamp(letter.revealAt);
  const timeRemaining = revealTs !== null ? revealTs - now : 0;
  const isTimeLocked = revealTs !== null && timeRemaining > 0;
  const requiredPin = letter.passcode?.trim() || "";
  const isPinLocked = /^\d{4}$/.test(requiredPin);

  useEffect(() => {
    setShowPinPrompt(false);
    setPinInput("");
    setPinError(null);
  }, [letter.slug, requiredPin, letter.revealAt]);

  useEffect(() => {
    if (!isTimeLocked) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isTimeLocked]);

  function handleEnvelopeClick() {
    if (isOpening) return;
    if (isTimeLocked) return;
    if (isPinLocked) {
      setShowPinPrompt(true);
      setPinError(null);
      return;
    }
    onOpen();
  }

  function handlePinSubmit(event: FormEvent) {
    event.preventDefault();
    if (pinInput === requiredPin) {
      setPinError(null);
      setShowPinPrompt(false);
      onOpen();
    } else {
      setPinError("Incorrect passcode — try again.");
      setShakeKey((k) => k + 1);
      setPinInput("");
    }
  }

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

      <div className="envelope-anchor">
        {isOpening && letter.confetti && <ConfettiBurst />}
        <button
          type="button"
          className={`envelope-shell ${isOpening ? "is-opening" : ""} ${
            isTimeLocked ? "is-locked" : ""
          }`}
          onClick={handleEnvelopeClick}
          disabled={isOpening || isTimeLocked}
          aria-label={
            isTimeLocked
              ? `Envelope locked until ${formatReadableDate(letter.revealAt!)}`
              : `Open letter from ${letter.fromName} to ${letter.toName}`
          }
        >
          {/* Back of envelope */}
          <div className="env-back" />

          {/* Decorative envelope liner */}
          <div
            className={`env-liner liner-${letter.envelopeLiner ?? "solid"}`}
            aria-hidden="true"
          />

          {/* Sliding letter peek */}
          <div className="env-paper" data-font={letter.font ?? "classic"}>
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
          <span
            className="wax-seal"
            aria-hidden="true"
            style={letter.sealColor ? { backgroundColor: letter.sealColor } : undefined}
          >
            <span>{isTimeLocked || isPinLocked ? "🔒" : getSealSymbol(letter)}</span>
          </span>
        </button>
      </div>

      <p className="cover-message">{letter.coverMessage}</p>

      {isTimeLocked ? (
        <div className="lock-card">
          <p className="lock-title">Opens on {formatReadableDate(letter.revealAt!)}</p>
          <p className="lock-countdown">{formatCountdown(timeRemaining)}</p>
          {isPreview && (
            <button type="button" className="secondary-btn" onClick={onOpen}>
              Preview Unlocked Letter
            </button>
          )}
        </div>
      ) : showPinPrompt && isPinLocked ? (
        <form
          key={shakeKey}
          className={`lock-card pin-form ${pinError ? "is-shaking" : ""}`}
          onSubmit={handlePinSubmit}
        >
          <p className="lock-title">Enter 4-Digit Passcode</p>
          {letter.passcodeHint && (
            <p className="lock-hint">Hint: {letter.passcodeHint}</p>
          )}
          <div className="pin-row">
            <input
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="••••"
              aria-label="4-digit passcode"
            />
            <button
              type="submit"
              className="primary-btn"
              disabled={pinInput.length !== 4}
            >
              Unlock
            </button>
          </div>
          {pinError && <p className="field-error">{pinError}</p>}
          {isPreview && (
            <button type="button" className="link-btn" onClick={onOpen}>
              Skip passcode in preview
            </button>
          )}
        </form>
      ) : (
        <p className="tap-hint">
          {isOpening
            ? "Opening your letter..."
            : isPinLocked
              ? "Passcode protected — tap to unlock"
              : "Tap the envelope to open"}
        </p>
      )}
    </div>
  );
}
