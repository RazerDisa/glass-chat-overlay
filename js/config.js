/*
 * Glass Chat — общие настройки для оверлея и панели управления.
 * Порядок применения: значения по умолчанию → localStorage (панель) → параметры ссылки.
 */
(function (global) {
  'use strict';

  const DEFAULTS = {
    channel: '',

    // Тема оформления
    theme: 'clover',        // clover — неоновая рамка с клевером, glass — стекло
    themeAccent: '#7cff8a', // цвет неона
    gemColor: '#5ccf84',    // цвет кристаллов клевера
    frameFill: 85,          // %, плотность тёмной заливки рамки
    showClover: true,       // клевер над окошком
    cloverGlow: 30,         // %, свечение клевера
    showVines: true,        // веточки с листиками по углам
    showSparkles: true,     // мерцающие звёздочки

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
    useNameColor: false,
    roleGlow: true,

    // Стекло
    glassOpacity: 16,       // %
    glassDarken: 40,        // %
    glassTint: '#ffffff',
    glassShine: true,
    borderRadius: 18,       // px при 100% масштабе

    // Эмоуты и фильтры
    showEmotes: true,
    thirdPartyEmotes: true, // 7TV, BTTV, FFZ
    hideCommands: true,
    hideLinks: false,

    // Общий чат (Shared Chat) и боты
    onlyOwnChat: true,      // в общем чате показывать только сообщения с канала стримера
    hideBots: true,         // скрывать известных ботов (список KNOWN_BOTS)
    hideBotSuffix: true,    // скрывать ники, оканчивающиеся на «bot»
    ignoredUsers: '',       // свои ники через запятую

    // Отображение ролей: подпись, цвет, показывать ли плашку
    labelBroadcaster: 'Стример',
    colorBroadcaster: '#ff4d6d',
    showBroadcaster: true,
    labelModerator: 'Модератор',
    colorModerator: '#2ee59d',
    showModerator: true,
    labelVip: 'VIP',
    colorVip: '#e05dff',
    showVip: true,
    labelSubscriber: 'Подписчик',
    colorSubscriber: '#8c7bff',
    showSubscriber: true,
    labelViewer: 'Зритель',
    colorViewer: '#c8d6e6',
    showViewer: true,

    // Свои роли для конкретных зрителей: «ник = Подпись = #цвет», по одному на строку
    customRoles: '',
  };

  // Известные боты Twitch (логины в нижнем регистре)
  const KNOWN_BOTS = [
    'nightbot', 'streamelements', 'streamlabs', 'moobot', 'fossabot', 'wizebot', 'deepbot',
    'phantombot', 'botisimo', 'coebot', 'ankhbot', 'vivbot', 'sery_bot', 'botrixoficial',
    'kofistreambot', 'creatisbot', 'own3d', 'soundalerts', 'streamlootsbot', 'blerp',
    'pokemoncommunitygame', 'frostytoolsdotcom', 'commanderroot', 'stay_hydrated_bot',
    'songlistbot', 'buttsbot', 'dixperbot', 'pretzelrocks', 'tangiabot', 'supibot',
    'streamstickers', 'playwithviewers', 'lolrankbot', 'tipeeestreambot', 'donationalerts', 'memealerts',
    'electricallongboard', 'drapsnatt', 'lurxx',
    'regressz', 'aliceydra', 'anotherttvviewer', 'streamholics',
    'mixitupbot', 'firebot',
    'botbear1110', 'potatbotat', 
  ];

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
    KNOWN_BOTS,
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
