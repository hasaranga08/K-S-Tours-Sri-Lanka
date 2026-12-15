declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
  }
}

let isClickListenerAttached = false;
const processedClickEvents = new WeakSet<Event>();

function pushToDataLayer(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
  } catch {
    // Ensure analytics never interferes with navigation or form submission
  }
}

function stripPhoneNumbers(text: string): string {
  return text
    .replace(/\+?\d[\d\s\-().]{5,}\d/g, (match) => {
      const digitCount = match.replace(/\D/g, '').length;
      return digitCount >= 7 ? '' : match;
    })
    .replace(/\(\s*\)/g, '')
    .replace(/[:\-–|]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeWhatsAppUrl(rawUrl: string): string {
  const lower = rawUrl.trim().toLowerCase();
  if (lower.startsWith('whatsapp://')) {
    return 'whatsapp://';
  }
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}/`;
  } catch {
    return 'https://wa.me/';
  }
}

export function isWhatsAppHref(href: string): boolean {
  const lower = href.trim().toLowerCase();
  return (
    lower.startsWith('https://wa.me/') ||
    lower.startsWith('http://wa.me/') ||
    lower.startsWith('https://api.whatsapp.com/') ||
    lower.startsWith('http://api.whatsapp.com/') ||
    lower.startsWith('https://web.whatsapp.com/') ||
    lower.startsWith('whatsapp://')
  );
}

export function trackWhatsAppClick(params: {
  linkUrl: string;
  linkText?: string;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const cleanText = stripPhoneNumbers(params.linkText || '') || 'WhatsApp';

  pushToDataLayer({
    event: 'whatsapp_click',
    link_url: sanitizeWhatsAppUrl(params.linkUrl),
    link_text: cleanText,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export function trackPhoneClick(params?: { linkText?: string }): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const cleanText = stripPhoneNumbers(params?.linkText || '') || 'Phone Call';

  pushToDataLayer({
    event: 'phone_click',
    link_url: 'tel:',
    link_text: cleanText,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export function trackGenerateLead(params: {
  formId: string;
  formName: string;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  pushToDataLayer({
    event: 'generate_lead',
    form_id: params.formId,
    form_name: params.formName,
    page_location: window.location.href,
    page_title: document.title,
  });
}

function handleDocumentClick(event: MouseEvent): void {
  try {
    if (processedClickEvents.has(event)) return;

    const rawTarget = event.target;
    const element =
      rawTarget instanceof Element
        ? rawTarget
        : rawTarget instanceof Node
          ? rawTarget.parentElement
          : null;

    if (!element || typeof element.closest !== 'function') return;

    const anchor = element.closest('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;

    const rawHref = anchor.getAttribute('href') || '';
    const trimmedHref = rawHref.trim();
    if (!trimmedHref) return;

    if (trimmedHref.toLowerCase().startsWith('tel:')) {
      processedClickEvents.add(event);
      const rawText =
        anchor.textContent ||
        anchor.getAttribute('aria-label') ||
        anchor.getAttribute('title') ||
        '';
      trackPhoneClick({ linkText: rawText });
      return;
    }

    if (isWhatsAppHref(trimmedHref)) {
      processedClickEvents.add(event);
      const resolvedUrl = anchor.href || trimmedHref;
      const rawText =
        anchor.textContent ||
        anchor.getAttribute('aria-label') ||
        anchor.getAttribute('title') ||
        '';
      trackWhatsAppClick({
        linkUrl: resolvedUrl,
        linkText: rawText,
      });
    }
  } catch {
    // Never block link navigation
  }
}

export function registerLinkClickTracking(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  if (!isClickListenerAttached) {
    document.addEventListener('click', handleDocumentClick, { capture: true });
    isClickListenerAttached = true;
  }

  return () => {};
}

export function unregisterLinkClickTracking(): void {
  if (typeof document === 'undefined' || !isClickListenerAttached) return;
  document.removeEventListener('click', handleDocumentClick, { capture: true });
  isClickListenerAttached = false;
}
