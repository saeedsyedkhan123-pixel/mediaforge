"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Globe, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/how-it-works", label: "How It Works" },
  { href: "/supported-sites", label: "Supported Sites" },
  { href: "/faq", label: "FAQ" },
];

export function Header() {
  const [open, setOpen] = React.useState(false);
  const [lang, setLang] = React.useState("en");

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = localStorage.getItem("mediaforge:lang");
      if (stored) setLang(stored);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const changeLang = (code: string) => {
    setLang(code);
    localStorage.setItem("mediaforge:lang", code);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label="MediaForge home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Download className="size-5" strokeWidth={2.4} aria-hidden />
          </span>
          <span className="text-lg font-bold tracking-tight text-foreground">
            Media<span className="text-accent">Forge</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="relative hidden sm:block">
            <Globe
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <select
              aria-label="Language"
              value={lang}
              onChange={(event) => changeLang(event.target.value)}
              className="appearance-none rounded-xl border border-border bg-surface py-2 pl-9 pr-8 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="en">English</option>
              <option value="es" disabled>
                Español (soon)
              </option>
              <option value="fr" disabled>
                Français (soon)
              </option>
              <option value="de" disabled>
                Deutsch (soon)
              </option>
            </select>
          </div>

          <Button
            variant="outline"
            size="icon"
            className="md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      <div
        id="mobile-nav"
        className={cn(
          "overflow-hidden border-b border-border transition-all duration-200 md:hidden",
          open ? "max-h-72" : "max-h-0 border-b-0",
        )}
      >
        <nav className="flex flex-col gap-1 px-4 py-3" aria-label="Mobile">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-3 text-base text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-2 flex items-center gap-2 border-t border-border px-3 pt-3">
            <Globe className="size-4 text-muted" aria-hidden />
            <select
              aria-label="Language"
              value={lang}
              onChange={(event) => changeLang(event.target.value)}
              className="flex-1 appearance-none rounded-xl border border-border bg-surface px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="en">English</option>
              <option value="es" disabled>
                Español (soon)
              </option>
              <option value="fr" disabled>
                Français (soon)
              </option>
              <option value="de" disabled>
                Deutsch (soon)
              </option>
            </select>
          </div>
        </nav>
      </div>
    </header>
  );
}