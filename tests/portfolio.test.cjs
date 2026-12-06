const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildMailto, resolveTheme } = require('../script.js');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');

test('Persian document and direction, form labels and accessible controls', () => {
  assert.match(html, /<html lang="fa" dir="rtl">/);
  assert.match(html, /<input type="email"[^>]+dir="ltr"/);
  for (const id of ['name','email','message']) {
    assert.ok(html.includes('for="' + id + '"'));
    assert.ok(html.includes('id="' + id + '"'));
  }
  assert.match(html, /id="contact-status" role="status" aria-live="polite"/);
  assert.match(html, /id="contact-submit"[^>]+disabled/);
  assert.doesNotMatch(html, /\bname="(?:name|email|message)"/);
  assert.match(html, /id="dark-mode-toggle"[^>]+aria-pressed="false"/);
});

test('theme follows OS by default and respects explicit choice', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('unexpected', false), 'light');
});

test('mailto retains Persian Unicode and encodes separators', () => {
  const href = buildMailto('hello+fa@example.org', 'آزاده', 'sender@example.org', 'سلام & موضوع؟ #۱');
  const url = new URL(href);
  assert.equal(url.pathname, 'hello%2Bfa@example.org');
  assert.equal(url.searchParams.get('subject'), 'پیام از وب‌سایت نمونه‌کار — آزاده');
  assert.equal(url.searchParams.get('body'), 'سلام & موضوع؟ #۱\r\n\r\nنام: آزاده\r\nایمیل: sender@example.org');
  assert.equal([...url.searchParams.keys()].length, 2);
});

test('rejects missing and malformed recipient, header injection', () => {
  for (const value of ['', 'bad', 'https://example.org', 'a@example.org?bcc=x@y.com', 'a@example.org\r\nbcc: x@y.com', 'a..b@example.org', '.a@example.org', 'a.@example.org']) {
    assert.equal(buildMailto(value, 'a', 'b', 'c'), null);
  }
  const url = new URL(buildMailto('a@example.org', 'Name\r\nBcc: other@example.org', 'sender@example.org', 'Hello'));
  assert.doesNotMatch(url.searchParams.get('subject'), /[\r\n]/);
});

function page({ stored = null, dark = false, recipient = '', storageFails = false } = {}) {
  const events = {};
  const elements = {};
  for (const id of ['dark-mode-toggle','theme-label','contact-form','contact-status','contact-hint','contact-submit','name','email','message']) {
    elements[id] = {dataset:{}, attrs:{}, textContent:'', value:'', hidden:false,
      setAttribute(key,value) { this.attrs[key] = value; },
      addEventListener(type, cb) { events[id + ':' + type] = cb; },
      reportValidity() { return true; }
    };
  }
  const root = {dataset:{}};
  const media = { matches:dark, addEventListener(type, cb) { events['media:' + type] = cb; } };
  const window = { location:{href:''}, matchMedia:() => media };
  const localStorage = {getItem() { if(storageFails) throw Error('unavailable'); return stored; },
    setItem(key, value) { if(storageFails) throw Error('unavailable'); stored = value; }};
  elements['contact-form'].dataset.contactEmail = recipient;
  vm.runInNewContext(source, {document:{documentElement:root,getElementById:id=>elements[id]},window,localStorage});
  return {root,elements,events,window,saved:()=>stored};
}

test('theme toggle updates state, survives blocked storage and ignores OS after selection', () => {
  const p = page({dark:true});
  assert.equal(p.root.dataset.theme, 'dark');
  p.events['media:change']({matches:false});
  assert.equal(p.root.dataset.theme, 'light');
  p.events['dark-mode-toggle:click']();
  assert.equal(p.root.dataset.theme, 'dark');
  assert.equal(p.elements['dark-mode-toggle'].attrs['aria-pressed'], 'true');
  assert.equal(p.saved(), 'dark');
  p.events['media:change']({matches:false});
  assert.equal(p.root.dataset.theme, 'dark');
  const blocked = page({storageFails:true});
  blocked.events['dark-mode-toggle:click']();
  assert.equal(blocked.root.dataset.theme, 'dark');
});

test('contact blocks unconfigured mail and opens draft only on valid input', () => {
  const p = page();
  assert.equal(p.elements['contact-submit'].disabled, false);
  const submit = () => p.events['contact-form:submit']({preventDefault(){}});
  submit();
  assert.match(p.elements['contact-status'].textContent,/تکمیل/);
  p.elements.name.value = 'آزاده'; p.elements.email.value = 'me@example.org'; p.elements.message.value = 'سلام';
  submit();
  assert.match(p.elements['contact-status'].textContent,/تنظیم/);
  assert.equal(p.window.location.href,'');
  p.elements['contact-form'].dataset.contactEmail = 'owner@example.org';
  submit();
  assert.match(p.window.location.href,/^mailto:owner@example\.org\?/);
  assert.match(p.elements['contact-status'].textContent,/پیش‌نویس/);
});
