export type LetterTheme = "cream" | "rose" | "sage" | "midnight";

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
}
