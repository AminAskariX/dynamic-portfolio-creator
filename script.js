// MIT | M. Amin Askari
'use strict';

function buildMailto(recipient, name, email, message) {
  const address = String(recipient || '').trim();
  // Conservative ASCII mailbox format; prevents mailto header injection.
  const match = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,63})$/i.exec(address);
  if (!match || address.length > 254 || match[1].length > 64 ||
      match[1].startsWith('.') || match[1].endsWith('.') || match[1].includes('..')) return null;
  const subject = encodeURIComponent('پیام از وب‌سایت نمونه‌کار — ' + String(name).replace(/[\r\n]/g, ' '));
  const body = encodeURIComponent(message + '\r\n\r\nنام: ' + name + '\r\nایمیل: ' + email);
  return 'mailto:' + encodeURIComponent(match[1]) + '@' + match[2] + '?subject=' + subject + '&body=' + body;
}

function resolveTheme(stored, prefersDark) {
  return stored === 'dark' || stored === 'light' ? stored : (prefersDark ? 'dark' : 'light');
}

function initPortfolio() {
  const root = document.documentElement;
  const toggle = document.getElementById('dark-mode-toggle');
  const label = document.getElementById('theme-label');
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let saved = null;
  try { saved = localStorage.getItem('portfolio-theme'); } catch { /* storage unavailable */ }
  let explicit = saved === 'light' || saved === 'dark';
  function applyTheme(theme) {
    root.dataset.theme = theme;
    toggle.setAttribute('aria-pressed', String(theme === 'dark'));
    label.textContent = theme === 'dark' ? 'روشن' : 'تیره';
  }
  applyTheme(resolveTheme(saved, media.matches));
  toggle.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    explicit = true;
    applyTheme(next);
    try { localStorage.setItem('portfolio-theme', next); } catch { /* theme still works */ }
  });
  if (media.addEventListener) media.addEventListener('change', event => {
    if (!explicit) applyTheme(resolveTheme(null, event.matches));
  });

  const form = document.getElementById('contact-form');
  const status = document.getElementById('contact-status');
  const hint = document.getElementById('contact-hint');
  if (buildMailto(form.dataset.contactEmail, '', '', '')) hint.hidden = true;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const message = document.getElementById('message').value.trim();
    if (!form.reportValidity() || !name || !email || !message) {
      status.textContent = 'لطفاً همه فیلدها را به‌درستی تکمیل کنید.';
      return;
    }
    const href = buildMailto(form.dataset.contactEmail, name, email, message);
    if (!href) {
      status.textContent = 'ایمیل مقصد هنوز به‌درستی تنظیم نشده است.';
      return;
    }
    status.textContent = 'پیش‌نویس در برنامه ایمیل باز می‌شود؛ ارسال نهایی را آنجا انجام دهید.';
    window.location.href = href;
  });
  document.getElementById('contact-submit').disabled = false;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { buildMailto, resolveTheme };
if (typeof document !== 'undefined') initPortfolio();
