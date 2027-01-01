export type LetterTheme = "cream" | "rose" | "sage" | "midnight";
export type LetterFont = "classic" | "modern" | "handwritten";
export type SealStyle = "initials" | "heart" | "star" | "flower" | "diamond";
export type EnvelopeLiner = "solid" | "floral" | "stripes" | "gold-dots";
export type MusicTrack = "none" | "music-box" | "soft-piano" | "dreamy-harp";

export type LetterBlock =
  | {
      type: "paragraph";
      text: string;
      align?: "left" | "center" | "right";
      color?: string;
      size?: "sm" | "md" | "lg";
      italic?: boolean;
      bold?: boolean;
    }
  | {
      type: "heading";
      text: string;
      align?: "left" | "center" | "right";
      color?: string;
    }
  | {
      type: "image";
      src: string;
      caption?: string;
      alt?: string;
    }
  | {
      type: "youtube";
      url: string;
      caption?: string;
    }
  | {
      type: "divider";
    };

export interface LetterData {
  slug: string;
  title: string;
  date: string;
  toName: string;
  fromName: string;
  coverMessage: string;
  sealInitials: string;
  theme: LetterTheme;
  signature: string;
  blocks: LetterBlock[];
  /** Optional typography style for the letter body & headings */
  font?: LetterFont;
  /** Optional subtle confetti burst when opening the envelope */
  confetti?: boolean;
  /** Optional YYYY-MM-DD unlock date (shows countdown until that day) */
  revealAt?: string;
  /** Optional 4-digit privacy passcode before opening */
  passcode?: string;
  /** Optional short hint shown above the passcode input */
  passcodeHint?: string;
  /** Optional custom wax seal icon style */
  sealStyle?: SealStyle;
  /** Optional custom wax seal hex color */
  sealColor?: string;
  /** Optional decorative envelope inner liner pattern */
  envelopeLiner?: EnvelopeLiner;
  /** Optional gentle synthesized ambient background music */
  musicTrack?: MusicTrack;
  /** Optional short voice note audio URL or compact data URL */
  voiceNoteSrc?: string;
  /** Optional label for the voice note player */
  voiceNoteLabel?: string;
}
