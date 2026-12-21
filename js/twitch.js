/*
 * Анонимное подключение к чату Twitch по IRC через WebSocket.
 * Токены не нужны: Twitch разрешает читать чат под ником justinfanXXXXX.
 */
(function (global) {
  'use strict';

  const TAG_ESCAPES = { ':': ';', s: ' ', '\\': '\\', r: '\r', n: '\n' };

  function unescapeTag(value) {
    return value.replace(/\\([:s\\rn])/g, (_, c) => TAG_ESCAPES[c]);
  }

  function parseLine(line) {
    let rest = line;
    const tags = {};
    let prefix = '';

    if (rest[0] === '@') {
      const i = rest.indexOf(' ');
      rest.slice(1, i).split(';').forEach((pair) => {
        const j = pair.indexOf('=');
        if (j === -1) tags[pair] = '';
        else tags[pair.slice(0, j)] = unescapeTag(pair.slice(j + 1));
      });
      rest = rest.slice(i + 1);
    }
    if (rest[0] === ':') {
      const i = rest.indexOf(' ');
      prefix = rest.slice(1, i);
      rest = rest.slice(i + 1);
    }
    let trailing = null;
    const t = rest.indexOf(' :');
    if (t !== -1) {
      trailing = rest.slice(t + 2);
      rest = rest.slice(0, t);
    }
    const params = rest.split(' ').filter(Boolean);
    const command = params.shift();
    return { tags, prefix, command, params, trailing };
  }

  function parseBadges(value) {
    const out = {};
    if (!value) return out;
    value.split(',').forEach((b) => {
      const [name, version] = b.split('/');
      if (name) out[name] = version || '1';
    });
    return out;
  }

  /** "25:0-4,12-16/1902:6-10" → [{id, start, end}] (индексы в кодовых точках) */
  function parseEmotes(value) {
    const list = [];
    if (!value) return list;
    value.split('/').forEach((group) => {
      const [id, ranges] = group.split(':');
      if (!ranges) return;
      ranges.split(',').forEach((r) => {
        const [start, end] = r.split('-').map(Number);
        if (Number.isFinite(start) && Number.isFinite(end)) list.push({ id, start, end });
      });
    });
    return list.sort((a, b) => a.start - b.start);
  }

  function toMessage(m) {
    let text = m.trailing || '';
    let action = false;
    const act = /^\u0001ACTION (.*)\u0001$/.exec(text);
    if (act) {
      text = act[1];
      action = true;
    }
    const login = (m.prefix.split('!')[0] || '').toLowerCase();
    return {
      platform: 'twitch',
      id: m.tags.id || String(Date.now() + Math.random()),
      userId: m.tags['user-id'] || login,
      login,
      name: m.tags['display-name'] || login,
      color: m.tags.color || '',
      badges: parseBadges(m.tags.badges),
      emotes: parseEmotes(m.tags.emotes),
      firstMessage: m.tags['first-msg'] === '1',
      // Общий чат (Shared Chat): source-room-id — канал, где сообщение реально написано
      roomId: m.tags['room-id'] || '',
      sourceRoomId: m.tags['source-room-id'] || '',
      action,
      text,
      time: Number(m.tags['tmi-sent-ts']) || Date.now(),
    };
  }

  class TwitchChat {
    /**
     * handlers: { message, deleteMessage, clearUser, clearAll, room, status }
     */
    constructor(handlers) {
      this.h = handlers || {};
      this.ws = null;
      this.channel = '';
      this.retry = 0;
      this.timer = null;
    }

    join(channel) {
      channel = global.GlassChat ? global.GlassChat.normalizeChannel(channel) : channel;
      if (channel === this.channel && (this.ws || this.timer)) return;
      this.channel = channel;
      this.close();
      if (channel) this.open();
      else this.emitStatus('idle');
    }

    close() {
      clearTimeout(this.timer);
      this.timer = null;
      if (this.ws) {
        this.ws.onclose = null;
        this.ws.onmessage = null;
        try { this.ws.close(); } catch (e) { /* noop */ }
        this.ws = null;
      }
    }

    emitStatus(state) {
      if (this.h.status) this.h.status(state, this.channel);
    }

    open() {
      this.emitStatus('connecting');
      let ws;
      try {
        ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
      } catch (e) {
        this.scheduleReconnect();
        return;
      }
      this.ws = ws;

      ws.onopen = () => {
        ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
        ws.send('PASS SCHMOOPIIE');
        ws.send('NICK justinfan' + (10000 + Math.floor(Math.random() * 80000)));
        ws.send('JOIN #' + this.channel);
      };
      ws.onmessage = (e) => {
        String(e.data).split('\r\n').forEach((line) => {
          if (line) this.handle(parseLine(line));
        });
      };
      ws.onerror = () => { /* обработаем в onclose */ };
      ws.onclose = () => {
        this.ws = null;
        this.emitStatus('disconnected');
        this.scheduleReconnect();
      };
    }

    scheduleReconnect() {
      clearTimeout(this.timer);
      const delay = Math.min(30000, 1000 * Math.pow(2, this.retry++));
      this.timer = setTimeout(() => {
        this.timer = null;
        if (this.channel) this.open();
      }, delay);
    }

    handle(m) {
      const h = this.h;
      switch (m.command) {
        case 'PING':
          if (this.ws) this.ws.send('PONG :' + (m.trailing || 'tmi.twitch.tv'));
          break;
        case 'RECONNECT':
          if (this.ws) this.ws.close();
          break;
        case 'ROOMSTATE':
          this.retry = 0;
          this.emitStatus('connected');
          if (h.room && m.tags['room-id']) h.room(m.tags['room-id'], this.channel);
          break;
        case 'NOTICE':
          if (/msg_channel_suspended|msg_banned|invalid/i.test(m.tags['msg-id'] || '')) {
            this.emitStatus('error');
          }
          break;
        case 'PRIVMSG':
          if (h.message) h.message(toMessage(m));
          break;
        case 'CLEARMSG':
          if (h.deleteMessage) h.deleteMessage(m.tags['target-msg-id']);
          break;
        case 'CLEARCHAT':
          if (m.trailing) {
            if (h.clearUser) h.clearUser(m.tags['target-user-id'], m.trailing.toLowerCase());
          } else if (h.clearAll) {
            h.clearAll();
          }
          break;
        default:
          break;
      }
    }
  }

  /* ---------- Сторонние эмоуты: 7TV, BTTV, FFZ ---------- */

  async function getJson(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  function add7tv(map, emotes) {
    (emotes || []).forEach((e) => {
      const host = e && e.data && e.data.host;
      if (host && host.url) map.set(e.name, 'https:' + host.url + '/2x.webp');
    });
  }

  function addBttv(map, emotes) {
    (emotes || []).forEach((e) => {
      if (e && e.id && e.code) map.set(e.code, 'https://cdn.betterttv.net/emote/' + e.id + '/2x');
    });
  }

  function addFfz(map, emotes) {
    (emotes || []).forEach((e) => {
      const img = e && e.images && (e.images['2x'] || e.images['1x']);
      if (img && e.code) map.set(e.code, img);
    });
  }

  /** Загружает глобальные и канальные эмоуты. Ошибки отдельных сервисов игнорируются. */
  async function loadThirdPartyEmotes(roomId) {
    const map = new Map();
    const jobs = [
      getJson('https://api.betterttv.net/3/cached/emotes/global').then((d) => addBttv(map, d)),
      getJson('https://7tv.io/v3/emote-sets/global').then((d) => add7tv(map, d.emotes)),
    ];
    if (roomId) {
      jobs.push(
        getJson('https://api.betterttv.net/3/cached/users/twitch/' + roomId)
          .then((d) => { addBttv(map, d.channelEmotes); addBttv(map, d.sharedEmotes); }),
        getJson('https://api.betterttv.net/3/cached/frankerfacez/users/twitch/' + roomId)
          .then((d) => addFfz(map, d)),
        getJson('https://7tv.io/v3/users/twitch/' + roomId)
          .then((d) => add7tv(map, d.emote_set && d.emote_set.emotes)),
      );
    }
    await Promise.all(jobs.map((p) => p.catch(() => null)));
    return map;
  }

  global.TwitchChat = TwitchChat;
  global.TwitchUtils = { parseLine, parseBadges, parseEmotes, loadThirdPartyEmotes };
})(window);
