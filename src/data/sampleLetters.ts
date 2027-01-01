import { LetterData } from "../types";

export const SAMPLE_LETTERS: LetterData[] = [
  {
    slug: "birthday-elena",
    title: "Birthday Gift",
    date: "January 1, 2027",
    toName: "Elena",
    fromName: "Alex",
    coverMessage: "A small note for your big day — tap the seal to open.",
    sealInitials: "A",
    theme: "cream",
    signature: "With love, Alex",
    blocks: [
      {
        type: "heading",
        text: "Happy Birthday, Elena!",
        align: "center",
      },
      {
        type: "paragraph",
        text: "Here is to another year of slow Sunday coffees, spontaneous weekend trips, and laughing until we lose track of time. I put this little digital letter inside your gift so you can always come back to it.",
        size: "md",
      },
      {
        type: "image",
        src: "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=1000&q=80",
        alt: "Warm birthday celebration lights and confetti",
        caption: "Wishing you a year full of bright moments.",
      },
      {
        type: "paragraph",
        text: "Press play below whenever you need a quick smile — I saved a song that always reminds me of our road trip last summer.",
        italic: true,
        color: "#6f4e37",
      },
      {
        type: "youtube",
        url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        caption: "Replace with your own unlisted YouTube video in Phase 2!",
      },
      {
        type: "divider",
      },
      {
        type: "paragraph",
        text: "Pack your favorite sweater — dinner on Saturday is on me.",
        align: "center",
        bold: true,
        size: "lg",
      },
    ],
  },
  {
    slug: "wedding-invite",
    title: "Wedding Invitation",
    date: "June 14, 2027",
    toName: "Hannah & Marco",
    fromName: "Clara & Leo",
    coverMessage: "You are warmly invited to celebrate our wedding weekend.",
    sealInitials: "C&L",
    theme: "sage",
    signature: "Can't wait to celebrate with you, Clara & Leo",
    blocks: [
      {
        type: "heading",
        text: "Save the Date",
        align: "center",
      },
      {
        type: "paragraph",
        text: "We are tying the knot on Saturday, June 14, 2027, at the Botanical Pavilion in Heidelberg, and it would mean the world to have you there with us.",
        align: "center",
        size: "lg",
      },
      {
        type: "image",
        src: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80",
        alt: "Minimalist wedding flowers and stationery",
        caption: "Ceremony at 3:00 PM · Dinner & dancing to follow.",
      },
      {
        type: "divider",
      },
      {
        type: "paragraph",
        text: "Dress code: Garden formal. Please let us know about any dietary notes by April 30.",
        align: "center",
        size: "sm",
      },
    ],
  },
  {
    slug: "thank-you-note",
    title: "Thank You Note",
    date: "January 1, 2027",
    toName: "Sam",
    fromName: "Maya",
    coverMessage: "Just a quick thank you for being so wonderful.",
    sealInitials: "M",
    theme: "rose",
    signature: "Always grateful, Maya",
    blocks: [
      {
        type: "heading",
        text: "Thank You So Much",
        align: "center",
      },
      {
        type: "paragraph",
        text: "Thank you for showing up, helping out, and making last week feel effortless. Small gestures like yours make a huge difference.",
        size: "md",
      },
      {
        type: "paragraph",
        text: "Let's catch up over lunch next week — my treat!",
        italic: true,
        align: "center",
      },
    ],
  },
];
