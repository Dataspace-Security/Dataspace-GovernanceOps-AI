import { zip } from "./xlsx";

/**
 * Minimal dependency-free .docx writer. A .docx is a ZIP of XML parts; we emit a
 * single document with bold/sized runs for headings (no styles.xml needed).
 * Sufficient for generated policy documents.
 */

export type DocBlock = { type: "h1" | "h2" | "p"; text: string };

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function paragraph(b: DocBlock): string {
  const runProps =
    b.type === "h1"
      ? '<w:rPr><w:b/><w:sz w:val="34"/></w:rPr>'
      : b.type === "h2"
        ? '<w:rPr><w:b/><w:sz w:val="26"/></w:rPr>'
        : "";
  const spacing =
    b.type === "p"
      ? '<w:pPr><w:spacing w:after="160"/></w:pPr>'
      : '<w:pPr><w:spacing w:before="200" w:after="80"/></w:pPr>';
  // Split paragraph text on newlines into separate <w:t> with breaks.
  const parts = b.text.split("\n");
  const runs = parts
    .map(
      (p, i) =>
        `${i > 0 ? "<w:r><w:br/></w:r>" : ""}<w:r>${runProps}<w:t xml:space="preserve">${esc(p)}</w:t></w:r>`,
    )
    .join("");
  return `<w:p>${spacing}${runs}</w:p>`;
}

/** Build a .docx from ordered heading/paragraph blocks. */
export function buildDocx(blocks: DocBlock[]): Buffer {
  const body = blocks.map(paragraph).join("");
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

  return zip([
    { name: "[Content_Types].xml", data: Buffer.from(contentTypes) },
    { name: "_rels/.rels", data: Buffer.from(rels) },
    { name: "word/document.xml", data: Buffer.from(document) },
  ]);
}

/** Parse lightweight markdown (#, ##, blank-line paragraphs) into doc blocks. */
export function markdownToBlocks(md: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (const raw of md.split(/\n{2,}/)) {
    const chunk = raw.trim();
    if (!chunk) continue;
    const lines = chunk.split("\n");
    // Peel leading heading lines so a heading becomes its own block even when
    // its body follows on the next line without a blank line between (the policy
    // templates are written that way).
    let i = 0;
    for (; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith("## "))
        blocks.push({ type: "h2", text: line.slice(3).trim() });
      else if (line.startsWith("# "))
        blocks.push({ type: "h1", text: line.slice(2).trim() });
      else break;
    }
    // The remaining lines (a soft-wrapped paragraph body) form one paragraph.
    const rest = lines.slice(i).join("\n").trim();
    if (rest) blocks.push({ type: "p", text: rest.replace(/^#+\s*/, "") });
  }
  return blocks;
}
