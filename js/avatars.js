/*
 * Аватарки зрителей Twitch без авторизации.
 * Источники: api.ivr.fi (основной) и decapi.me (запасной). Результаты кешируются в localStorage.
 */
(function (global) {
  'use strict';

  const KEY = 'glass-chat:avatars:v1';
  const TTL_OK = 1000 * 60 * 60 * 24 * 3;   // 3 дня
  const TTL_MISS = 1000 * 60 * 10;          // 10 минут, если аватар не нашли
  const MAX_ENTRIES = 600;

  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cache = {}; }

  const pending = new Map();
  let saveTimer = null;

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const entries = Object.entries(cache);
        if (entries.length > MAX_ENTRIES) {
          entries.sort((a, b) => b[1].t - a[1].t);
          cache = Object.fromEntries(entries.slice(0, Math.floor(MAX_ENTRIES * 0.8)));
        }
        localStorage.setItem(KEY, JSON.stringify(cache));
      } catch (e) { /* noop */ }
    }, 500);
  }

  async function fromIvr(login) {
    const r = await fetch('https://api.ivr.fi/v2/twitch/user?login=' + encodeURIComponent(login));
    if (!r.ok) throw new Error(r.status);
    const data = await r.json();
    const user = Array.isArray(data) ? data[0] : data;
    return (user && user.logo) || null;
  }

  async function fromDecapi(login) {
    const r = await fetch('https://decapi.me/twitch/avatar/' + encodeURIComponent(login));
    if (!r.ok) throw new Error(r.status);
    const text = (await r.text()).trim();
    return /^https:\/\//.test(text) ? text : null;
  }

  function get(login) {
    login = String(login || '').toLowerCase();
    if (!login) return Promise.resolve(null);

    const hit = cache[login];
    if (hit && Date.now() - hit.t < (hit.u ? TTL_OK : TTL_MISS)) return Promise.resolve(hit.u);
    if (pending.has(login)) return pending.get(login);

    const job = (async () => {
      let url = null;
      for (const source of [fromIvr, fromDecapi]) {
        try {
          url = await source(login);
          if (url) break;
        } catch (e) { /* пробуем следующий источник */ }
      }
      cache[login] = { u: url, t: Date.now() };
      save();
      pending.delete(login);
      return url;
    })();

    pending.set(login, job);
    return job;
  }

  global.GlassAvatars = { get };
})(window);
