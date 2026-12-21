/*
 * Glass Chat — общие настройки для оверлея и панели управления.
 * Порядок применения: значения по умолчанию → localStorage (панель) → параметры ссылки.
 */
(function (global) {
  'use strict';

  const DEFAULTS = {
    channel: '',

    // Текст и масштаб
    fontSize: 100,          // %, множитель размера
    fontFamily: 'Manrope',
    scaleMode: 'width',     // width | height | fixed
    baseWidth: 420,         // ширина источника, при которой шрифт = 100%
    textShadow: true,

    // Сообщения
    lifetime: 30,           // секунд, 0 = не исчезают
    maxMessages: 0,         // 0 = авто (сколько влезает по высоте)
    direction: 'up',        // up — новые снизу, down — новые сверху
    align: 'left',          // left | right
    gap: 10,                // px при 100% масштабе
    showTime: false,
    fadeEdge: true,

    // Анимации
    animations: true,
    animStyle: 'slide',     // slide | rise | pop | blur | fade
    animSpeed: 100,         // %

    // Зритель
    showAvatars: true,
    showRole: true,
    showViewerRole: true,
    useNameColor: true,
    roleGlow: true,

    // Стекло
    glassOpacity: 16,       // %
    glassDarken: 25,        // %
    glassTint: '#ffffff',
    glassShine: true,
    borderRadius: 18,       // px при 100% масштабе

    // Эмоуты и фильтры
    showEmotes: true,
    thirdPartyEmotes: true, // 7TV, BTTV, FFZ
    hideCommands: true,
    hideLinks: false,
    ignoredUsers: 'nightbot, streamelements, moobot, streamlabs, fossabot, wizebot',

    // Подписи ролей
    labelBroadcaster: 'Стример',
    labelModerator: 'Модератор',
    labelVip: 'VIP',
    labelSubscriber: 'Подписчик',
    labelViewer: 'Зритель',
  };

  const STORAGE_KEY = 'glass-chat:settings:v1';
  const BUS_NAME = 'glass-chat';

  function coerce(key, value) {
    const def = DEFAULTS[key];
    if (typeof def === 'boolean') {
      return value === true || value === 1 || value === '1' || value === 'true';
    }
    if (typeof def === 'number') {
      const n = parseFloat(value);
      return Number.isFinite(n) ? n : def;
    }
    return value == null ? def : String(value);
  }

  function sanitize(obj) {
    const out = {};
    if (!obj || typeof obj !== 'object') return out;
    for (const key of Object.keys(DEFAULTS)) {
      if (key in obj) out[key] = coerce(key, obj[key]);
    }
    return out;
  }

  /** Только отличающиеся от умолчаний значения — для компактного хранения и ссылок. */
  function diff(settings) {
    const out = {};
    for (const key of Object.keys(DEFAULTS)) {
      if (key in settings && settings[key] !== DEFAULTS[key]) out[key] = settings[key];
    }
    return out;
  }

  function readStorage() {
    try {
      return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
    } catch (e) {
      return {};
    }
  }

  function writeStorage(settings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(diff(settings)));
    } catch (e) { /* хранилище недоступно — не страшно */ }
  }

  function clearStorage() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
  }

  // base64url для UTF-8 строк
  function encode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(str) {
    try {
      const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) {
      return {};
    }
  }

  function normalizeChannel(value) {
    return String(value || '')
      .trim()
      .replace(/^https?:\/\/(www\.)?twitch\.tv\//i, '')
      .replace(/^#/, '')
      .split(/[/?#\s]/)[0]
      .toLowerCase();
  }

  function load(search) {
    const params = new URLSearchParams(search == null ? location.search : search);
    let settings = Object.assign({}, DEFAULTS, readStorage());

    // Полная ссылка: все настройки зашиты в параметр cfg
    if (params.has('cfg')) {
      settings = Object.assign({}, DEFAULTS, sanitize(decode(params.get('cfg'))));
    }
    // Любую настройку можно переопределить отдельным параметром: ?fontSize=140&align=right
    for (const key of Object.keys(DEFAULTS)) {
      if (params.has(key)) settings[key] = coerce(key, params.get(key));
    }
    settings.channel = normalizeChannel(settings.channel);
    return settings;
  }

  function overlayUrl(settings, mode) {
    const url = new URL('index.html', location.href);
    url.search = '';
    url.hash = '';
    if (mode === 'full') {
      const d = diff(settings);
      delete d.channel;
      if (settings.channel) url.searchParams.set('channel', settings.channel);
      if (Object.keys(d).length) url.searchParams.set('cfg', encode(d));
    } else if (settings.channel) {
      url.searchParams.set('channel', settings.channel);
    }
    return url.toString();
  }

  function createBus() {
    try {
      return 'BroadcastChannel' in global ? new BroadcastChannel(BUS_NAME) : null;
    } catch (e) {
      return null;
    }
  }

  global.GlassChat = {
    DEFAULTS,
    STORAGE_KEY,
    load,
    sanitize,
    diff,
    readStorage,
    writeStorage,
    clearStorage,
    encode,
    decode,
    normalizeChannel,
    overlayUrl,
    createBus,
  };
})(window);
