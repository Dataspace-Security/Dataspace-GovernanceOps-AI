import { AlertCircle, ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <html lang="en">
      <body className="bg-background flex min-h-screen items-center justify-center antialiased">
        <div className="layout-container flex flex-col items-center text-center">
          <p className="text-primary text-6xl font-extrabold tracking-tight sm:text-7xl">
            404
          </p>
          <span className="bg-warning/12 text-warning mt-6 grid h-14 w-14 place-items-center rounded-2xl">
            <AlertCircle className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="mt-6 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Page not found
          </h1>
          <p className="text-muted-foreground mt-3 max-w-md text-sm leading-relaxed">
            The page you&apos;re looking for doesn&apos;t exist or has been
            moved. Use the navigation above, or head back to the home page.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/" variant="secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to home
            </Button>
            <Button href="/dashboard">Go to dashboard</Button>
          </div>
        </div>
      </body>
    </html>
  );
}
