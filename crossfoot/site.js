/* ---------- Settings Tony can change ---------- */
const SETTINGS = {
  email: 'arperrotto3@gmail.com',
  // Paste your Google Calendar appointment page link between the quotes.
  // The page then shows that calendar instead of the one below.
  BOOKING_URL: '',
  firstDay: '2027-01-05',           // no calls before this date
  weeksAhead: 8,                    // how far out people can book
  hoursNotice: 24,                  // shortest notice
  minutes: 20,
  zone: 'America/New_York',
  // 0 = Sunday, 6 = Saturday. Times are Eastern, 24-hour clock.
  times: { 1: ['17:30','18:00','18:30'], 2: ['17:30','18:00','18:30'], 3: ['17:30','18:00','18:30'], 4: ['17:30','18:00','18:30'], 6: ['09:00','09:30','10:00','10:30'] },
  daysOff: []                       // for example ['2027-01-18', '2027-02-13']
};

/* ---------- Sample sheet ---------- */
(function () {
  const COLS = ['Email', 'Files', 'Customers', 'Payments', 'Logins'];
  // 1 = on the company's list, 2 = found in the systems only
  const AGENTS = [
    ['Invoice agent',      [1, 1, 0, 2, 0], true],
    ['Order agent',        [1, 0, 1, 0, 0], true],
    ['HR question bot',    [2, 1, 0, 0, 0], true],
    ['Meeting notes',      [0, 1, 0, 0, 0], true],
    ['Password helper',    [0, 0, 0, 0, 1], true],
    ['Sales follow-up bot',[2, 2, 2, 0, 0], false],
    ['Test copy 2',        [0, 2, 2, 0, 0], false],
    ['Old project bot',    [0, 2, 0, 0, 0], false]
  ];
  const sheet = document.getElementById('sheet');
  const count = (cells, view) => cells.filter(v => view === 'list' ? v === 1 : v > 0).length;
  sheet.querySelectorAll('thead th:not(:first-child)').forEach(th => { th.innerHTML = '<span>' + th.textContent + '</span>'; });
  function draw(view) {
    sheet.dataset.view = view;
    document.getElementById('rows').innerHTML = AGENTS.map(([name, cells, listed]) => {
      const hidden = view === 'list' && !listed;
      const n = count(cells, view), up = n > count(cells, 'list');
      return `<tr class="${listed ? '' : 'unlisted'}"${hidden ? ' aria-hidden="true"' : ''}><th scope="row">${name}</th>` +
        cells.map(v => '<td>' + (v ? `<span class="dot${v === 2 ? ' new' : ''}"></span><span class="vh">${v === 1 ? 'Yes' : view === 'list' ? '' : 'Yes, not on the list'}</span>` : '') + '</td>').join('') +
        `<td class="${up ? 'up' : ''}">${n}</td></tr>`;
    }).join('');
    const cols = COLS.map((_, i) => count(AGENTS.map(a => a[1][i]), view));
    const listCols = COLS.map((_, i) => count(AGENTS.map(a => a[1][i]), 'list'));
    const across = AGENTS.reduce((s, a) => s + count(a[1], view), 0);
    document.getElementById('totals').innerHTML = '<th scope="row">Total</th>' + cols.map((n, i) => `<td class="${n > listCols[i] ? 'up' : ''}">${n}</td>`).join('') + `<td>${across}</td>`;
    const agents = AGENTS.filter(a => view !== 'list' || a[2]).length;
    const listTotal = AGENTS.reduce((s, a) => s + count(a[1], 'list'), 0);
    document.getElementById('verdict').innerHTML = view === 'list'
      ? `The company lists <b>${agents} agents</b> with ${across} kinds of access. It looks tidy.`
      : `The systems show <b>${agents} agents</b> with ${across} kinds of access. The list had ${AGENTS.filter(a => a[2]).length} and ${listTotal}. Red marks what the list missed.`;
    sheet.querySelectorAll('.switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  }
  sheet.querySelectorAll('.switch button').forEach(b => b.addEventListener('click', () => draw(b.dataset.view)));
  draw('systems');
})();

/* ---------- Booking calendar ---------- */
(function () {
  const S = SETTINGS, root = document.getElementById('booking');
  if (S.BOOKING_URL) {
    root.innerHTML = `<iframe src="${S.BOOKING_URL}" title="Pick a time for a call" style="border:0;width:100%;height:640px"></iframe><p><a href="${S.BOOKING_URL}">Open the calendar in a new page</a></p>`;
    return;
  }
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || S.zone;
  // Turn an Eastern wall-clock time into the exact moment, daylight saving included.
  function moment(day, time) {
    const guess = new Date(`${day}T${time}:00Z`);
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: S.zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(guess).map(x => [x.type, x.value]));
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    return new Date(guess.getTime() + (guess.getTime() - shown));
  }
  const fmt = (d, zone, o) => new Intl.DateTimeFormat('en-US', { timeZone: zone, ...o }).format(d);
  const clock = (d, zone) => fmt(d, zone, { hour: 'numeric', minute: '2-digit' });
  const longDay = day => fmt(new Date(day + 'T12:00:00Z'), 'UTC', { weekday: 'long', month: 'long', day: 'numeric' });
  const soonest = Date.now() + S.hoursNotice * 36e5;
  const start = new Date(Math.max(new Date(S.firstDay + 'T00:00:00Z'), Date.now()));
  const last = new Date(start.getTime() + S.weeksAhead * 7 * 864e5).toISOString().slice(0, 10);
  const slots = day => {
    if (day < S.firstDay || day > last || S.daysOff.includes(day)) return [];
    return (S.times[new Date(day + 'T12:00:00Z').getUTCDay()] || []).map(t => moment(day, t)).filter(d => d.getTime() >= soonest);
  };
  let y = start.getUTCFullYear(), m = start.getUTCMonth(), pickedDay = null, pickedTime = null;
  const firstMonth = y * 12 + m, lastMonth = +last.slice(0, 4) * 12 + (+last.slice(5, 7) - 1);
  const chevron = d => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="${d}"/></svg>`;

  root.innerHTML = `<div class="cal-head"><button type="button" id="prev" aria-label="Earlier month">${chevron('M11.5 3.5 6 9l5.5 5.5')}</button><h3 id="month" aria-live="polite"></h3><button type="button" id="next" aria-label="Later month">${chevron('M6.5 3.5 12 9l-5.5 5.5')}</button></div>
  <table class="cal" aria-labelledby="month"><thead><tr>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody id="days"></tbody></table>
  <p class="zone">Calls are Monday to Thursday evenings and Saturday mornings, Eastern time.</p>
  <div id="times"></div><div id="details"></div>`;
  const $ = id => document.getElementById(id);

  function month() {
    $('month').textContent = fmt(new Date(Date.UTC(y, m, 15)), 'UTC', { month: 'long', year: 'numeric' });
    $('prev').disabled = y * 12 + m <= firstMonth; $('next').disabled = y * 12 + m >= lastMonth;
    const lead = new Date(Date.UTC(y, m, 1)).getUTCDay(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    let html = '', cell = 0;
    for (let i = 0; i < lead; i++, cell++) html += '<td></td>';
    for (let d = 1; d <= n; d++, cell++) {
      if (cell % 7 === 0) html += '</tr><tr>';
      const day = iso(y, m, d);
      html += slots(day).length ? `<td><button type="button" data-day="${day}" aria-pressed="${day === pickedDay}" aria-label="${longDay(day)}">${d}</button></td>` : `<td>${d}</td>`;
    }
    $('days').innerHTML = '<tr>' + html + '</tr>';
  }
  const step = n => { m += n; if (m > 11) { m = 0; y++; } if (m < 0) { m = 11; y--; } month(); };
  $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);

  $('days').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    pickedDay = b.dataset.day; pickedTime = null; month(); $('details').innerHTML = '';
    document.querySelector(`[data-day="${pickedDay}"]`).focus({ preventScroll: true });
    const away = slots(pickedDay).some(d => clock(d, here) !== clock(d, S.zone));
    $('times').innerHTML = `<div class="step"><h3>${longDay(pickedDay)}</h3><div class="times">` +
      slots(pickedDay).map(d => `<button type="button" data-time="${d.toISOString()}" aria-pressed="false">${clock(d, S.zone)} ET${away ? `<span>${clock(d, here)} your time</span>` : ''}</button>`).join('') + '</div></div>';
  });

  $('times').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const keep = readForm();
    pickedTime = new Date(b.dataset.time);
    $('times').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('details').innerHTML = `<form class="step" id="form" novalidate><h3>Your details</h3><div class="fields">
      <label>Name<input name="name" autocomplete="name" required></label>
      <label>Work email<input name="email" type="email" autocomplete="email" required></label>
      <label class="wide">Company<input name="company" autocomplete="organization" required></label>
      <label class="wide">What should we cover? <em>Optional</em><textarea name="note" rows="3"></textarea></label></div>
      <p class="err" id="err" role="alert" hidden></p>
      <div class="send"><button class="btn" type="submit" data-how="mail">Email this request</button>
      <button class="plain" type="submit" data-how="google">Invite with Google Calendar</button>
      <button class="plain" type="submit" data-how="outlook">Invite with Outlook</button></div>
      <div id="done" role="status"></div></form>`;
    Object.entries(keep).forEach(([k, v]) => { $('form').elements[k].value = v; });
    $('form').addEventListener('submit', send);
  });
  function readForm() { const f = $('form'); return f ? Object.fromEntries(new FormData(f)) : {}; }

  function send(e) {
    e.preventDefault();
    const v = readForm(), how = (e.submitter && e.submitter.dataset.how) || 'mail', f = $('form'), err = $('err');
    const bad = !v.name.trim() ? ['name', 'Enter your name.'] : !/^\S+@\S+\.\S+$/.test(v.email.trim()) ? ['email', 'Enter an email address Tony can reply to.'] : !v.company.trim() ? ['company', 'Enter your company’s name.'] : null;
    f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    err.hidden = !bad;
    if (bad) { err.textContent = bad[1]; f.elements[bad[0]].setAttribute('aria-invalid', 'true'); f.elements[bad[0]].focus(); return; }
    const end = new Date(pickedTime.getTime() + S.minutes * 6e4);
    const when = `${longDay(pickedDay)}, ${clock(pickedTime, S.zone)} Eastern`;
    const title = `Crossfoot Advisory call with ${v.name.trim()}, ${v.company.trim()}`;
    const body = `Requested time: ${when} (${S.minutes} minutes)\nName: ${v.name.trim()}\nEmail: ${v.email.trim()}\nCompany: ${v.company.trim()}` + (v.note.trim() ? `\n\n${v.note.trim()}` : '');
    const q = o => Object.entries(o).map(([k, x]) => k + '=' + encodeURIComponent(x)).join('&');
    const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    let msg;
    if (how === 'mail') {
      location.href = `mailto:${S.email}?` + q({ subject: `Call request: ${when}`, body: body.replace(/\n/g, '\r\n') });
      msg = `Your email app should open with the request filled in. Press send there to finish.`;
    } else if (how === 'google') {
      window.open('https://calendar.google.com/calendar/render?' + q({ action: 'TEMPLATE', text: title, dates: stamp(pickedTime) + '/' + stamp(end), details: body, add: S.email }), '_blank', 'noopener');
      msg = 'Google Calendar should open with the invite filled in. Save it and choose Send to finish.';
    } else {
      window.open('https://outlook.office.com/calendar/0/deeplink/compose?' + q({ path: '/calendar/action/compose', rru: 'addevent', subject: title, startdt: pickedTime.toISOString(), enddt: end.toISOString(), body, to: S.email }), '_blank', 'noopener');
      msg = 'Outlook should open with the invite filled in. Press send there to finish.';
    }
    $('done').innerHTML = `<div class="done"><p>${msg}</p><p>Nothing opened? <button type="button" class="plain" id="copy">Copy the request</button> and email it to ${S.email}.</p></div>`;
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(body); $('copy').textContent = 'Request copied'; } catch (x) { $('copy').outerHTML = `<textarea rows="6" readonly>${body.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea>`; } };
  }
  month();
})();
