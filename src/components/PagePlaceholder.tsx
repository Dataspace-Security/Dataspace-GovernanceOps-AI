import { Section } from "@/components/ui";

export function PagePlaceholder({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <Section>
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="text-muted-foreground mt-4 text-lg">{description}</p>
        )}
        <p className="bg-muted text-muted-foreground mt-6 inline-block rounded-full px-4 py-1.5 text-sm">
          Coming soon
        </p>
      </div>
    </Section>
  );
}
