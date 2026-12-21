/*
 * Glass Chat — панель настроек стримера.
 */
(function () {
  'use strict';

  const GC = window.GlassChat;
  const D = GC.DEFAULTS;

  const FONTS = ['Manrope', 'Inter', 'Montserrat', 'Nunito', 'Rubik', 'Roboto',
    'Golos Text', 'Comfortaa', 'Unbounded', 'Системный'];

  const SCHEMA = [
    {
      title: 'Канал',
      items: [
        { key: 'channel', type: 'text', label: 'Twitch-канал', placeholder: 'ник или ссылка на канал' },
      ],
    },
    {
      title: 'Текст и размер',
      items: [
        { key: 'fontSize', type: 'range', label: 'Размер шрифта', min: 50, max: 250, step: 5, unit: '%' },
        { key: 'fontFamily', type: 'select', label: 'Шрифт', options: FONTS.map((f) => [f, f]) },
        {
          key: 'scaleMode', type: 'select', label: 'Подстройка под источник',
          options: [['width', 'По ширине источника'], ['height', 'По высоте источника'], ['fixed', 'Не масштабировать']],
          hint: 'Чем больше источник, тем крупнее текст, окошки и аватарки. Количество сообщений зависит от высоты.',
        },
        {
          key: 'baseWidth', type: 'range', label: 'Базовая ширина', min: 200, max: 1200, step: 10, unit: 'px',
          hint: 'При такой ширине источника размер шрифта = 100%.', showIf: (s) => s.scaleMode === 'width',
        },
        { key: 'textShadow', type: 'toggle', label: 'Тень под текстом' },
      ],
    },
    {
      title: 'Сообщения',
      items: [
        {
          key: 'lifetime', type: 'range', label: 'Длительность показа', min: 0, max: 300, step: 5, unit: ' с',
          zero: 'не исчезают',
        },
        {
          key: 'maxMessages', type: 'range', label: 'Максимум сообщений', min: 0, max: 50, step: 1,
          zero: 'авто', hint: '«Авто» — сколько помещается по высоте источника.',
        },
        {
          key: 'direction', type: 'select', label: 'Направление',
          options: [['up', 'Новые снизу, старые уходят вверх'], ['down', 'Новые сверху, старые уходят вниз']],
        },
        { key: 'align', type: 'seg', label: 'Сторона', options: [['left', 'Слева'], ['right', 'Справа']] },
        { key: 'gap', type: 'range', label: 'Расстояние между сообщениями', min: 0, max: 30, step: 1, unit: ' px' },
        { key: 'showTime', type: 'toggle', label: 'Показывать время' },
        { key: 'fadeEdge', type: 'toggle', label: 'Мягкое затухание у края' },
      ],
    },
    {
      title: 'Анимации',
      items: [
        { key: 'animations', type: 'toggle', label: 'Включить анимации' },
        {
          key: 'animStyle', type: 'select', label: 'Стиль появления',
          options: [['slide', 'Выезд сбоку'], ['rise', 'Всплытие'], ['pop', 'Пружинка'], ['blur', 'Из размытия'], ['fade', 'Растворение']],
          showIf: (s) => s.animations,
        },
        {
          key: 'animSpeed', type: 'range', label: 'Скорость анимаций', min: 25, max: 300, step: 5, unit: '%',
          showIf: (s) => s.animations,
        },
      ],
    },
    {
      title: 'Зритель',
      items: [
        { key: 'showAvatars', type: 'toggle', label: 'Аватарки' },
        { key: 'showRole', type: 'toggle', label: 'Роль зрителя' },
        { key: 'showViewerRole', type: 'toggle', label: 'Показывать роль у обычных зрителей', showIf: (s) => s.showRole },
        { key: 'useNameColor', type: 'toggle', label: 'Цвет ника из Twitch' },
        { key: 'roleGlow', type: 'toggle', label: 'Подсветка цветом роли' },
      ],
    },
    {
      title: 'Стекло',
      items: [
        { key: 'glassOpacity', type: 'range', label: 'Яркость стекла', min: 0, max: 60, step: 1, unit: '%' },
        {
          key: 'glassDarken', type: 'range', label: 'Затемнение', min: 0, max: 85, step: 1, unit: '%',
          hint: 'Повышает читаемость на светлых сценах.',
        },
        { key: 'glassTint', type: 'color', label: 'Оттенок стекла' },
        { key: 'glassShine', type: 'toggle', label: 'Глянцевый блик' },
        { key: 'borderRadius', type: 'range', label: 'Скругление', min: 0, max: 40, step: 1, unit: ' px' },
      ],
    },
    {
      title: 'Эмоуты и фильтры',
      items: [
        { key: 'showEmotes', type: 'toggle', label: 'Показывать эмоуты' },
        { key: 'thirdPartyEmotes', type: 'toggle', label: 'Эмоуты 7TV, BTTV, FFZ', showIf: (s) => s.showEmotes },
        { key: 'hideCommands', type: 'toggle', label: 'Скрывать команды (!команда)' },
        { key: 'hideLinks', type: 'toggle', label: 'Скрывать ссылки' },
        {
          key: 'ignoredUsers', type: 'textarea', label: 'Скрытые пользователи',
          hint: 'Ники через запятую — например, боты.',
        },
      ],
    },
    {
      title: 'Подписи ролей',
      collapsed: true,
      items: [
        { key: 'labelBroadcaster', type: 'text', label: 'Стример' },
        { key: 'labelModerator', type: 'text', label: 'Модератор' },
        { key: 'labelVip', type: 'text', label: 'VIP' },
        { key: 'labelSubscriber', type: 'text', label: 'Подписчик' },
        { key: 'labelViewer', type: 'text', label: 'Зритель' },
      ],
    },
  ];

  let S = Object.assign({}, D, GC.readStorage());
  const bus = GC.createBus();
  const controls = document.getElementById('controls');
  const preview = document.getElementById('preview');
  const fields = new Map(); // key → { row, input, out, item }

  /* ---------------- Отправка настроек ---------------- */

  function post(message) {
    message.source = 'glass-chat';
    if (bus) bus.postMessage(message);
    // превью получает и через BroadcastChannel; postMessage — запасной путь
    if (!bus && preview.contentWindow) preview.contentWindow.postMessage(message, '*');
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

  function buildField(item) {
    const id = 'f-' + item.key;
    const row = h('div', { class: 'field type-' + item.type });
    let input;
    let out = null;

    if (item.type === 'toggle') {
      input = h('input', { type: 'checkbox', id, role: 'switch' });
      input.checked = !!S[item.key];
      input.addEventListener('change', () => { S[item.key] = input.checked; commit(); });
      row.append(h('label', { class: 'switch', for: id }, [
        h('span', { class: 'switch-label', text: item.label }), input, h('span', { class: 'track' }),
      ]));
    } else if (item.type === 'range') {
      input = h('input', { type: 'range', id, min: item.min, max: item.max, step: item.step });
      input.value = S[item.key];
      out = h('output', { for: id, text: formatValue(item, S[item.key]) });
      fillRange(input);
      input.addEventListener('input', () => {
        S[item.key] = Number(input.value);
        out.textContent = formatValue(item, input.value);
        fillRange(input);
        commit();
      });
      row.append(h('div', { class: 'field-head' }, [h('label', { for: id, text: item.label }), out]), input);
    } else if (item.type === 'select') {
      input = h('select', { id });
      item.options.forEach(([value, label]) => input.append(h('option', { value, text: label })));
      input.value = S[item.key];
      input.addEventListener('change', () => { S[item.key] = input.value; commit(); });
      row.append(h('label', { for: id, text: item.label }), input);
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
      row.append(h('label', { text: item.label }), input);
    } else if (item.type === 'color') {
      input = h('input', { type: 'color', id });
      input.value = S[item.key];
      input.addEventListener('input', () => { S[item.key] = input.value; commit(); });
      row.append(h('label', { class: 'color-row', for: id }, [h('span', { text: item.label }), input]));
    } else {
      input = item.type === 'textarea' ? h('textarea', { id, rows: 2 }) : h('input', { type: 'text', id });
      if (item.placeholder) input.placeholder = item.placeholder;
      input.value = S[item.key];
      input.spellcheck = false;
      input.addEventListener('input', () => {
        S[item.key] = item.key === 'channel' ? GC.normalizeChannel(input.value) : input.value;
        commit();
      });
      if (item.key === 'channel') {
        input.addEventListener('change', () => { input.value = S.channel; });
      }
      row.append(h('label', { for: id, text: item.label }), input);
    }

    if (item.hint) row.append(h('p', { class: 'hint', text: item.hint }));
    fields.set(item.key, { row, input, out, item });
    return row;
  }

  function buildForm() {
    controls.innerHTML = '';
    SCHEMA.forEach((group) => {
      const details = h('details', { class: 'panel group' });
      details.open = !group.collapsed;
      details.append(h('summary', {}, [h('h2', { text: group.title })]));
      const body = h('div', { class: 'group-body' });
      group.items.forEach((item) => body.append(buildField(item)));
      details.append(body);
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

  /* ---------------- Превью ---------------- */

  document.querySelectorAll('#previewBg button').forEach((b) => {
    b.addEventListener('click', () => {
      document.getElementById('stage').dataset.bg = b.dataset.bg;
      document.querySelectorAll('#previewBg button').forEach((x) => x.classList.toggle('active', x === b));
    });
  });

  preview.addEventListener('load', () => {
    preview.contentWindow.postMessage({ source: 'glass-chat', type: 'settings', settings: S }, '*');
  });

  const frame = document.getElementById('previewFrame');
  const sizeBadge = document.getElementById('sizeBadge');
  let badgeTimer = null;
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      sizeBadge.textContent = Math.round(frame.clientWidth) + ' × ' + Math.round(frame.clientHeight);
      sizeBadge.classList.add('visible');
      clearTimeout(badgeTimer);
      badgeTimer = setTimeout(() => sizeBadge.classList.remove('visible'), 1200);
    }).observe(frame);
  }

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
