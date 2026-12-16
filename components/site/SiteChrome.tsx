"use client";

// The site's shared chrome: one header row and one footer, composed from the
// layout kit's Header and Footer with the config each page passes. The header
// marks the page it points at as current (usePathname, with the page's own
// currentPath answering during prerender), and the footer renders the
// config's link groups. The site launches free first: no sign-in control
// anywhere and no checkout control — a paid plan stays on the pricing page as
// "Coming soon", with nothing to buy today.
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { Brand, Footer, Header } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

/** A link is the page's own only at its exact address; "/" is the home's. */
function isCurrent(path: string, href: string): boolean {
  return path === href;
}

type ChromeProps = { config: SiteConfig; currentPath?: string };

/** The site's one header row: the brand left, the nav links grouped beside it. */
export function SiteHeader({ config, currentPath }: ChromeProps) {
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "/";
  const strings = uiStringsFor(config.language);
  return (
    <Header
      brand={
        <Brand
          name={config.brandName}
          logo={
            config.brandLogo ? (
              <img src={config.brandLogo} className="brand-logo" alt="" width={24} height={24} />
            ) : undefined
          }
          href="/"
        />
      }
      links={config.nav.map((link) => (
        <a key={link.href} href={link.href} aria-current={isCurrent(path, link.href) ? "page" : undefined}>
          {link.label}
        </a>
      ))}
      menuLabel={strings.menuOpen}
    />
  );
}

/** The site's footer: the config's link groups, then its smallprint. */
export function SiteFooter({ config, currentPath }: ChromeProps) {
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "/";
  const strings = uiStringsFor(config.language);
  const smallprint = [config.footerNote, strings.footerBuiltWith].filter(Boolean).join(" · ");
  return (
    <Footer smallprint={smallprint}>
      {(config.footerGroups ?? []).map((group) => (
        <nav key={group.title} className="psl-footer-col" aria-label={group.title}>
          <h2 className="psl-footer-title">{group.title}</h2>
          <ul className="psl-footer-links">
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href} aria-current={isCurrent(path, link.href) ? "page" : undefined}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </Footer>
  );
}

/** One page's shell: the skip link, the header, the content, the footer. */
export function PageShell({ config, path, children }: { config: SiteConfig; path?: string; children: ReactNode }) {
  const strings = uiStringsFor(config.language);
  return (
    <>
      <a className="psl-skip" href="#main">
        {strings.skipToContent}
      </a>
      <SiteHeader config={config} currentPath={path} />
      <main id="main">{children}</main>
      <SiteFooter config={config} currentPath={path} />
    </>
  );
}
