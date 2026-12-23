import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";

/**
 * The generated page is mobile-first but won't always declare a viewport meta.
 * Inside the iframe the CSS viewport already equals the frame's own (phone)
 * width, so this is belt-and-braces for pages that set a fixed layout width.
 */
const withViewportMeta = (html: string): string => {
  if (/name=["']?viewport/i.test(html)) return html;
  const meta = '<meta name="viewport" content="width=device-width, initial-scale=1">';
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head([^>]*)>/i, `<head$1>${meta}`);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html([^>]*)>/i, `<html$1><head>${meta}</head>`);
  return `${meta}${html}`;
};

const FRAME_CSS = `
.buildit-frame {
  width: 100%;
  border: 0;
  display: block;
  background: #000;
  height: calc(100vh - var(--buildit-frame-offset, 56px));
}
@supports (height: 100dvh) {
  .buildit-frame { height: calc(100dvh - var(--buildit-frame-offset, 56px)); }
}
`;

const EDIT_MARK = "data-buildit-editable";
const EDIT_STYLE_MARK = "data-buildit-edit-style";

/** Elements whose own direct text content shouldn't be made editable. */
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "HEAD", "TITLE", "BR", "HR", "IMG"]);
const HTML_NS = "http://www.w3.org/1999/xhtml";

/** True for an element whose text a tap-to-edit mode should target: it carries
 *  its own visible text directly (not just via nested elements), and isn't
 *  markup we'd never want someone typing into.
 *
 *  Namespace-gated rather than a tag-name skip list for SVG: `contenteditable`
 *  is an HTMLElement concept, SVG elements don't implement it, and SVG tag
 *  names are lowercase in their namespace regardless of how any HTML skip
 *  list is cased - a `tagName === "SVG"` check would silently never match.
 */
const isEditableLeaf = (el: Element): boolean => {
  if (el.namespaceURI !== HTML_NS) return false;
  if (SKIP_TAGS.has(el.tagName)) return false;
  if (el.children.length > 0) return false;
  const text = (el.textContent || "").trim();
  return text.length > 0;
};

const walkEditableLeaves = (root: Element, visit: (el: Element) => void) => {
  if (isEditableLeaf(root)) {
    visit(root);
    return;
  }
  for (const child of Array.from(root.children)) walkEditableLeaves(child, visit);
};

/** Turns "Edit text" mode on/off inside the (same-origin) iframe document. */
const setTextEditable = (doc: Document, enabled: boolean) => {
  const existingStyle = doc.head.querySelector(`style[${EDIT_STYLE_MARK}]`);
  if (enabled) {
    walkEditableLeaves(doc.body, (el) => {
      // Plain "true" rather than "plaintext-only" - broader WebKit/Capacitor
      // compatibility. Rich paste is a minor rough edge; losing the feature
      // entirely on some iOS versions would not be.
      el.setAttribute("contenteditable", "true");
      el.setAttribute(EDIT_MARK, "1");
    });
    if (!existingStyle) {
      const style = doc.createElement("style");
      style.setAttribute(EDIT_STYLE_MARK, "1");
      style.textContent = `
        [${EDIT_MARK}] { outline: 2px dashed rgba(59,130,246,0.85); outline-offset: 3px; cursor: text; border-radius: 2px; }
        [${EDIT_MARK}]:focus { outline-color: #4f46e5; background: rgba(59,130,246,0.08); }
      `;
      doc.head.appendChild(style);
    }
  } else {
    doc.querySelectorAll(`[${EDIT_MARK}]`).forEach((el) => {
      el.removeAttribute("contenteditable");
      el.removeAttribute(EDIT_MARK);
    });
    existingStyle?.remove();
  }
};

// The generate prompt requires "a visually distinct RSVP/join button" on
// every page, but it's pure markup - no `allow-scripts`, so whatever the
// model wired it to do (an empty/`#` href, a bare <button>, a form submit)
// either does nothing or - worse - triggers a blocked navigation that leaves
// the sandboxed frame showing blank. This intercepts taps on anything that
// reads like that CTA and runs the real RSVP flow instead.
const RSVP_CTA_KEYWORDS = ["rsvp", "i'm going", "i'm coming", "join", "attend"];
const RSVP_CTA_SELECTOR = "button, a, [role='button'], [onclick]";

const looksLikeRsvpCta = (el: Element): boolean => {
  const text = (el.textContent || "").trim().toLowerCase();
  if (RSVP_CTA_KEYWORDS.some((k) => text.includes(k))) return true;
  const hint = `${el.id} ${(el as HTMLElement).className}`.toLowerCase();
  return /rsvp|\bcta\b|\bjoin\b|\battend\b/.test(hint);
};

/**
 * Finds the actual RSVP CTA from a click's target element, if any.
 *
 * `RSVP_CTA_SELECTOR` only matches semantically-interactive tags, but the
 * generate prompt never requires the CTA to be a real <button>/<a> — with no
 * JavaScript allowed on the page, a plain <div>/<span> styled to look like a
 * button is just as likely, and carries none of those selectors. That's the
 * actual bug this fixes: `target.closest(RSVP_CTA_SELECTOR)` returned null
 * for a div-based CTA, so `looksLikeRsvpCta` was never even reached and the
 * tap silently did nothing - no amount of tuning its keywords would have
 * helped, since it never ran.
 *
 * Tries the semantic selector first (unchanged behaviour for a real
 * <button>/<a> CTA), then falls back to walking a few levels up from the
 * exact click target checking any element's own text/class/id - capped
 * shallow so a tap on unrelated content elsewhere in the same section can't
 * pick up a distant sibling's "RSVP" text.
 */
const findRsvpCta = (target: Element | null): Element | null => {
  const viaSelector = target?.closest(RSVP_CTA_SELECTOR);
  if (viaSelector && looksLikeRsvpCta(viaSelector)) return viaSelector;
  let el: Element | null = target;
  for (let depth = 0; el && depth < 4; depth++, el = el.parentElement) {
    if (looksLikeRsvpCta(el)) return el;
  }
  return null;
};

export type BuiltPageFrameHandle = {
  /** Serializes the (possibly hand-edited) document back to a clean HTML
   *  string, stripped of any editing affordances, ready to persist. */
  extractHtml: () => string;
};

/**
 * Renders a generated page in a sandboxed iframe.
 *
 * `allow-same-origin` is always granted so "Edit text" mode can reach
 * `contentDocument` — but `allow-scripts` never is, so any `<script>` that
 * made it into the model's output stays inert regardless: `allow-same-origin`
 * alone cannot execute code, it only affects same-origin DOM access. The
 * generate prompt already forbids JavaScript; the missing `allow-scripts` is
 * the actual enforcement of that, and is unaffected by this change.
 *
 * The frame is a fixed viewport-height box that scrolls internally, because
 * auto-sizing to content height would require scripting inside the frame.
 * Generated pages are designed as a single phone screen, so this is also what
 * makes their `100vh` layouts render as intended.
 */
const BuiltPageFrame = forwardRef<
  BuiltPageFrameHandle,
  { html: string; title?: string; offsetPx?: number; editable?: boolean; onCtaClick?: () => void }
>(({ html, title = "Event page", offsetPx = 56, editable = false, onCtaClick }, ref) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const srcDoc = useMemo(() => withViewportMeta(html), [html]);

  // Re-apply (or lift) the editable styling whenever edit mode toggles, and
  // re-apply it after a reload (new `html`, e.g. "Cancel" resetting to the
  // last-saved version) so the two states always match the iframe's content.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const apply = () => {
      const doc = iframe.contentDocument;
      if (doc?.body) setTextEditable(doc, editable);
    };
    if (iframe.contentDocument?.readyState === "complete") apply();
    iframe.addEventListener("load", apply);
    return () => iframe.removeEventListener("load", apply);
  }, [editable, srcDoc]);

  // `onCtaClick` is passed as an inline arrow function by both callers
  // (`() => handleRsvp("yes")`), a fresh reference on every render of the
  // parent. Reading it via ref rather than depending on it directly keeps
  // the effect below from tearing down and rebinding its listener on every
  // unrelated parent re-render - it only needs to resubscribe when the
  // frame's own content or mode actually changes.
  const onCtaClickRef = useRef(onCtaClick);
  useEffect(() => {
    onCtaClickRef.current = onCtaClick;
  }, [onCtaClick]);

  // Intercept taps on the generated page's own RSVP/join button. Capture
  // phase + preventDefault/stopPropagation so this runs and cancels the
  // element's native action (a link navigation, a form submit) before the
  // sandboxed frame ever attempts it - that attempt is what was blanking the
  // frame (verified directly: clicking an unintercepted `<a href="#">` in
  // this sandbox leaves iframe.contentDocument null afterward). Suppressed
  // in text-edit mode, where tapping that same button should let the host
  // edit its label, not trigger an RSVP.
  //
  // 'click' alone works on desktop (a real mouse click always fires it) but
  // is not reliable on mobile for a non-native element: findRsvpCta() above
  // deliberately also matches a plain <div>/<span> styled as a button (the
  // generate prompt never requires a real <button>/<a>, and with no
  // `allow-scripts` Claude has no reason to use one) - and that's exactly
  // the category where a touch tap is not guaranteed to synthesize a
  // 'click' event. When it doesn't, preventDefault() never runs and the
  // page's own default action proceeds unintercepted, blanking the frame -
  // the same failure mode as the uncaught-`<a href="#">` case above, just
  // reached because the tap never reached a handler at all. 'touchend'
  // fires on physical contact end regardless of the target's native
  // interactivity, so it closes that gap; the timestamp guard stops a tap
  // that fires both from triggering the RSVP flow twice.
  useEffect(() => {
    if (editable) return;
    const iframe = iframeRef.current;
    if (!iframe) return;
    const bind = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      let touchHandledAt = 0;
      const handleTap = (e: Event) => {
        const target = e.target as Element | null;
        // TEMPORARY diagnostic logging - remove once the mobile/native RSVP
        // blank-screen bug is actually confirmed fixed. The FAB-overlap fix
        // did NOT resolve it (still reproduces identically on a real
        // iPhone), so this logs every tap inside the frame (not just ones
        // that match) to see exactly what's being tapped and at which step
        // this stops.
        // eslint-disable-next-line no-console
        console.log("[BuiltPageFrame] tap", {
          type: e.type,
          tag: target?.tagName,
          id: (target as HTMLElement | null)?.id,
          className: (target as HTMLElement | null)?.className,
          text: (target?.textContent || "").trim().slice(0, 40),
          hasOnCtaClick: !!onCtaClickRef.current,
        });
        if (!onCtaClickRef.current) return;
        const cta = findRsvpCta(target);
        // eslint-disable-next-line no-console
        console.log("[BuiltPageFrame] findRsvpCta result", {
          matched: !!cta,
          ctaTag: (cta as HTMLElement | null)?.tagName,
          ctaId: (cta as HTMLElement | null)?.id,
          ctaClassName: (cta as HTMLElement | null)?.className,
          ctaText: (cta?.textContent || "").trim().slice(0, 40),
        });
        if (!cta) return;
        e.preventDefault();
        e.stopPropagation();
        // A handled touchend is typically followed by a synthesized click
        // moments later even after preventDefault() - skip it rather than
        // fire the RSVP flow a second time for the same tap.
        if (e.type === "click" && Date.now() - touchHandledAt < 600) {
          // eslint-disable-next-line no-console
          console.log("[BuiltPageFrame] skipping click - already handled via touchend");
          return;
        }
        if (e.type === "touchend") touchHandledAt = Date.now();
        // eslint-disable-next-line no-console
        console.log("[BuiltPageFrame] invoking onCtaClick");
        onCtaClickRef.current();
      };
      doc.addEventListener("touchend", handleTap, { capture: true, passive: false });
      doc.addEventListener("click", handleTap, true);
      // TEMPORARY diagnostic logging - confirms the listeners actually got
      // attached to this document on this device, rather than assuming it
      // from the code ever running `bind()` at all.
      // eslint-disable-next-line no-console
      console.log("[BuiltPageFrame] bind() attached touchend+click listeners", {
        readyState: doc.readyState,
      });
      return () => {
        doc.removeEventListener("touchend", handleTap, true);
        doc.removeEventListener("click", handleTap, true);
      };
    };
    let cleanup = iframe.contentDocument?.readyState === "complete" ? bind() : undefined;
    const onLoad = () => {
      // TEMPORARY diagnostic logging - separate from the bind() confirmation
      // above: this fires on every native iframe 'load' event regardless of
      // whether contentDocument is usable, to rule out the sandboxed srcDoc
      // iframe not behaving as expected on this specific device/iOS version
      // (e.g. 'load' firing with contentDocument still null, or not
      // "complete").
      // eslint-disable-next-line no-console
      console.log("[BuiltPageFrame] iframe 'load' event fired", {
        contentDocumentIsNull: iframe.contentDocument === null,
        readyState: iframe.contentDocument?.readyState ?? null,
      });
      cleanup?.();
      cleanup = bind();
    };
    iframe.addEventListener("load", onLoad);
    return () => {
      iframe.removeEventListener("load", onLoad);
      cleanup?.();
    };
  }, [editable, srcDoc]);

  useImperativeHandle(
    ref,
    () => ({
      extractHtml: () => {
        const doc = iframeRef.current?.contentDocument;
        if (!doc?.documentElement) return html;
        // Clone before stripping so the live, still-editable document is
        // untouched — the caller decides whether to keep editing or exit.
        const clone = doc.documentElement.cloneNode(true) as HTMLElement;
        clone.querySelectorAll(`[${EDIT_MARK}]`).forEach((el) => {
          el.removeAttribute("contenteditable");
          el.removeAttribute(EDIT_MARK);
        });
        clone.querySelector(`style[${EDIT_STYLE_MARK}]`)?.remove();
        return "<!doctype html>\n" + clone.outerHTML;
      },
    }),
    [html],
  );

  return (
    <>
      <style>{FRAME_CSS}</style>
      <iframe
        ref={iframeRef}
        className="buildit-frame"
        style={{ "--buildit-frame-offset": `${offsetPx}px` } as React.CSSProperties}
        title={title}
        srcDoc={srcDoc}
        sandbox="allow-same-origin"
        referrerPolicy="no-referrer"
      />
    </>
  );
});
BuiltPageFrame.displayName = "BuiltPageFrame";

export default BuiltPageFrame;
