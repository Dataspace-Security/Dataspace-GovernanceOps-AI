/** Encode / decode translated section labels stored with notice body fields. */

export const NOTICE_LABEL_SEP = "\n\u241E\n"; // record separator between label and body

export function encodeNoticeField(label: string, body: string): string {
  return `${label}${NOTICE_LABEL_SEP}${body}`;
}

/** Split a stored field into optional translated label + body. */
export function decodeNoticeField(raw: string): {
  label: string | null;
  body: string;
} {
  const idx = raw.indexOf(NOTICE_LABEL_SEP);
  if (idx === -1) return { label: null, body: raw };
  return {
    label: raw.slice(0, idx),
    body: raw.slice(idx + NOTICE_LABEL_SEP.length),
  };
}

export function decodeNoticeTextRow(row: {
  language: string;
  purposesData: string;
  rights: string;
  grievance: string;
}): {
  language: string;
  purposesData: string;
  rights: string;
  grievance: string;
  labels: {
    purposesData: string;
    rights: string;
    grievance: string;
  } | null;
} {
  const p = decodeNoticeField(row.purposesData);
  const r = decodeNoticeField(row.rights);
  const g = decodeNoticeField(row.grievance);

  const hasLabels = Boolean(p.label && r.label && g.label);
  return {
    language: row.language,
    purposesData: p.body,
    rights: r.body,
    grievance: g.body,
    labels: hasLabels
      ? {
          purposesData: p.label!,
          rights: r.label!,
          grievance: g.label!,
        }
      : null,
  };
}
