// Sends one anonymous "visit" ping to your Google Apps Script web app.
(() => {
  const URL_ = 'https://script.google.com/macros/s/AKfycbwoR_jPXgX85zxfUcxW-Hods-urIJgwwTU4sQ1On7srq8g_zVMqDZVLzQ2qSdIUpcNQ/exec';          // the .../exec link from Apps Script
  const TOKEN = 'vk-L0g!x82QmZv';        // must match TOKEN in Code.gs

  try {
    if (!URL_ || URL_.startsWith('PASTE')) return;

    // log once per browser tab session (a refresh won't add another row)
    try {
      if (sessionStorage.getItem('visit-logged')) return;
      sessionStorage.setItem('visit-logged', '1');
    } catch (e) {}

    // anonymous id so you can tell new from returning visitors
    let vid = null, returning = false;
    try {
      vid = localStorage.getItem('visit-id');
      returning = !!vid;
      if (!vid) {
        vid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
        localStorage.setItem('visit-id', vid);
      }
    } catch (e) { vid = vid || 'n/a'; }

    const data = {
      token: TOKEN,
      vid, returning,
      utm: new URLSearchParams(location.search).get('utm_source') || '',
      page: location.href,
      ref: document.referrer,
      ua: navigator.userAgent,
      lang: navigator.language,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: screen.width + 'x' + screen.height
    };

    // no-cors + plain-text body avoids a CORS preflight; we don't need the reply
    fetch(URL_, { method: 'POST', mode: 'no-cors', keepalive: true, body: JSON.stringify(data) })
      .catch(() => {});
  } catch (e) { /* never break the page because of logging */ }
})();
