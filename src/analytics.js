import './analytics.css';

const measurementId = 'G-Q6FDSK52RM';
const preference = 'capa3d:analytics:v1';
const production = ['capaco3d.com', 'www.capaco3d.com'].includes(location.hostname);
let enabled = false;
let loaded = false;

function gtag() {
  window.dataLayer.push(arguments);
}

export function track(name, params = {}) {
  if (enabled) gtag('event', name, params);
}

function enable() {
  if (enabled) return;
  enabled = true;
  window['ga-disable-' + measurementId] = false;
  window.dataLayer ??= [];
  if (!loaded) {
    window.gtag = gtag;
    gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_personalization: 'denied',
      ad_user_data: 'denied',
    });
  }
  gtag('consent', 'update', { analytics_storage: 'granted' });
  if (loaded) return;
  loaded = true;

  // Never send a raw URL, fragment, referrer path or form field.
  const config = {
    page_location: location.origin + location.pathname,
    page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  };
  const query = new URLSearchParams(location.search);
  for (const key of ['source', 'medium', 'campaign']) {
    const value = query.get('utm_' + key);
    if (/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value ?? '')) {
      config[key === 'campaign' ? 'campaign_name' : 'campaign_' + key] = value;
    }
  }
  // The Google tag may initialize its destination at 'js', before 'config'.
  gtag('set', config);
  gtag('js', new Date());
  gtag('config', measurementId);
  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'origin';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(script);
  document.dispatchEvent(new Event('analytics-ready'));
}

function disable() {
  enabled = false;
  window['ga-disable-' + measurementId] = true;
  if (loaded) gtag('consent', 'update', { analytics_storage: 'denied' });
  for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
    const expired = name + '=; Max-Age=0; Path=/; Secure';
    document.cookie = expired;
    document.cookie = expired + '; Domain=capaco3d.com';
  }
}

function readChoice() {
  try {
    return localStorage.getItem(preference);
  } catch {
    return null;
  }
}

function setup() {
  const settings = document.querySelector('[data-privacy]');
  const notice = document.createElement('aside');
  notice.id = 'analytics-notice';
  notice.className = 'privacy-notice';
  notice.setAttribute('aria-label', 'Privacidad y cookies');
  notice.innerHTML = `
    <p>¿Aceptas <strong>cookies de Google Analytics</strong> para medir visitas, contactos y cotizaciones?
      <a href="https://policies.google.com/technologies/partner-sites?hl=es" target="_blank" rel="noopener noreferrer">Más información</a></p>
    <div>
      <button type="button" value="denied">Rechazar</button>
      <button type="button" value="granted">Aceptar</button>
    </div>`;
  notice.hidden = true;
  document.body.append(notice);
  settings.hidden = false;
  settings.setAttribute('aria-controls', notice.id);
  const options = notice.querySelectorAll('button');
  let fromFooter = false;
  function show(open) {
    notice.hidden = !open;
    settings.setAttribute('aria-expanded', String(open));
  }
  settings.onclick = () => {
    fromFooter = true;
    show(true);
    options[enabled ? 1 : 0].focus({ preventScroll: true });
  };
  for (const option of options) {
    option.onclick = () => {
      try {
        localStorage.setItem(preference, option.value);
      } catch {
        // Storage can be blocked. The choice still applies to this document.
      }
      show(false);
      if (option.value === 'granted') enable();
      else disable();
      if (fromFooter) settings.focus({ preventScroll: true });
      fromFooter = false;
    };
  }
  function restore() {
    const choice = readChoice();
    show(!choice);
    if (choice === 'granted') enable();
    else if (enabled) disable();
  }
  restore();
  window.addEventListener('storage', (event) => {
    if (event.key === preference || event.key === null) restore();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) restore();
  });

  document.addEventListener('click', (event) => {
    if (!enabled) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    let method;
    if (link.hostname === 'wa.me') method = 'whatsapp';
    else if (link.hostname === 'www.instagram.com') method = 'instagram';
    else if (link.protocol === 'mailto:') method = 'email';
    if (method) track('contact_click', { method });
  }, true);
}

if (production) setup();
