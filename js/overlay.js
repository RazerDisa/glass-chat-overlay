/*
 * Glass Chat — сам оверлей для OBS.
 */
(function () {
  'use strict';

  const GC = window.GlassChat;
  const params = new URLSearchParams(location.search);
  const DEMO = params.has('demo');
  const PREVIEW = params.has('preview');
  const URL_CHANNEL = GC.normalizeChannel(params.get('channel'));

  const root = document.documentElement;
  const chatEl = document.getElementById('chat');
  const statusEl = document.getElementById('status');

  let S = GC.load();
  const messages = []; // { id, userId, login, el, timer, removing }
  let thirdPartyEmotes = new Map();
  let emotesRoom = null;
  let demoTimer = null;

  const HARD_LIMIT = 100;
  const SYSTEM_FONT = 'Системный';
  const loadedFonts = new Set();

  if (PREVIEW) document.body.classList.add('is-preview');

  /* ---------------- Роли ---------------- */

  // key — класс сообщения, badges — бейджи Twitch, cap — суффикс ключей настроек
  const ROLES = [
    { key: 'broadcaster', badges: ['broadcaster'], cap: 'Broadcaster' },
    { key: 'moderator', badges: ['moderator', 'lead_moderator'], cap: 'Moderator' },
    { key: 'vip', badges: ['vip'], cap: 'Vip' },
    { key: 'subscriber', badges: ['founder', 'subscriber'], cap: 'Subscriber' },
    { key: 'viewer', badges: [], cap: 'Viewer' },
  ];

  /** «ник = Подпись = #цвет» по строкам → Map(login → {label, color}) */
  let customRoles = new Map();

  function parseCustomRoles(text) {
    const map = new Map();
    String(text || '').split(/\r?\n/).forEach((line) => {
      const parts = line.split(/\s*[=|]\s*/).map((x) => x.trim());
      const login = (parts[0] || '').replace(/^@/, '').toLowerCase();
      if (!login || !parts[1]) return;
      const color = /^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(parts[2] || '') ? parts[2] : '';
      map.set(login, { label: parts[1], color: color && (color[0] === '#' ? color : '#' + color) });
    });
    return map;
  }

  function detectRole(msg) {
    const custom = customRoles.get(String(msg.login).toLowerCase());
    if (custom) return { key: 'custom', label: custom.label, color: custom.color, labelKey: '' };
    const badges = msg.badges || {};
    const role = ROLES.find((r) => r.badges.some((b) => b in badges)) || ROLES[ROLES.length - 1];
    return { key: role.key, label: S['label' + role.cap], labelKey: 'label' + role.cap };
  }

  /* ---------------- Цвета ---------------- */

  const DEFAULT_COLORS = ['#FF4D4D', '#4D7CFF', '#2EE59D', '#FF7A45', '#B36BFF', '#FFC93C',
    '#2ED3E5', '#FF5DA2', '#7BE54D', '#5DA9FF', '#FF8F5D', '#C08CFF'];

  function hashColor(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return DEFAULT_COLORS[Math.abs(h) % DEFAULT_COLORS.length];
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return [255, 255, 255];
    let v = m[1];
    if (v.length === 3) v = v.split('').map((c) => c + c).join('');
    const n = parseInt(v, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  }

  /** Делает цвет ника читаемым на тёмном стекле. */
  function readableColor(hex) {
    const [h, s, l] = rgbToHsl(hexToRgb(hex));
    return 'hsl(' + Math.round(h) + ' ' + Math.round(Math.min(s, 95)) + '% ' +
      Math.round(Math.max(l, 64)) + '%)';
  }

  /* ---------------- Применение настроек ---------------- */

  function loadFont(name) {
    if (!name || name === SYSTEM_FONT || loadedFonts.has(name)) return;
    loadedFonts.add(name);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' +
      encodeURIComponent(name).replace(/%20/g, '+') + ':wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }

  function updateScale() {
    let k = 1;
    if (S.scaleMode === 'width') k = window.innerWidth / Math.max(100, S.baseWidth);
    else if (S.scaleMode === 'height') k = window.innerHeight / 720;
    const px = Math.max(6, 16 * k * (S.fontSize / 100));
    root.style.fontSize = px.toFixed(2) + 'px';
  }

  function applySettings() {
    const style = root.style;
    style.setProperty('--glass-a', (S.glassOpacity / 100).toFixed(3));
    style.setProperty('--glass-dark', (S.glassDarken / 100).toFixed(3));
    style.setProperty('--tint-rgb', hexToRgb(S.glassTint).join(', '));
    style.setProperty('--radius', (S.borderRadius / 16).toFixed(3) + 'em');
    style.setProperty('--gap', (S.gap / 16).toFixed(3) + 'em');
    style.setProperty('--font', S.fontFamily === SYSTEM_FONT
      ? 'system-ui, "Segoe UI", Roboto, sans-serif'
      : '"' + S.fontFamily + '", system-ui, "Segoe UI", Roboto, sans-serif');
    loadFont(S.fontFamily);

    const cls = document.body.classList;
    cls.toggle('dir-down', S.direction === 'down');
    cls.toggle('align-right', S.align === 'right');
    cls.toggle('no-avatars', !S.showAvatars);
    cls.toggle('no-role', !S.showRole);
    ROLES.forEach((r) => {
      style.setProperty('--role-' + r.key, hexToRgb(S['color' + r.cap]).join(', '));
      cls.toggle('hide-role-' + r.key, !S['show' + r.cap]);
    });
    customRoles = parseCustomRoles(S.customRoles);
    cls.toggle('no-name-color', !S.useNameColor);
    cls.toggle('no-glow', !S.roleGlow);
    cls.toggle('no-shine', !S.glassShine);
    cls.toggle('no-text-shadow', !S.textShadow);
    cls.toggle('show-time', S.showTime);
    cls.toggle('fade-edge', S.fadeEdge);
    cls.toggle('no-anim', !S.animations);

    // Тема
    const clover = S.theme !== 'glass';
    cls.toggle('theme-clover', clover);
    cls.toggle('theme-glass', !clover);
    cls.toggle('no-clover', !S.showClover);
    cls.toggle('no-vines', !S.showVines);
    cls.toggle('no-sparkles', !S.showSparkles);
    style.setProperty('--accent-rgb', hexToRgb(S.themeAccent).join(', '));
    style.setProperty('--clover-glow', (S.cloverGlow / 100).toFixed(2));
    style.setProperty('--gem-rgb', hexToRgb(S.gemColor).join(', '));
    style.setProperty('--frame-fill', (S.frameFill / 100).toFixed(3));
    if (clover) loadFont('JetBrains Mono');

    // Подписи ролей могли поменяться — обновляем уже показанные сообщения
    messages.forEach((m) => {
      const chip = m.el.querySelector('.role');
      if (chip && chip.dataset.label) chip.textContent = S[chip.dataset.label] || chip.textContent;
    });

    updateScale();
    messages.forEach((m) => drawFrame(m.el.querySelector('.bubble')));

    if (!DEMO) twitch.join(S.channel);
    if (S.thirdPartyEmotes && emotesRoom) ensureEmotes(emotesRoom);

    updateStatus();
    scheduleTrim();
  }

  function applyIncoming(obj) {
    const next = Object.assign({}, GC.DEFAULTS, GC.sanitize(obj));
    next.channel = GC.normalizeChannel(next.channel) || URL_CHANNEL;
    S = next;
    applySettings();
  }

  /* ---------------- Статус ---------------- */

  let connState = 'idle';
  let statusTimer = null;

  function showStatus(text, kind, sticky) {
    clearTimeout(statusTimer);
    statusEl.textContent = text;
    statusEl.dataset.kind = kind || '';
    statusEl.classList.add('visible');
    if (!sticky) statusTimer = setTimeout(() => statusEl.classList.remove('visible'), 3500);
  }

  function hideStatus() {
    clearTimeout(statusTimer);
    statusEl.classList.remove('visible');
  }

  function updateStatus() {
    if (DEMO || PREVIEW) return hideStatus();
    if (!S.channel) return showStatus('Укажите канал Twitch в панели настроек', 'warn', true);
    if (connState === 'connected') return showStatus('Подключено к #' + S.channel, 'ok');
    if (connState === 'error') return showStatus('Не удалось войти в #' + S.channel, 'warn', true);
    if (connState === 'disconnected') return showStatus('Переподключение…', 'warn', true);
    return showStatus('Подключение к #' + S.channel + '…', '', true);
  }

  /* ---------------- Эмоуты ---------------- */

  function ensureEmotes(roomId) {
    emotesRoom = roomId;
    if (!S.thirdPartyEmotes || ensureEmotes.loadedFor === roomId) return;
    ensureEmotes.loadedFor = roomId;
    window.TwitchUtils.loadThirdPartyEmotes(roomId).then((map) => {
      if (emotesRoom === roomId) thirdPartyEmotes = map;
    });
  }

  function emoteImg(src, alt) {
    const img = document.createElement('img');
    img.className = 'emote';
    img.src = src;
    img.alt = alt;
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.replaceWith(document.createTextNode(alt));
    return img;
  }

  const URL_RE = /^(https?:\/\/|www\.)\S+$/i;

  function renderText(msg) {
    const frag = document.createDocumentFragment();
    const chars = Array.from(msg.text);
    const emotes = S.showEmotes ? (msg.emotes || []) : [];
    let emoteCount = 0;
    let textCount = 0;
    let pos = 0;

    const pushText = (str) => {
      str.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (S.showEmotes && S.thirdPartyEmotes && thirdPartyEmotes.has(part)) {
          frag.append(emoteImg(thirdPartyEmotes.get(part), part));
          emoteCount++;
        } else if (URL_RE.test(part)) {
          const span = document.createElement('span');
          span.className = 'link';
          span.textContent = S.hideLinks ? '[ссылка]' : part;
          frag.append(span);
          textCount++;
        } else {
          frag.append(document.createTextNode(part));
          if (part.trim()) textCount++;
        }
      });
    };

    emotes.forEach((e) => {
      if (e.start < pos || e.start >= chars.length) return;
      if (e.start > pos) pushText(chars.slice(pos, e.start).join(''));
      const name = chars.slice(e.start, e.end + 1).join('');
      frag.append(emoteImg('https://static-cdn.jtvnw.net/emoticons/v2/' + e.id + '/default/dark/2.0', name));
      emoteCount++;
      pos = e.end + 1;
    });
    if (pos < chars.length) pushText(chars.slice(pos).join(''));

    return { frag, emoteOnly: emoteCount > 0 && textCount === 0 };
  }

  /* ---------------- Построение сообщения ---------------- */

  function initials(name) {
    const clean = String(name).replace(/[^\p{L}\p{N}]/gu, '');
    return (clean[0] || '?').toUpperCase();
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function loadAvatar(avatar, msg) {
    if (msg.avatar) return attachAvatar(avatar, msg.avatar);
    if (msg.demo || !window.GlassAvatars) return;
    window.GlassAvatars.get(msg.login).then((url) => { if (url) attachAvatar(avatar, url); });
  }

  function attachAvatar(avatar, url) {
    const img = new Image();
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      avatar.append(img);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('loaded')));
    };
    img.src = url;
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /* ---------------- Тема «Клевер»: рамка и украшения ---------------- */

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgUse(className, symbol) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', className);
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + symbol);
    use.setAttribute('width', '100%');
    use.setAttribute('height', '100%');
    svg.append(use);
    return svg;
  }

  function hexPoints(x, y, w, h, c) {
    const m = y + h / 2;
    return [
      [x + c, y], [x + w - c, y], [x + w, m], [x + w - c, y + h], [x + c, y + h], [x, m],
    ].map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ');
  }

  /** Двойная неоновая рамка со скошенными краями точно по размеру окошка. */
  function drawFrame(bubble) {
    if (!bubble) return;
    const svg = bubble.querySelector('.frame');
    if (!svg) return;
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    if (!w || !h) return;
    const em = parseFloat(getComputedStyle(bubble).fontSize) || 16;
    const c = Math.min(h / 2, em * 0.95);
    const s1 = Math.max(1, em * 0.09);
    const s2 = Math.max(0.8, em * 0.05);
    const d = em * 0.28;
    const o = s1 / 2;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.innerHTML =
      '<polygon class="f-fill" points="' + hexPoints(o, o, w - 2 * o, h - 2 * o, c) + '"/>' +
      '<polygon class="f-outer" stroke-width="' + s1.toFixed(2) + '" points="' +
        hexPoints(o, o, w - 2 * o, h - 2 * o, c) + '"/>' +
      '<polygon class="f-inner" stroke-width="' + s2.toFixed(2) + '" points="' +
        hexPoints(d * 1.7, d, w - d * 3.4, h - d * 2, c * 0.82) + '"/>';
  }

  const frameObserver = 'ResizeObserver' in window
    ? new ResizeObserver((entries) => entries.forEach((e) => drawFrame(e.target)))
    : null;

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  // Места для звёздочек вокруг рамки (в % от размера окошка)
  const SPARK_SPOTS = [[-4, -18, 12, 32], [58, 88, -38, -12], [22, 70, 104, 118], [100, 106, 10, 40]];

  function decorate(bubble) {
    const frame = document.createElementNS(SVG_NS, 'svg');
    frame.setAttribute('class', 'frame');
    frame.setAttribute('aria-hidden', 'true');
    bubble.append(frame);

    ['tl', 'tr', 'bl', 'br'].forEach((corner) => bubble.append(svgUse('vine vine-' + corner, 'gc-vine')));
    bubble.append(svgUse('clover-top', 'gc-clover'));

    SPARK_SPOTS.forEach(([x1, x2, y1, y2]) => {
      const sp = svgUse('spark', 'gc-sparkle');
      const size = rand(0.32, 0.72);
      sp.style.left = rand(x1, x2) + '%';
      sp.style.top = rand(y1, y2) + '%';
      sp.style.width = size + 'em';
      sp.style.height = size + 'em';
      sp.style.animationDelay = rand(0, 3).toFixed(2) + 's';
      sp.style.animationDuration = rand(2.2, 4).toFixed(2) + 's';
      bubble.append(sp);
    });

    if (frameObserver) frameObserver.observe(bubble);
  }

  function buildMessage(msg) {
    const role = detectRole(msg);
    const color = readableColor(msg.color || hashColor(msg.login));

    const wrap = el('div', 'msg role-' + role.key + (msg.action ? ' is-action' : ''));
    wrap.dataset.id = msg.id;
    wrap.style.setProperty('--name', color);
    if (role.color) wrap.style.setProperty('--role', hexToRgb(role.color).join(', '));

    const card = el('div', 'card');

    const avatar = el('div', 'avatar');
    avatar.append(el('span', 'initials', initials(msg.name)));
    if (S.showAvatars) loadAvatar(avatar, msg);

    const bubble = el('div', 'bubble');
    const head = el('div', 'head');
    head.append(el('span', 'name', msg.name));
    const chip = el('span', 'role', role.label);
    if (role.labelKey) chip.dataset.label = role.labelKey;
    if (!role.label) chip.hidden = true;
    head.append(chip);
    head.append(el('span', 'time', formatTime(msg.time)));

    const text = el('div', 'text');
    const rendered = renderText(msg);
    text.append(rendered.frag);
    if (rendered.emoteOnly) text.classList.add('emote-only');

    bubble.append(head, text);
    decorate(bubble);
    card.append(avatar, bubble);
    wrap.append(card);
    return wrap;
  }

  /* ---------------- Анимации ---------------- */

  function dur(ms) {
    return ms * 100 / Math.max(10, S.animSpeed);
  }

  function enterFrames() {
    const sx = S.align === 'right' ? 1 : -1;
    const sy = S.direction === 'down' ? -1 : 1;
    switch (S.animStyle) {
      case 'fade':
        return [{ opacity: 0 }, { opacity: 1 }];
      case 'pop':
        return [
          { opacity: 0, transform: 'scale(.6)' },
          { opacity: 1, transform: 'scale(1.04)', offset: 0.65 },
          { opacity: 1, transform: 'scale(1)' },
        ];
      case 'blur':
        return [
          { opacity: 0, filter: 'blur(12px)', transform: 'scale(1.06)' },
          { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' },
        ];
      case 'rise':
        return [
          { opacity: 0, transform: 'translateY(' + (sy * 1.6) + 'em) scale(.97)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ];
      case 'slide':
      default:
        return [
          { opacity: 0, transform: 'translateX(' + (sx * 2.4) + 'em) scale(.96)' },
          { opacity: 1, transform: 'translateX(0) scale(1)' },
        ];
    }
  }

  function exitFrames() {
    const sx = S.align === 'right' ? 1 : -1;
    const sy = S.direction === 'down' ? 1 : -1;
    switch (S.animStyle) {
      case 'fade':
        return [{ opacity: 1 }, { opacity: 0 }];
      case 'pop':
        return [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.75)' }];
      case 'blur':
        return [
          { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' },
          { opacity: 0, filter: 'blur(12px)', transform: 'scale(.97)' },
        ];
      case 'rise':
        return [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(' + (sy * 1.2) + 'em)' },
        ];
      case 'slide':
      default:
        return [
          { opacity: 1, transform: 'translateX(0)' },
          { opacity: 0, transform: 'translateX(' + (sx * 1.8) + 'em)' },
        ];
    }
  }

  function animateIn(item) {
    if (!S.animations || !item.el.animate) return;
    const wrap = item.el;
    const card = wrap.firstElementChild;
    const h = wrap.offsetHeight;
    wrap.animate([{ height: '0px' }, { height: h + 'px' }], {
      duration: dur(340),
      easing: 'cubic-bezier(.25, .8, .25, 1)',
    });
    card.animate(enterFrames(), {
      duration: dur(560),
      delay: dur(110),
      easing: 'cubic-bezier(.16, 1, .3, 1)',
      fill: 'backwards',
    });
  }

  function removeItem(item, opts) {
    opts = opts || {};
    if (item.removing) return;
    item.removing = true;
    clearTimeout(item.timer);

    const finish = () => {
      if (frameObserver) frameObserver.unobserve(item.el.querySelector('.bubble'));
      item.el.remove();
      const i = messages.indexOf(item);
      if (i !== -1) messages.splice(i, 1);
    };

    if (!S.animations || opts.instant || !item.el.animate) return finish();

    const wrap = item.el;
    const card = wrap.firstElementChild;
    wrap.getAnimations().forEach((a) => a.finish());
    card.getAnimations().forEach((a) => a.finish());

    const out = card.animate(exitFrames(), {
      duration: dur(opts.fast ? 260 : 480),
      easing: 'cubic-bezier(.4, 0, .2, 1)',
      fill: 'forwards',
    });
    out.finished.then(() => {
      const collapse = wrap.animate(
        [{ height: wrap.offsetHeight + 'px' }, { height: '0px' }],
        { duration: dur(300), easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' },
      );
      collapse.finished.then(finish, finish);
    }, finish);
  }

  /* ---------------- Лимиты и переполнение ---------------- */

  let trimTimer = null;

  function scheduleTrim(delay) {
    clearTimeout(trimTimer);
    trimTimer = setTimeout(trimOverflow, delay == null ? 60 : delay);
  }

  /** Убирает сообщения, которые не помещаются в высоту источника. */
  function trimOverflow() {
    const live = messages.filter((m) => !m.removing);
    const limit = S.maxMessages > 0 ? Math.min(S.maxMessages, HARD_LIMIT) : HARD_LIMIT;
    live.slice(0, Math.max(0, live.length - limit)).forEach((m) => removeItem(m, { fast: true }));

    const box = chatEl.getBoundingClientRect();
    const newest = live[live.length - 1];
    live.forEach((m) => {
      if (m.removing || m === newest) return;
      const r = m.el.getBoundingClientRect();
      if (S.direction === 'down') {
        if (r.top >= box.bottom) removeItem(m, { instant: true });
        else if (r.bottom > box.bottom + 1) removeItem(m, { fast: true });
      } else if (r.bottom <= box.top) {
        removeItem(m, { instant: true });
      } else if (r.top < box.top - 1) {
        removeItem(m, { fast: true });
      }
    });
  }

  /* ---------------- Обработка сообщений ---------------- */

  const KNOWN_BOTS = new Set(GC.KNOWN_BOTS);

  function isBot(login) {
    login = String(login || '').toLowerCase();
    if (S.hideBots && KNOWN_BOTS.has(login)) return true;
    if (S.hideBotSuffix && /bot$/.test(login) && login !== S.channel) return true;
    return S.ignoredUsers.split(/[\s,;]+/).some((n) => n && n.replace(/^@/, '').toLowerCase() === login);
  }

  /** Сообщение пришло из чужого канала общего чата (Shared Chat). */
  function isFromOtherChannel(msg) {
    return !!(msg.sourceRoomId && msg.roomId && msg.sourceRoomId !== msg.roomId);
  }

  function shouldSkip(msg) {
    if (!msg || !msg.text) return true;
    if (S.onlyOwnChat && isFromOtherChannel(msg)) return true;
    if (S.hideCommands && msg.text.trim().startsWith('!')) return true;
    if (isBot(msg.login)) return true;
    return false;
  }

  function addMessage(msg) {
    if (shouldSkip(msg)) return;
    const wrap = buildMessage(msg);
    if (S.direction === 'down') chatEl.prepend(wrap);
    else chatEl.append(wrap);

    const item = { id: msg.id, userId: msg.userId, login: msg.login, el: wrap, removing: false, timer: null };
    messages.push(item);
    animateIn(item);

    if (S.lifetime > 0) item.timer = setTimeout(() => removeItem(item), S.lifetime * 1000);
    trimOverflow();
    scheduleTrim(S.animations ? dur(460) : 30);
  }

  function deleteMessage(id) {
    messages.filter((m) => m.id === id).forEach((m) => removeItem(m, { fast: true }));
  }

  function clearUser(userId, login) {
    messages.filter((m) => m.userId === userId || m.login === login)
      .forEach((m) => removeItem(m, { fast: true }));
  }

  function clearAll() {
    messages.slice().forEach((m) => removeItem(m, { fast: true }));
  }

  /* ---------------- Подключения ---------------- */

  const twitch = new window.TwitchChat({
    message: addMessage,
    deleteMessage,
    clearUser,
    clearAll,
    room: (roomId) => ensureEmotes(roomId),
    status: (state) => {
      connState = state;
      updateStatus();
    },
  });

  function handleCommand(data) {
    if (!data || typeof data !== 'object' || data.source !== 'glass-chat') return;
    if (data.type === 'settings') applyIncoming(data.settings);
    else if (data.type === 'test') addMessage(window.GlassDemo.make(data.message));
    else if (data.type === 'clear') clearAll();
  }

  const bus = GC.createBus();
  if (bus) bus.onmessage = (e) => handleCommand(e.data);

  window.addEventListener('message', (e) => {
    if (e.origin === location.origin || e.origin === 'null') handleCommand(e.data);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === GC.STORAGE_KEY && !params.has('cfg')) applyIncoming(GC.readStorage());
  });

  window.addEventListener('resize', () => {
    updateScale();
    scheduleTrim(120);
  });

  function startDemo() {
    const tick = () => {
      addMessage(window.GlassDemo.make());
      demoTimer = setTimeout(tick, 1400 + Math.random() * 2200);
    };
    for (let i = 0; i < 3; i++) setTimeout(() => addMessage(window.GlassDemo.make()), i * 350);
    demoTimer = setTimeout(tick, 2200);
  }

  applySettings();
  if (DEMO) startDemo();

  // Небольшой API для отладки из консоли
  window.GlassOverlay = { addMessage, clearAll, get settings() { return S; } };
})();
