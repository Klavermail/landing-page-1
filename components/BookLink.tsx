import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { site } from "@/content/site";

/**
 * Every "book a call" CTA on the page.
 *
 * These used to point at #book, which scrolled to the booking section and made
 * the visitor click a second time to reach the calendar. One destination, one
 * click: straight to Calendly.
 *
 * Deliberately one component rather than nine hardcoded hrefs — the whole point
 * is that there is a single place to change where booking goes. No `href` prop:
 * a CTA that went somewhere else would defeat that.
 *
 * Not a client component, so it works inside server and client sections alike.
 */
type Props = Omit<ComponentPropsWithoutRef<"a">, "href"> & { children: ReactNode };

export default function BookLink({ children, ...rest }: Props) {
  return (
    <a href={site.calendlyUrl} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}
