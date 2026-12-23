/*
 * Glass Chat — панель настроек стримера.
 */
(function () {
  'use strict';

  const GC = window.GlassChat;
  const D = GC.DEFAULTS;

  const FONTS = ['Manrope', 'Inter', 'Montserrat', 'Nunito', 'Rubik', 'Roboto',
    'Golos Text', 'Comfortaa', 'Unbounded', 'Системный'];

  const ROLE_ROWS = [
    ['Broadcaster', 'Стример'],
    ['Moderator', 'Модератор'],
    ['Vip', 'VIP'],
    ['Subscriber', 'Подписчик'],
    ['Viewer', 'Зритель'],
  ];

  const SCHEMA = [
    {
      id: 'channel',
      title: 'Канал',
      open: true,
      items: [
        { key: 'channel', type: 'text', label: 'Канал', placeholder: 'ник или ссылка на Twitch' },
        {
          key: 'onlyOwnChat', type: 'toggle', label: 'Общий чат: только мой канал',
          hint: 'Во время общего чата (Shared Chat) показываются только сообщения, написанные в вашем чате. Сообщения из чатов других стримеров скрываются.',
        },
      ],
    },
    {
      id: 'theme',
      title: 'Оформление',
      open: true,
      items: [
        { key: 'theme', type: 'seg', label: 'Тема', options: [['clover', '🍀 Клевер'], ['glass', 'Стекло']] },
        { key: 'themeAccent', type: 'color', label: 'Цвет неона', showIf: (s) => s.theme === 'clover' },
        { key: 'gemColor', type: 'color', label: 'Цвет кристаллов', showIf: (s) => s.theme === 'clover' },
        {
          key: 'frameFill', type: 'range', label: 'Заливка', min: 0, max: 100, step: 1, unit: '%',
          hint: 'Плотность тёмного фона внутри рамки.', showIf: (s) => s.theme === 'clover',
        },
        { key: 'showClover', type: 'toggle', label: 'Клевер над окошком', showIf: (s) => s.theme === 'clover' },
        {
          key: 'cloverGlow', type: 'range', label: 'Свечение клевера', min: 0, max: 100, step: 5, unit: '%',
          showIf: (s) => s.theme === 'clover' && s.showClover,
        },
        { key: 'showVines', type: 'toggle', label: 'Веточки по углам', showIf: (s) => s.theme === 'clover' },
        { key: 'showSparkles', type: 'toggle', label: 'Мерцающие звёздочки', showIf: (s) => s.theme === 'clover' },
      ],
    },
    {
      id: 'text',
      title: 'Текст и размер',
      items: [
        { key: 'fontSize', type: 'range', label: 'Размер шрифта', min: 50, max: 250, step: 5, unit: '%' },
        { key: 'fontFamily', type: 'select', label: 'Шрифт', options: FONTS.map((f) => [f, f]) },
        {
          key: 'scaleMode', type: 'select', label: 'Подстройка',
          options: [['width', 'По ширине'], ['height', 'По высоте'], ['fixed', 'Выключена']],
          hint: 'Чем больше источник, тем крупнее текст, окошки и аватарки. Количество сообщений зависит от высоты источника.',
        },
        {
          key: 'baseWidth', type: 'range', label: 'Ширина 100%', min: 200, max: 1200, step: 10, unit: 'px',
          hint: 'При такой ширине источника размер шрифта равен 100%.', showIf: (s) => s.scaleMode === 'width',
        },
        { key: 'textShadow', type: 'toggle', label: 'Тень под текстом' },
      ],
    },
    {
      id: 'messages',
      title: 'Сообщения',
      items: [
        { key: 'lifetime', type: 'range', label: 'Показ', min: 0, max: 300, step: 5, unit: ' с', zero: 'всегда' },
        {
          key: 'maxMessages', type: 'range', label: 'Максимум', min: 0, max: 50, step: 1, zero: 'авто',
          hint: '«Авто» — столько сообщений, сколько помещается по высоте источника.',
        },
        {
          key: 'direction', type: 'select', label: 'Новые',
          options: [['up', 'Снизу'], ['down', 'Сверху']],
        },
        { key: 'align', type: 'seg', label: 'Сторона', options: [['left', 'Слева'], ['right', 'Справа']] },
        { key: 'gap', type: 'range', label: 'Отступ', min: 0, max: 30, step: 1, unit: ' px' },
        { key: 'showTime', type: 'toggle', label: 'Время' },
        { key: 'fadeEdge', type: 'toggle', label: 'Затухание у края' },
      ],
    },
    {
      id: 'anim',
      title: 'Анимации',
      items: [
        { key: 'animations', type: 'toggle', label: 'Анимации' },
        {
          key: 'animStyle', type: 'select', label: 'Стиль',
          options: [['slide', 'Выезд сбоку'], ['rise', 'Всплытие'], ['pop', 'Пружинка'], ['blur', 'Из размытия'], ['fade', 'Растворение']],
          showIf: (s) => s.animations,
        },
        {
          key: 'animSpeed', type: 'range', label: 'Скорость', min: 25, max: 300, step: 5, unit: '%',
          showIf: (s) => s.animations,
        },
      ],
    },
    {
      id: 'roles',
      title: 'Роли и зрители',
      items: [
        { key: 'showRole', type: 'toggle', label: 'Плашка роли' },
        { key: 'showAvatars', type: 'toggle', label: 'Аватарки' },
        { key: 'useNameColor', type: 'toggle', label: 'Цвет ника из Twitch', hint: 'Выключено — ник цвета темы.' },
        { key: 'roleGlow', type: 'toggle', label: 'Подсветка цветом роли', showIf: (s) => s.theme === 'glass' },
        {
          type: 'roles', showIf: (s) => s.showRole,
          hint: 'Свой текст (можно с эмодзи), цвет и видимость плашки для каждой роли. Если подпись пустая, плашка скрывается.',
        },
        {
          key: 'customRoles', type: 'textarea', label: 'Свои роли для зрителей',
          placeholder: 'ник = Подпись = #цвет\nfriend123 = 🎨 Художник = #ff9f43',
          hint: 'По одной строке на зрителя: ник = подпись = #цвет (цвет можно не указывать). Своя роль заменяет роль из Twitch.',
        },
      ],
    },
    {
      id: 'glass',
      title: 'Стекло',
      showIf: (s) => s.theme === 'glass',
      items: [
        { key: 'glassOpacity', type: 'range', label: 'Яркость', min: 0, max: 60, step: 1, unit: '%' },
        {
          key: 'glassDarken', type: 'range', label: 'Затемнение', min: 0, max: 85, step: 1, unit: '%',
          hint: 'Повышает читаемость на светлых сценах.',
        },
        { key: 'borderRadius', type: 'range', label: 'Скругление', min: 0, max: 40, step: 1, unit: ' px' },
        { key: 'glassTint', type: 'color', label: 'Оттенок' },
        { key: 'glassShine', type: 'toggle', label: 'Глянцевый блик' },
      ],
    },
    {
      id: 'filters',
      title: 'Боты и фильтры',
      items: [
        {
          key: 'hideBots', type: 'toggle', label: 'Скрывать известных ботов',
          hint: 'Встроенный список: ' + GC.KNOWN_BOTS.join(', '),
        },
        {
          key: 'hideBotSuffix', type: 'toggle', label: 'Скрывать ники на «…bot»',
          hint: 'Скрывает ники, которые оканчиваются на «bot»: mychannelbot, sery_bot и т. п.',
        },
        {
          key: 'ignoredUsers', type: 'textarea', label: 'Скрыть ещё', placeholder: 'ники через запятую',
          hint: 'Например, ваш собственный бот с обычным ником.',
        },
        { key: 'hideCommands', type: 'toggle', label: 'Скрывать !команды' },
        { key: 'hideLinks', type: 'toggle', label: 'Скрывать ссылки' },
        { key: 'showEmotes', type: 'toggle', label: 'Эмоуты' },
        { key: 'thirdPartyEmotes', type: 'toggle', label: '7TV / BTTV / FFZ', showIf: (s) => s.showEmotes },
      ],
    },
  ];

  let S = Object.assign({}, D, GC.readStorage());
  const bus = GC.createBus();
  const controls = document.getElementById('controls');
  const fields = new Map(); // key → { row, item }

  /* ---------------- Отправка настроек ---------------- */

  function post(message) {
    message.source = 'glass-chat';
    if (bus) bus.postMessage(message);
  }

  let savedTimer = null;
  let pushTimer = null;

  function commit() {
    GC.writeStorage(S);
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => post({ type: 'settings', settings: S }), 30);
    updateLinks();
    updateVisibility();
    const badge = document.getElementById('saved');
    badge.classList.add('visible');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => badge.classList.remove('visible'), 1200);
  }

  /* ---------------- Построение формы ---------------- */

  const PANEL_KEY = 'glass-chat:panel-open';
  let openGroups = null;
  try { openGroups = JSON.parse(localStorage.getItem(PANEL_KEY)); } catch (e) { openGroups = null; }

  function h(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    });
    (children || []).forEach((c) => c && node.append(c));
    return node;
  }

  function formatValue(item, value) {
    if (item.zero && Number(value) === 0) return item.zero;
    return value + (item.unit || '');
  }

  function fillRange(input) {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--p', p + '%');
  }

  /** Подпись поля + значок «?» с подсказкой. */
  function caption(item, id) {
    const label = h('label', { for: id || '', text: item.label });
    if (item.hint) label.append(h('span', { class: 'info', title: item.hint, text: '?' }));
    return label;
  }

  function toggleInput(key, id, cls) {
    const input = h('input', { type: 'checkbox', id, role: 'switch' });
    input.checked = !!S[key];
    input.addEventListener('change', () => { S[key] = input.checked; commit(); });
    return h('label', { class: 'switch ' + (cls || ''), for: id }, [input, h('span', { class: 'track' })]);
  }

  function colorInput(key, id) {
    const input = h('input', { type: 'color', id });
    input.value = S[key];
    input.addEventListener('input', () => { S[key] = input.value; commit(); });
    return input;
  }

  function buildRoles(item) {
    const row = h('div', { class: 'field roles' });
    if (item.hint) row.append(h('p', { class: 'hint', text: item.hint }));
    ROLE_ROWS.forEach(([cap, name]) => {
      const labelKey = 'label' + cap;
      const text = h('input', { type: 'text', id: 'f-' + labelKey, placeholder: 'без подписи', 'aria-label': name });
      text.value = S[labelKey];
      text.addEventListener('input', () => { S[labelKey] = text.value; commit(); });
      row.append(h('div', { class: 'role-row' }, [
        h('span', { class: 'role-name', text: name }),
        text,
        colorInput('color' + cap, 'f-color' + cap),
        toggleInput('show' + cap, 'f-show' + cap, 'small'),
      ]));
    });
    fields.set('roles', { row, item });
    return row;
  }

  function buildField(item) {
    if (item.type === 'roles') return buildRoles(item);

    const id = 'f-' + item.key;
    const row = h('div', { class: 'field type-' + item.type });
    let input;

    if (item.type === 'toggle') {
      row.append(caption(item, id), toggleInput(item.key, id));
    } else if (item.type === 'range') {
      input = h('input', { type: 'range', id, min: item.min, max: item.max, step: item.step });
      input.value = S[item.key];
      const out = h('output', { for: id, text: formatValue(item, S[item.key]) });
      fillRange(input);
      input.addEventListener('input', () => {
        S[item.key] = Number(input.value);
        out.textContent = formatValue(item, input.value);
        fillRange(input);
        commit();
      });
      row.append(caption(item, id), input, out);
    } else if (item.type === 'select') {
      input = h('select', { id });
      item.options.forEach(([value, label]) => input.append(h('option', { value, text: label })));
      input.value = S[item.key];
      input.addEventListener('change', () => { S[item.key] = input.value; commit(); });
      row.append(caption(item, id), input);
    } else if (item.type === 'seg') {
      input = h('div', { class: 'seg', role: 'group', id });
      item.options.forEach(([value, label]) => {
        const b = h('button', { type: 'button', 'data-value': value, text: label });
        b.classList.toggle('active', S[item.key] === value);
        b.addEventListener('click', () => {
          S[item.key] = value;
          input.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
          commit();
        });
        input.append(b);
      });
      row.append(caption(item), input);
    } else if (item.type === 'color') {
      row.append(caption(item, id), colorInput(item.key, id));
    } else {
      const area = item.type === 'textarea';
      input = area ? h('textarea', { id, rows: 2 }) : h('input', { type: 'text', id });
      if (item.placeholder) input.placeholder = item.placeholder;
      input.value = S[item.key];
      input.spellcheck = false;
      input.addEventListener('input', () => {
        S[item.key] = item.key === 'channel' ? GC.normalizeChannel(input.value) : input.value;
        commit();
      });
      if (item.key === 'channel') input.addEventListener('change', () => { input.value = S.channel; });
      if (area) row.classList.add('stacked');
      row.append(caption(item, id), input);
    }

    fields.set(item.key, { row, item });
    return row;
  }

  function saveOpenState() {
    const state = {};
    controls.querySelectorAll('details[data-id]').forEach((d) => { state[d.dataset.id] = d.open; });
    try { localStorage.setItem(PANEL_KEY, JSON.stringify(state)); } catch (e) { /* noop */ }
  }

  function buildForm() {
    controls.innerHTML = '';
    fields.clear();
    SCHEMA.forEach((group) => {
      const details = h('details', { class: 'panel group', 'data-id': group.id });
      details.open = openGroups && group.id in openGroups ? openGroups[group.id] : !!group.open;
      details.addEventListener('toggle', saveOpenState);
      details.append(h('summary', {}, [h('h2', { text: group.title })]));
      const body = h('div', { class: 'group-body' });
      group.items.forEach((item) => body.append(buildField(item)));
      details.append(body);
      if (group.showIf) fields.set('group:' + group.id, { row: details, item: group });
      controls.append(details);
    });
    updateVisibility();
  }

  function updateVisibility() {
    fields.forEach(({ row, item }) => {
      row.hidden = item.showIf ? !item.showIf(S) : false;
    });
  }

  /* ---------------- Ссылки ---------------- */

  function updateLinks() {
    document.getElementById('liveUrl').value = GC.overlayUrl(S, 'live');
    document.getElementById('fullUrl').value = GC.overlayUrl(S, 'full');
  }

  async function copy(input, button) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(input.value);
      ok = true;
    } catch (e) {
      input.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    }
    const old = button.textContent;
    button.textContent = ok ? 'Скопировано ✓' : 'Выделите и скопируйте';
    button.classList.toggle('ok', ok);
    setTimeout(() => { button.textContent = old; button.classList.remove('ok'); }, 1600);
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copy(document.getElementById(btn.dataset.copy), btn));
  });

  /* ---------------- Кнопки ---------------- */

  document.getElementById('testBtn').addEventListener('click', () => post({ type: 'test' }));
  document.getElementById('clearBtn').addEventListener('click', () => post({ type: 'clear' }));
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (!confirm('Сбросить все настройки к значениям по умолчанию? Канал сохранится.')) return;
    const channel = S.channel;
    S = Object.assign({}, D, { channel });
    buildForm();
    commit();
  });

  // Изменения из другой открытой панели
  window.addEventListener('storage', (e) => {
    if (e.key !== GC.STORAGE_KEY) return;
    S = Object.assign({}, D, GC.readStorage());
    buildForm();
    updateLinks();
  });

  buildForm();
  updateLinks();
})();
