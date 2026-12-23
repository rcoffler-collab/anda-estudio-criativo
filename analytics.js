(() => {
  const id = 'G-V5EY0X11Y9';
  const key = 'anga.analytics.consent.v1';
  const ttl = 180 * 24 * 60 * 60 * 1000;
  let loaded = false;
  let allowed = false;
  let panel;
  const readChoice = () => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value && Date.now() - value.at < ttl ? value.choice : null;
    } catch { return null; }
  };
  function clearCookies() {
    for (const item of document.cookie.split(';')) {
      const name = item.trim().split('=')[0];
      if (!/^_ga(?:_|$)|^_gid$|^_gat/.test(name)) continue;
      for (const domain of ['', location.hostname, '.' + location.hostname]) {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax${domain ? '; domain=' + domain : ''}`;
      }
    }
  }
  function enable() {
    allowed = true;
    window['ga-disable-' + id] = false;
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
    window.gtag('js', new Date());
    window.gtag('config', id, {allow_google_signals:false, allow_ad_personalization_signals:false, page_location:location.origin + location.pathname, page_referrer:document.referrer ? new URL(document.referrer).origin : ''});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }
  function choose(choice) {
    try { localStorage.setItem(key, JSON.stringify({choice, at:Date.now()})); } catch {}
    if (choice === 'accepted') {
      if (loaded && !allowed) {
        // A fresh page avoids replaying events collected before withdrawal.
        location.reload();
        return;
      }
      enable();
    } else {
      allowed = false;
      window['ga-disable-' + id] = true;
      clearCookies();
    }
    panel?.remove();
    panel = null;
  }
  function showChoices() {
    if (panel) return;
    panel = document.createElement('section');
    panel.className = 'cookie-notice';
    panel.setAttribute('aria-label', 'Cookies de análise');
    panel.innerHTML = '<p>Podemos usar cookies para medir as visitas e melhorar o site? <a href="/privacidade">Saiba mais</a>.</p><div><button type="button" data-decline>Recusar</button><button type="button" data-accept>Aceitar análise</button></div>';
    panel.querySelector('[data-decline]').addEventListener('click', () => choose('declined'));
    panel.querySelector('[data-accept]').addEventListener('click', () => choose('accepted'));
    document.body.appendChild(panel);
  }
  const choice = readChoice();
  if (choice === 'accepted') enable();
  else { window['ga-disable-' + id] = true; clearCookies(); }
  if (!choice) showChoices();
  document.querySelectorAll('[data-cookie-settings]').forEach(button => button.addEventListener('click', showChoices));
  document.addEventListener('click', event => {
    if (!allowed || !window.gtag) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    const destination = new URL(link.href, location.href);
    const type = ['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(destination.hostname) ? 'whatsapp_click' : destination.protocol === 'mailto:' ? 'contact_email_click' : null;
    if (type) window.gtag('event', type, {send_to:id, contact_method:type === 'whatsapp_click' ? 'whatsapp' : 'email', page_path:location.pathname, transport_type:'beacon'});
  });
})();
