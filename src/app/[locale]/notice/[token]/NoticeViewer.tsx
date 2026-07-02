"use client";

import { useState } from "react";
import { Card } from "@/components/ui";
import { NOTICE_LANGUAGES } from "@/lib/governance/privacy-notice";
import type { NoticeTextRow } from "@/lib/governance/privacy-notice-queries";

const labelFor = (code: string) =>
  NOTICE_LANGUAGES.find((l) => l.code === code)?.label ?? code;

/** Public notice viewer with a language switcher (escaped text only). */
export function NoticeViewer({ texts }: { texts: NoticeTextRow[] }) {
  const [lang, setLang] = useState(
    texts.find((t) => t.language === "en")?.language ?? texts[0].language,
  );
  const current = texts.find((t) => t.language === lang) ?? texts[0];

  return (
    <div className="mt-6 flex flex-col gap-4">
      {texts.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {texts.map((t) => (
            <button
              key={t.language}
              onClick={() => setLang(t.language)}
              className={`rounded-full border px-3 py-1 text-xs ${
                t.language === lang
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground"
              }`}
            >
              {labelFor(t.language)}
            </button>
          ))}
        </div>
      )}

      <Item
        title="Personal data we collect & why"
        body={current.purposesData}
      />
      <Item title="Your rights & withdrawing consent" body={current.rights} />
      <Item
        title="Grievance redressal & the Data Protection Board"
        body={current.grievance}
      />
    </div>
  );
}

function Item({ title, body }: { title: string; body: string }) {
  return (
    <Card>
      <h2 className="text-sm font-bold">{title}</h2>
      <p className="text-muted-foreground mt-2 text-sm whitespace-pre-wrap">
        {body}
      </p>
    </Card>
  );
}
