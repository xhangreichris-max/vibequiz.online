// lobby.js: "Do not open until…" screen with countdown and an Add-to-calendar (.ics) file.

import { attachBg } from './layers.js';

const $ = s => document.querySelector(s);

export function needsLobby(card, preview) {
  return !!card.open && !preview && new Date(card.open).getTime() > Date.now();
}

export function openLabel(iso) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.getMonth() === 11 && d.getDate() === 24) return `Christmas Eve, ${time}`;
  if (d.getMonth() === 11 && d.getDate() === 25) return `Christmas morning, ${time}`;
  return d.toLocaleString([], { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

const pad = n => String(n).padStart(2, '0');
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

function makeIcs(card, link) {
  const d = new Date(card.open), end = new Date(d.getTime() + 15 * 60000);
  const local = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//vibequiz.online//Window Card//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}@vibequiz.online`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${local(d)}`, `DTEND:${local(end)}`,
    `SUMMARY:${icsText(`Open your Christmas window from ${card.from}`)}`,
    `DESCRIPTION:${icsText(`${card.from} sent you a Christmas window. Open it here: ${link}`)}`,
    `URL:${link}`,
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${icsText('Your Christmas window is ready to open')}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

/** Show the lobby; resolves when the recipient taps "Open it". */
export function showLobby(card, mod, { show }) {
  return new Promise(resolve => {
    $('#lobbySeal').textContent = card.from.charAt(0).toUpperCase();
    $('#lobbyScene').innerHTML = mod.scene('l', true);
    attachBg($('#lobbyWin'), mod.id, { lit: true, parallax: 0 });
    $('#lobbyWhen').textContent = `Sealed until ${openLabel(card.open)}`;
    show('sLobby');

    const cd = $('#countdown'), openB = $('#lobbyOpen');
    const target = new Date(card.open).getTime();
    const tick = () => {
      const ms = target - Date.now();
      if (ms <= 0) {
        clearInterval(iv);
        cd.innerHTML = ''; $('#lobbyWhen').textContent = 'It is time ✨';
        openB.classList.remove('hidden');
        return;
      }
      const s = Math.floor(ms / 1000);
      const parts = [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']];
      cd.innerHTML = parts.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('');
    };
    const iv = setInterval(tick, 1000); tick();

    openB.addEventListener('click', () => resolve(), { once: true });

    $('#icsB').addEventListener('click', () => {
      const blob = new Blob([makeIcs(card, location.href)], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'christmas-window.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
  });
}
