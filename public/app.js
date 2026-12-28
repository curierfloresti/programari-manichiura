(function () {
  'use strict';

  var STORAGE_KEY = 'manichiura-appointments-v1';
  var REMIND_BEFORE_MIN = 30;
  var SLOTS = [];
  for (var h = 8; h <= 20; h++) {
    SLOTS.push(pad(h) + ':00');
    if (h < 20) SLOTS.push(pad(h) + ':30');
  }

  var MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie',
    'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

  // ---------- helpers ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function keyOf(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
  function dateFromKey(k) {
    var p = k.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function todayKey() {
    var t = new Date();
    return keyOf(t.getFullYear(), t.getMonth(), t.getDate());
  }
  function longDate(d) {
    try {
      return d.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    }
  }
  function whenOf(key, time) {
    var d = dateFromKey(key);
    var p = time.split(':').map(Number);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), p[0], p[1], 0, 0);
  }
  function uid() {
    return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ---------- data ----------
  var appts = load();

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : {};
      return data && typeof data === 'object' ? data : {};
    } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appts)); } catch (e) {}
    syncNative();
  }

  // In the Android app the reminders are alarms set by the phone, so they ring
  // also when the app is closed.
  function hasNative() {
    return !!(window.AndroidBridge && typeof window.AndroidBridge.sync === 'function');
  }
  function syncNative() {
    if (!hasNative()) return;
    var list = [];
    allAppointments().forEach(function (item) {
      list.push({
        id: item.appt.id,
        when: whenOf(item.key, item.appt.time).getTime(),
        name: item.appt.name,
        time: item.appt.time
      });
    });
    try { window.AndroidBridge.sync(JSON.stringify(list)); } catch (e) {}
  }
  function listFor(key) {
    var arr = appts[key] ? appts[key].slice() : [];
    arr.sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
    return arr;
  }
  function allAppointments() {
    var out = [];
    Object.keys(appts).forEach(function (key) {
      listFor(key).forEach(function (a) { out.push({ key: key, appt: a }); });
    });
    return out;
  }

  // ---------- state ----------
  var now0 = new Date();
  var viewYear = now0.getFullYear();
  var viewMonth = now0.getMonth();
  var followToday = true;
  var selectedKey = null;
  var lastTodayKey = todayKey();

  // ---------- elements ----------
  var $ = function (id) { return document.getElementById(id); };
  var elToday = $('todayLabel');
  var elMonth = $('monthLabel');
  var elGrid = $('grid');
  var elBell = $('bellBtn');
  var elBellHint = $('bellHint');
  var elOverlay = $('overlay');
  var elSheetTitle = $('sheetTitle');
  var elSheetDay = $('sheetDayName');
  var elDayList = $('dayList');
  var elEmptyDay = $('emptyDay');
  var elForm = $('form');
  var elTime = $('timeSelect');
  var elName = $('nameInput');
  var elErr = $('formError');
  var elAddBtn = $('addBtn');
  var elToast = $('toast');

  // fill time options
  SLOTS.forEach(function (t) {
    var o = document.createElement('option');
    o.value = t;
    o.textContent = t;
    elTime.appendChild(o);
  });

  // ---------- render calendar ----------
  function renderHeader() {
    elToday.textContent = longDate(new Date());
    elMonth.textContent = MONTHS[viewMonth] + ' ' + viewYear;
  }

  function renderCalendar() {
    var tKey = todayKey();
    var first = new Date(viewYear, viewMonth, 1);
    var offset = (first.getDay() + 6) % 7; // Monday first
    var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    var start = new Date(viewYear, viewMonth, 1 - offset);

    var html = '';
    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
      var k = keyOf(y, m, day);
      var cls = 'cell';
      if (m !== viewMonth || y !== viewYear) cls += ' other';
      if (k === tKey) cls += ' today';
      if (k === selectedKey) cls += ' selected';
      var items = listFor(k);
      var chips = '';
      var max = 2;
      for (var j = 0; j < Math.min(items.length, max); j++) {
        chips += '<span class="chip"><b>' + items[j].time + '</b><i>' + escapeHtml(items[j].name) + '</i></span>';
      }
      if (items.length > max) chips += '<span class="more">+' + (items.length - max) + '</span>';
      html += '<button type="button" class="' + cls + '" data-key="' + k + '" data-y="' + y + '" data-m="' + m + '">' +
        '<span class="daynum">' + day + '</span>' +
        (chips ? '<span class="chips">' + chips + '</span>' : '') +
        '</button>';
    }
    elGrid.innerHTML = html;
    fitChipNames();
  }

  // shrink a long name a little so the whole name stays on one line
  function fitChipNames() {
    var names = elGrid.querySelectorAll('.chip i');
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      var size = 8;
      while (n.scrollWidth > n.clientWidth && size > 6) {
        size -= 0.25;
        n.style.fontSize = size + 'px';
      }
    }
  }

  function centerDay(key) {
    var c = elGrid.querySelector('.cell[data-key="' + key + '"]');
    var sc = elGrid.closest('.cal-scroll');
    if (!c || !sc) return;
    var cr = c.getBoundingClientRect();
    var sr = sc.getBoundingClientRect();
    var left = sc.scrollLeft + (cr.left - sr.left) - (sc.clientWidth - cr.width) / 2;
    sc.scrollLeft = Math.max(0, left);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render() {
    renderHeader();
    renderCalendar();
  }

  // ---------- month navigation ----------
  function setView(y, m, follow) {
    var dt = new Date(y, m, 1);
    viewYear = dt.getFullYear();
    viewMonth = dt.getMonth();
    if (typeof follow === 'boolean') followToday = follow;
    render();
  }
  function goToday() {
    var t = new Date();
    setView(t.getFullYear(), t.getMonth(), true);
    centerDay(todayKey());
  }
  function shiftMonth(delta) {
    setView(viewYear, viewMonth + delta, false);
  }

  $('prevBtn').addEventListener('click', function () { shiftMonth(-1); });
  $('nextBtn').addEventListener('click', function () { shiftMonth(1); });
  $('todayBtn').addEventListener('click', goToday);

  elGrid.addEventListener('click', function (ev) {
    var cell = ev.target.closest('.cell');
    if (!cell) return;
    var key = cell.getAttribute('data-key');
    var y = Number(cell.getAttribute('data-y'));
    var m = Number(cell.getAttribute('data-m'));
    if (y !== viewYear || m !== viewMonth) {
      var t = new Date();
      setView(y, m, y === t.getFullYear() && m === t.getMonth());
    }
    openDay(key);
  });

  // ---------- day sheet ----------
  function openDay(key) {
    selectedKey = key;
    renderCalendar();
    centerDay(key);
    var d = dateFromKey(key);
    elSheetTitle.textContent = d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    try {
      elSheetDay.textContent = d.toLocaleDateString('ro-RO', { weekday: 'long' });
    } catch (e) { elSheetDay.textContent = ''; }
    renderDayList();
    hideForm();
    elOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    elOverlay.hidden = true;
    selectedKey = null;
    document.body.style.overflow = '';
    renderCalendar();
  }

  function renderDayList() {
    var items = listFor(selectedKey);
    elDayList.innerHTML = '';
    items.forEach(function (a) {
      var li = document.createElement('li');
      var t = document.createElement('span');
      t.className = 't';
      t.textContent = a.time;
      var n = document.createElement('span');
      n.className = 'n';
      n.textContent = a.name;
      var del = document.createElement('button');
      del.className = 'del';
      del.type = 'button';
      del.setAttribute('aria-label', 'Șterge programarea');
      del.textContent = '🗑';
      del.addEventListener('click', function () {
        if (!confirm('Ștergi programarea lui ' + a.name + ' de la ora ' + a.time + '?')) return;
        appts[selectedKey] = (appts[selectedKey] || []).filter(function (x) { return x.id !== a.id; });
        if (appts[selectedKey].length === 0) delete appts[selectedKey];
        save();
        renderDayList();
        renderCalendar();
      });
      li.appendChild(t);
      li.appendChild(n);
      li.appendChild(del);
      elDayList.appendChild(li);
    });
    elEmptyDay.hidden = items.length > 0;
  }

  function showForm() {
    elForm.hidden = false;
    elErr.hidden = true;
    elName.value = '';
    var items = listFor(selectedKey);
    var taken = {};
    items.forEach(function (a) { taken[a.time] = true; });
    var firstFree = null;
    for (var i = 0; i < SLOTS.length; i++) {
      if (!taken[SLOTS[i]]) { firstFree = SLOTS[i]; break; }
    }
    elTime.value = firstFree || SLOTS[0];
    elAddBtn.hidden = true;
    setTimeout(function () { elName.focus(); }, 60);
  }

  function hideForm() {
    elForm.hidden = true;
    elErr.hidden = true;
    elAddBtn.hidden = false;
  }

  elAddBtn.addEventListener('click', showForm);
  $('cancelBtn').addEventListener('click', hideForm);
  $('closeBtn').addEventListener('click', closeSheet);
  elOverlay.addEventListener('click', function (ev) {
    if (ev.target === elOverlay) closeSheet();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !elOverlay.hidden) closeSheet();
  });

  elForm.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = elName.value.trim().replace(/\s+/g, ' ');
    var time = elTime.value;
    if (!name) {
      elErr.textContent = 'Scrie numele și prenumele clientei.';
      elErr.hidden = false;
      elName.focus();
      return;
    }
    if (SLOTS.indexOf(time) === -1) {
      elErr.textContent = 'Alege o oră între 08:00 și 20:00.';
      elErr.hidden = false;
      return;
    }
    var items = listFor(selectedKey);
    if (items.some(function (a) { return a.time === time; })) {
      elErr.textContent = 'Ai deja o programare la ora ' + time + ' în această zi.';
      elErr.hidden = false;
      return;
    }
    if (!appts[selectedKey]) appts[selectedKey] = [];
    appts[selectedKey].push({ id: uid(), time: time, name: name, notified: false });
    save();
    renderDayList();
    renderCalendar();
    hideForm();
    checkReminders();
    showToast('Programare salvată: ' + name + ', ora ' + time + '.');
  });

  // ---------- toast ----------
  var toastTimer = null;
  function showToast(msg, isAlert) {
    clearTimeout(toastTimer);
    elToast.innerHTML = '';
    if (isAlert) {
      var b = document.createElement('b');
      b.textContent = 'Programare apropiată';
      elToast.appendChild(b);
      elToast.appendChild(document.createTextNode(msg));
      elToast.className = 'toast alert';
      toastTimer = setTimeout(function () { elToast.hidden = true; }, 9000);
    } else {
      elToast.textContent = msg;
      elToast.className = 'toast';
      toastTimer = setTimeout(function () { elToast.hidden = true; }, 3200);
    }
    elToast.hidden = false;
  }

  // ---------- sound ----------
  var audioCtx = null;
  function chime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t0 = audioCtx.currentTime;
      [0, 0.22, 0.44].forEach(function (off, i) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = [880, 1108.7, 1318.5][i];
        g.gain.setValueAtTime(0.0001, t0 + off);
        g.gain.exponentialRampToValueAtTime(0.28, t0 + off + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.32);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t0 + off);
        osc.stop(t0 + off + 0.34);
      });
    } catch (e) {}
  }

  // ---------- notifications ----------
  function notifSupported() { return 'Notification' in window; }
  function notifGranted() { return notifSupported() && Notification.permission === 'granted'; }

  function updateBell() {
    if (hasNative()) {
      elBell.classList.add('on');
      elBellHint.hidden = true;
      return;
    }
    elBell.classList.toggle('on', notifGranted());
    elBellHint.hidden = !notifSupported() || notifGranted();
    if (!notifSupported()) {
      elBellHint.hidden = true;
    }
  }

  function ensureSW() {
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    return navigator.serviceWorker.register('sw.js').catch(function () { return null; });
  }

  function sendNotification(title, body, tag) {
    var opts = {
      body: body,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: tag,
      renotify: true,
      vibrate: [300, 120, 300, 120, 300],
      requireInteraction: false
    };
    if ('serviceWorker' in navigator) {
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.showNotification(title, opts);
      }).catch(function () {
        try { new Notification(title, opts); } catch (e) {}
      });
    }
    try { new Notification(title, opts); } catch (e) {}
    return Promise.resolve();
  }

  elBell.addEventListener('click', function () {
    if (hasNative() && window.AndroidBridge.askPermission) {
      try { window.AndroidBridge.askPermission(); } catch (e) {}
      showToast('Notificările sunt activate. Te anunț cu 30 de minute înainte de fiecare programare.');
      updateBell();
      return;
    }
    if (!notifSupported()) {
      showToast('Acest telefon nu permite notificări din aplicație.');
      return;
    }
    if (Notification.permission === 'granted') {
      showToast('Notificările sunt activate. Te anunț cu 30 de minute înainte de fiecare programare.');
      updateBell();
      return;
    }
    if (Notification.permission === 'denied') {
      showToast('Notificările sunt blocate. Intră în setările telefonului, la aplicația Programări, și permite notificările.');
      return;
    }
    var p = Notification.requestPermission(function (res) { afterPermission(res); });
    if (p && p.then) p.then(afterPermission).catch(function () {});
  });

  function afterPermission(res) {
    updateBell();
    if (res === 'granted') {
      if (navigator.storage && navigator.storage.persist) {
        try { navigator.storage.persist(); } catch (e) {}
      }
      showToast('Notificările sunt activate. Te anunț cu 30 de minute înainte de fiecare programare.');
      checkReminders();
    } else if (res === 'denied') {
      showToast('Notificările sunt blocate. Permite-le din setările telefonului.');
    }
  }

  // ---------- reminders ----------
  function checkReminders() {
    var now = Date.now();
    var changed = false;
    var due = [];
    allAppointments().forEach(function (item) {
      var a = item.appt;
      var when = whenOf(item.key, a.time).getTime();
      if (a.notified) return;
      if (now >= when) {
        // appointment time already passed: do not alert, just mark
        a.notified = true;
        changed = true;
        return;
      }
      if (now >= when - REMIND_BEFORE_MIN * 60000) {
        a.notified = true;
        changed = true;
        due.push({ appt: a, key: item.key, when: when });
      }
    });
    if (changed) save();
    due.forEach(function (d) { fireReminder(d.appt, d.when); });
  }

  function fireReminder(a, when) {
    var mins = Math.round((when - Date.now()) / 60000);
    var left;
    if (mins >= REMIND_BEFORE_MIN) left = 'Peste 30 de minute';
    else if (mins <= 1) left = 'În mai puțin de un minut';
    else left = 'Peste ' + mins + ' de minute';
    var title = 'Programare la ora ' + a.time;
    var body = left + ' este programată ' + a.name + ' (ora ' + a.time + ').';
    sendNotification(title, body, 'appt-' + a.id);
    chime();
    showToast(' ' + body, true);
    if (navigator.vibrate) { try { navigator.vibrate([300, 120, 300]); } catch (e) {} }
  }

  // ---------- clock: auto month switch + reminders ----------
  function tick() {
    var t = new Date();
    var tKey = keyOf(t.getFullYear(), t.getMonth(), t.getDate());
    if (tKey !== lastTodayKey) {
      var wasFollowing = followToday || (viewYear === Number(lastTodayKey.slice(0, 4)) && viewMonth === Number(lastTodayKey.slice(5, 7)) - 1);
      lastTodayKey = tKey;
      if (wasFollowing) {
        viewYear = t.getFullYear();
        viewMonth = t.getMonth();
        followToday = true;
      }
    }
    if (followToday && (viewYear !== t.getFullYear() || viewMonth !== t.getMonth())) {
      viewYear = t.getFullYear();
      viewMonth = t.getMonth();
    }
    renderHeader();
    renderCalendar();
    checkReminders();
  }

  setInterval(tick, 10000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) tick();
  });
  window.addEventListener('focus', tick);

  // ---------- start ----------
  ensureSW();
  updateBell();
  render();
  centerDay(todayKey());
  syncNative();
  checkReminders();

  // optional: allow test of the reminder from the console
  window.__programari = { checkReminders: checkReminders, state: function () { return appts; } };
})();
