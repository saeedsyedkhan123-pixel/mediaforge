import type { Metadata } from "next";
import type { ReactNode } from "react";

export function createPageMetadata(args: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title: args.title,
    description: args.description,
    alternates: { canonical: args.path },
  };
}

export function PageShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
            {description}
          </p>
        ) : null}
      </header>
      <div className="space-y-6">{children}</div>
    </div>
  );
}