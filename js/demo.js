/*
 * Демо-сообщения: для превью в панели, кнопки «Тестовое сообщение» и режима ?demo=1.
 */
(function (global) {
  'use strict';

  const EMOTES = {
    Kappa: '25',
    LUL: '425618',
    PogChamp: '305954156',
    HeyGuys: '30259',
    SeemsGood: '64138',
    '<3': '9',
  };

  const USERS = [
    { name: 'StreamerSan', color: '#FF4D6D', badges: { broadcaster: '1' } },
    { name: 'ModeratorKa', color: '#2EE59D', badges: { moderator: '1', subscriber: '24' } },
    { name: 'VipLisa', color: '#E05DFF', badges: { vip: '1' } },
    { name: 'НочнойГеймер', color: '#8C7BFF', badges: { subscriber: '6' } },
    { name: 'pixel_fox', color: '#FF9F43', badges: { subscriber: '1' } },
    { name: 'Andrey_Z', color: '', badges: {} },
    { name: 'kotik228', color: '#1E90FF', badges: {} },
    { name: 'LunaWave', color: '#00C2CB', badges: { founder: '0' } },
    { name: 'dark_knight', color: '#3B3B98', badges: {} },
    { name: 'Мармеладка', color: '#FF6FB5', badges: { subscriber: '3' } },
  ];

  const TEXTS = [
    'Всем привет! HeyGuys',
    'Какой красивый чат, это стекло? 😍',
    'LUL LUL LUL',
    'Стример, а во сколько завтра стрим?',
    'Это было мощно PogChamp',
    'Kappa',
    'Только зашёл, что я пропустил?',
    'Лучший стрим недели SeemsGood',
    'Сделай громче музыку пожалуйста',
    'Ахаха, вот это поворот',
    'GG WP <3',
    'Подписался, жду новых видео!',
    'А какие у тебя настройки графики?',
    'Этот босс явно читерит LUL',
    'Можно длинное сообщение? Хочу проверить, как оверлей переносит строки, когда текста становится действительно много и он не помещается в одну строку.',
  ];

  let counter = 0;

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function emotesFor(text) {
    const chars = Array.from(text);
    const list = [];
    let pos = 0;
    text.split(/(\s+)/).forEach((word) => {
      const len = Array.from(word).length;
      if (EMOTES[word]) list.push({ id: EMOTES[word], start: pos, end: pos + len - 1 });
      pos += len;
    });
    return chars.length ? list : [];
  }

  function make(overrides) {
    const user = pick(USERS);
    const text = (overrides && overrides.text) || pick(TEXTS);
    counter += 1;
    return Object.assign({
      platform: 'demo',
      demo: true,
      id: 'demo-' + Date.now() + '-' + counter,
      userId: 'demo-' + user.name,
      login: user.name.toLowerCase(),
      name: user.name,
      color: user.color,
      badges: user.badges,
      emotes: emotesFor(text),
      action: false,
      text,
      time: Date.now(),
    }, overrides || {});
  }

  global.GlassDemo = { make };
})(window);
