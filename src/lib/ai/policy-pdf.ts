/**
 * Framework-branded renderers for generated policy documents (PDF + DOCX).
 *
 * Pure builders: they take already-resolved inputs (title, framework, company,
 * date, markdown) so they carry no Prisma/Next dependency and are unit-testable
 * and standalone-renderable. The export route resolves the data and calls these.
 * The visual language mirrors the SEBI report PDFs (navy masthead, hairline
 * footer, WinAnsi-safe text) so every generated document looks like one suite.
 */
import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";
import {
  PDF_INK as INK,
  PDF_MUTED as MUTED,
  PDF_NAVY as NAVY,
} from "@/lib/pdf/layout";
import { buildDocx, markdownToBlocks, type DocBlock } from "@/lib/docx";

type Color = ReturnType<typeof rgb>;

export type PolicyFramework = "dpdp" | "sebi_cscrf" | "iso_27001";

export type PolicyDocInput = {
  /** Resolved human title, e.g. "Cyber Security & Cyber Resilience Policy". */
  title: string;
  framework: PolicyFramework;
  company: string;
  /** Pre-formatted generation date, e.g. "13 Jun 2026". */
  dateStr: string;
  /** The generated document body as lightweight markdown. */
  contentMarkdown: string;
};

export const POLICY_FRAMEWORK_META: Record<
  PolicyFramework,
  { eyebrow: string; subtitle: string; accent: Color }
> = {
  dpdp: {
    eyebrow: "DPDP",
    subtitle: "Digital Personal Data Protection Act, 2023",
    accent: rgb(0.35, 0.65, 0.97),
  },
  sebi_cscrf: {
    eyebrow: "SEBI CSCRF",
    subtitle: "Cyber Security & Cyber Resilience Framework",
    accent: rgb(0.4, 0.8, 0.78),
  },
  iso_27001: {
    eyebrow: "ISO/IEC 27001",
    subtitle: "Information Security Management System",
    accent: rgb(0.33, 0.29, 0.72),
  },
};

// ── ASCII fold for the WinAnsi standard PDF fonts ────────────────────────────
// Generated policy text arrives from the LLM / templates and routinely carries
// smart punctuation and the Unicode dash family; fold the common cases to ASCII
// and map anything else to a space so words never silently fuse. (Mirrors the
// hardened clean() in src/lib/sebi/report-pdf.ts.)
const ASCII_FOLD = new Map<number, string>([
  [0x2018, "'"],
  [0x2019, "'"],
  [0x201a, "'"],
  [0x201b, "'"],
  [0x201c, '"'],
  [0x201d, '"'],
  [0x201e, '"'],
  [0x201f, '"'],
  [0x2010, "-"],
  [0x2011, "-"],
  [0x2012, "-"],
  [0x2013, "-"],
  [0x2014, "-"],
  [0x2015, "-"],
  [0x2212, "-"],
  [0xfe58, "-"],
  [0xfe63, "-"],
  [0xff0d, "-"],
  [0x2022, "-"],
  [0x00b7, "-"],
]);
function clean(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFKD")) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x0300 && cp <= 0x036f) continue; // combining accents
    if ((cp >= 0x200b && cp <= 0x200d) || cp === 0xfeff) continue; // zero-width
    const folded = ASCII_FOLD.get(cp);
    if (folded !== undefined) out += folded;
    else if (
      cp === 0x00a0 ||
      (cp >= 0x2000 && cp <= 0x200a) ||
      cp === 0x202f ||
      cp === 0x205f ||
      cp === 0x3000
    )
      out += " ";
    else if (cp >= 0x20 && cp <= 0x7e) out += ch;
    else out += " ";
  }
  return out.replace(/ {2,}/g, " ");
}

/**
 * The generated content starts with its own "# Title — Company" H1; the masthead
 * / leading heading now carries that, so drop the leading H1 to avoid a
 * duplicate title.
 */
function bodyBlocks(markdown: string): DocBlock[] {
  const all = markdownToBlocks(markdown);
  return all.length && all[0].type === "h1" ? all.slice(1) : all;
}

/** Word/Markdown export, framed with a title + framework + metadata header. */
export function buildPolicyDocx(input: PolicyDocInput): Buffer {
  const meta = POLICY_FRAMEWORK_META[input.framework];
  const titled: DocBlock[] = [
    { type: "h1", text: input.title },
    { type: "p", text: `${meta.eyebrow} — ${meta.subtitle}` },
    {
      type: "p",
      text: `Organisation: ${input.company}    |    Generated: ${input.dateStr}    |    Classification: Internal`,
    },
    ...bodyBlocks(input.contentMarkdown),
  ];
  return buildDocx(titled);
}

/** Board-ready PDF: navy masthead, framework eyebrow/subtitle, paginated body. */
export async function buildPolicyPdf(
  input: PolicyDocInput,
): Promise<Uint8Array> {
  const { title, company, dateStr } = input;
  const meta = POLICY_FRAMEWORK_META[input.framework];
  const body = bodyBlocks(input.contentMarkdown);

  const W = 595;
  const H = 842;
  const M = 50;
  const CW = W - 2 * M;
  const WHITE = rgb(1, 1, 1);
  const SUBTLE = rgb(0.72, 0.78, 0.88); // light tint for text on navy
  const HAIR = rgb(0.74, 0.77, 0.81);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pages: PDFPage[] = [];
  let page!: PDFPage; // assigned by the first newPage() below
  let y = 0;

  // Draw helpers read the outer mutable `page` so they keep targeting the
  // current page after a page break.
  const tw = (s: string, size: number, b?: boolean) =>
    (b ? bold : font).widthOfTextAtSize(winAnsi(clean(s)), size);
  const drawL = (
    s: string,
    x: number,
    yy: number,
    size: number,
    col: Color,
    b?: boolean,
  ) =>
    page.drawText(winAnsi(clean(s)), {
      x,
      y: yy,
      size,
      font: b ? bold : font,
      color: col,
    });
  const hline = (x1: number, x2: number, yy: number, col: Color, t = 0.6) =>
    page.drawLine({
      start: { x: x1, y: yy },
      end: { x: x2, y: yy },
      color: col,
      thickness: t,
    });
  // Greedy measured word-wrap (force-breaks a token wider than maxW).
  const wrap = (
    s: string,
    size: number,
    maxW: number,
    b?: boolean,
  ): string[] => {
    const words = clean(s).split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let line = "";
    for (const word of words) {
      if (tw(word, size, b) > maxW) {
        if (line) {
          out.push(line);
          line = "";
        }
        let frag = "";
        for (const ch of word) {
          if (tw(frag + ch, size, b) > maxW && frag) {
            out.push(frag);
            frag = ch;
          } else frag += ch;
        }
        line = frag;
        continue;
      }
      const cand = line ? line + " " + word : word;
      if (tw(cand, size, b) <= maxW || !line) line = cand;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  };

  // Continuation header for pages after the masthead page.
  const contHeader = () => {
    drawL(`${title}  -  ${meta.eyebrow}`, M, y - 2, 8.5, MUTED, false);
    hline(M, W - M, y - 8, HAIR, 0.6);
    y -= 26;
  };
  const newPage = (cont: boolean) => {
    page = pdf.addPage([W, H]);
    pages.push(page);
    y = H - M;
    if (cont) contHeader();
  };
  // Page-break guard reserving a 40pt footer band; re-bases the mutable `y`.
  const ensure = (h: number) => {
    if (y - h < M + 40) newPage(true);
  };
  // A wrapped text block: word-wraps and page-breaks mid-block if needed.
  const para = (
    s: string,
    size: number,
    col: Color,
    b: boolean,
    gapBefore: number,
    leading: number,
  ) => {
    y -= gapBefore;
    for (const ln of wrap(s, size, CW, b)) {
      ensure(leading);
      drawL(ln, M, y - size, size, col, b);
      y -= leading;
    }
  };

  // First page + masthead band (full-bleed navy). Band height adapts to title wrap.
  newPage(false);
  const titleLines = wrap(title, 22, CW, true);
  const bandH = 106 + (titleLines.length - 1) * 26;
  page.drawRectangle({
    x: 0,
    y: H - bandH,
    width: W,
    height: bandH,
    color: NAVY,
  });
  let by = H - 40; // eyebrow baseline
  drawL(meta.eyebrow.toUpperCase(), M, by, 9, SUBTLE, true);
  page.drawLine({
    start: { x: M, y: by - 7 },
    end: { x: M + 30, y: by - 7 },
    color: meta.accent,
    thickness: 2,
  });
  by -= 26;
  for (const ln of titleLines) {
    drawL(ln, M, by, 22, WHITE, true);
    by -= 26;
  }
  by += 26; // back to last title baseline
  by -= 22;
  drawL(meta.subtitle, M, by, 10.5, SUBTLE, false);

  // Metadata strip below the band.
  y = H - bandH - 22;
  drawL(`Organisation:  ${company}`, M, y, 9.5, INK, false);
  y -= 14;
  drawL(
    `Document generated:  ${dateStr}        Classification: Internal`,
    M,
    y,
    9.5,
    MUTED,
    false,
  );
  y -= 10;
  hline(M, W - M, y, HAIR, 0.8);
  y -= 22;

  // Body.
  for (const b of body) {
    if (b.type === "h1") {
      para(b.text, 14, NAVY, true, 12, 19);
      ensure(8);
      hline(M, W - M, y + 4, HAIR, 0.6);
      y -= 6;
    } else if (b.type === "h2") {
      para(b.text, 11.5, NAVY, true, 9, 16);
      y -= 2;
    } else {
      para(b.text, 10, INK, false, 5, 14.5);
    }
  }

  // Footer on every page (drawn last so totals are known).
  const N = pages.length;
  const footL = `Dataspace GovernanceOps AI  -  ${meta.eyebrow} advisor`;
  pages.forEach((pg, i) => {
    pg.drawLine({
      start: { x: M, y: M + 22 },
      end: { x: W - M, y: M + 22 },
      color: HAIR,
      thickness: 0.6,
    });
    pg.drawText(winAnsi(clean(footL)), {
      x: M,
      y: M + 10,
      size: 8,
      font,
      color: MUTED,
    });
    const pnum = `Page ${i + 1} of ${N}`;
    pg.drawText(winAnsi(pnum), {
      x: W - M - font.widthOfTextAtSize(winAnsi(pnum), 8),
      y: M + 10,
      size: 8,
      font,
      color: MUTED,
    });
  });

  return pdf.save();
}
