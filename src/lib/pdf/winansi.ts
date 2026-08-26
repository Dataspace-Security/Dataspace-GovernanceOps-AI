/**
 * pdf-lib's StandardFonts (Helvetica/Times/Courier) encode WinAnsi (cp1252)
 * ONLY. Any other codepoint — emoji, CJK, ≤ ≥ → ✓ … — throws
 * "WinAnsi cannot encode ..." at drawText AND widthOfTextAtSize time, which 500s
 * any export that draws user-controlled text. Run every string through this
 * before it reaches a StandardFont draw/measure call: common typography is
 * transliterated to ASCII; anything else outside Latin-1 becomes "?".
 *
 * Printable Latin-1 (cp 0x20–0x7E and 0xA0–0xFF, e.g. café, José, ©, °,
 * middle-dot ·) is preserved as-is. The C0/C1 control ranges (0x00–0x1F,
 * 0x7F–0x9F) are NOT WinAnsi-encodable — pdf-lib throws on them too — so they
 * are stripped (cp1252 leaves 0x81/0x8D/0x8F/0x90/0x9D undefined and the rest
 * of that range are control codes, none drawable).
 */

const MAP: Record<string, string> = {
  "≤": "<=",
  "≥": ">=",
  "≠": "!=",
  "→": "->",
  "←": "<-",
  "⇄": "<->",
  "×": "x",
  "•": "-",
  "–": "-", // en dash
  "—": "-", // em dash
  "…": "...",
  "“": '"',
  "”": '"',
  "‘": "'",
  "’": "'",
  "✓": "Y",
  "✔": "Y",
  "✗": "x",
  "✘": "x",
  "™": "(TM)",
  "₹": "Rs.",
};

export function winAnsi(s: string): string {
  let out = "";
  for (const ch of s) {
    if (MAP[ch] !== undefined) {
      out += MAP[ch];
      continue;
    }
    const cp = ch.codePointAt(0) ?? 0;
    // C0/C1 controls (0x00–0x1F, 0x7F–0x9F) are not WinAnsi-encodable — pdf-lib
    // throws on them, so drop them entirely (covers cp1252's undefined 0x81/
    // 0x8D/0x8F/0x90/0x9D slots, which fall in this range, plus control codes).
    if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f)) continue;
    // Printable Latin-1 is safe; anything above 0xFF is not encodable → "?".
    out += cp <= 0xff ? ch : "?";
  }
  return out;
}
