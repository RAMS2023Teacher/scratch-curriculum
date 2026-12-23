/* Scratch Quest — browser app (students + teacher). Vanilla JS, no build step needed at runtime. */
(function () {
  var R = SQ_RULES, A = SQ_AVATAR, API = SQ_API;
  var L = window.SQ_LESSONS = window.SQ_LESSONS || {};
  var S = { boot: null, me: null, cls: null, view: null, teacher: null, tClass: null, busy: false, avatarDraft: null, avatarTab: 'hair' };
  var $app = document.getElementById('app');

  // ------------------------------------------------------------ helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtN(n) { return Number(n || 0).toLocaleString(); }
  function ago(t) {
    if (!t) return '—';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 2) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' hr ago';
    var d = Math.round(h / 24); return d + (d === 1 ? ' day ago' : ' days ago');
  }
  function title(id) { return (L[id] && L[id].title) || id; }
  function br(id) { return R.BRANCHES[R.NODE[id].branch]; }
  function route() { return (location.hash || '#/map').slice(2).split('/'); }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function call(action, args) {
    return API.call(action, args).catch(function (e) { toast('<svg class="i"><use href="#i-alert"/></svg> ' + e.message, 'warn'); throw e; });
  }
  function toast(msg, kind) {
    var box = document.getElementById('toasts');
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.innerHTML = msg;
    box.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 3800);
    setTimeout(function () { t.remove(); }, 4400);
  }
  function floatXP(n, el, coins) {
    if (!n) return;
    var f = document.createElement('div');
    f.className = 'xp-float' + (n < 0 ? ' neg' : '');
    f.innerHTML = (n > 0 ? '+' : '') + n + ' XP' + (coins > 0 ? ' <span class="xf-coin"><span class="coin"></span>+' + coins + '</span>' : '');
    var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
    f.style.left = (r.left + r.width / 2) + 'px';
    f.style.top = (r.top + window.scrollY) + 'px';
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 1300);
  }
  function confetti() {
    var c = document.createElement('div');
    c.className = 'confetti';
    var colors = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#f97316'];
    for (var i = 0; i < 80; i++) {
      var p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.6 + 's';
      p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      p.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      c.appendChild(p);
    }
    document.body.appendChild(c);
    setTimeout(function () { c.remove(); }, 3600);
  }
  function modal(html, cls) {
    closeModal();
    var m = document.createElement('div');
    m.className = 'modal-wrap';
    m.innerHTML = '<div class="modal ' + (cls || '') + '" role="dialog" aria-modal="true"><button class="modal-x" data-act="close-modal" aria-label="Close"><svg class="i"><use href="#i-x"/></svg></button>' + html + '</div>';
    m.addEventListener('click', function (e) { if (e.target === m && !/\bmust\b/.test(cls || '')) closeModal(); });
    document.body.appendChild(m);
    var f = m.querySelector('input,textarea,button:not(.modal-x)');
    if (f) f.focus();
  }
  // In-page confirm (window.confirm is blocked in some embeds)
  function ask(msg, okLabel, danger) {
    return new Promise(function (resolve) {
      modal('<h2>Are you sure?</h2><p>' + msg + '</p><div class="row"><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-ask="1">' + esc(okLabel || 'Yes') + '</button><button class="btn" data-ask="0">Cancel</button></div>');
      var m = document.querySelector('.modal-wrap');
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ask]');
        if (b) { closeModal(); resolve(b.getAttribute('data-ask') === '1'); }
        else if (e.target === m || e.target.closest('.modal-x')) resolve(false);
      });
    });
  }
  function closeModal() { var m = document.querySelector('.modal-wrap'); if (m) m.remove(); }
  function renderBlocks() {
    if (typeof scratchblocks === 'undefined') return;
    try {
      if (SQ_I18N.lang() === 'pt' && typeof SQ_BLOCKS_PT === 'undefined' && typeof SQ_BLOCKS_PT_URL !== 'undefined' && !S.ptLoading) {
        // fetch the Portuguese block names once, then draw again (blocks show in English until they arrive)
        S.ptLoading = true;
        fetch(SQ_BLOCKS_PT_URL).then(function (r) { return r.json(); }).then(function (j) { window.SQ_BLOCKS_PT = j; if (!document.querySelector('.modal-wrap, .fx-wrap')) { var y = window.scrollY; S.keepScroll = true; render(); window.scrollTo(0, y); } }).catch(function () { });
      }
      if (SQ_I18N.lang() === 'pt' && typeof SQ_BLOCKS_PT !== 'undefined') {
        // draw the blocks in Brazilian Portuguese so they match a Scratch editor set to Portuguese
        if (!scratchblocks.allLanguages.pt_br) scratchblocks.loadLanguages({ pt_br: SQ_BLOCKS_PT });
        document.querySelectorAll('pre.blocks').forEach(function (pre) {
          var doc = scratchblocks.parse(pre.textContent, { languages: ['en'] });
          doc.translate(scratchblocks.allLanguages.pt_br);
          var svg = scratchblocks.render(doc, { style: 'scratch3', scale: 0.85 });
          var box = document.createElement('div'); box.className = 'scratchblocks'; box.appendChild(svg);
          pre.parentNode.replaceChild(box, pre);
        });
      } else scratchblocks.renderMatching('pre.blocks', { style: 'scratch3', languages: ['en'], scale: 0.85 });
    } catch (e) { /* show as text */ }
  }
  function videoEmbed(url) {
    if (!url) return '';
    var m, src = null;
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/))) src = 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0';
    else if ((m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) src = 'https://drive.google.com/file/d/' + m[1] + '/preview';
    else if ((m = url.match(/vimeo\.com\/(\d+)/))) src = 'https://player.vimeo.com/video/' + m[1];
    else if ((m = url.match(/loom\.com\/share\/(\w+)/))) src = 'https://www.loom.com/embed/' + m[1];
    if (src) return '<div class="video"><iframe src="' + esc(src) + '" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>';
    return '<a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener">▶ Watch the lesson video</a>';
  }
  function prof() { return S.me ? S.me.profile : null; }

  // Celebrate whatever changed between two profiles.
  // away = true when the change happened while the student was gone (e.g. the teacher approved a quest).
  var BADGE_COLORS = ['#7b2ff7', '#3a86ff', '#ef476f', '#06a77d', '#f77f00', '#118ab2'];
  function questStars(id) {
    var ns = (S.me.state.nodes || {})[id] || {}, q = ns.quiz || {}, Lq = L[id], got = ['Finished'], n = 1;
    var perfect = Lq && Lq.quiz.length && Lq.quiz.every(function (_, i) { return q[i] && q[i].firstTry; });
    if (perfect) { n++; got.push('perfect Quick Check'); }
    if (ns.challenge) { n++; got.push('bonus challenge'); }
    return { n: n, note: 'Stars: ' + got.join(' · ') };
  }
  // ---- "Your teacher looked at your work": interrupts the student wherever they are.
  // Approved work gets the celebration with the teacher's words and score. Sent-back work gets a screen
  // the student must answer: it shows the feedback and a button that goes back to the project to fix it.
  // work the teacher sent back that this student has not fixed yet (oldest first)
  function sentBack() {
    var n = (S.me && S.me.state.nodes) || {};
    return Object.keys(n).filter(function (id) { return n[id].status === 'returned' && L[id]; }).sort(function (a, b) { return (n[a].reviewedAt || 0) - (n[b].reviewedAt || 0); });
  }
  function revSig() { var n = (S.me && S.me.state.nodes) || {}; return Object.keys(n).sort().map(function (id) { return id + ':' + n[id].status + ':' + (n[id].reviewedAt || 0); }).join(',') + '|' + ((S.cls && S.cls.assess) || 'off'); }
  // The interrupt. A sent-back quest shows until the student presses the button (that is saved with their
  // work on the server, so it follows them to any Chromebook and can't be missed by a timing accident).
  function revNoticeCheck() {
    if (!S.me || (isTeacher() && route()[0] === 't') || S.arcRun || document.querySelector('.modal-wrap, .fx-wrap')) return;
    var nodes = S.me.state.nodes || {}, back = sentBack().filter(function (id) { return !nodes[id].ackAt; })[0];
    if (!back) return;
    var ns = nodes[back];
    SQ_SOUND.play('doorbell');
    modal('<div class="rev-note"><div class="rv-ico">↩️</div><h2>Your teacher sent this back</h2><p class="rv-quest">' + SQ_ICONS.branch(R.NODE[back].branch) + ' <b>' + esc(title(back)) + '</b></p>' +
      '<div class="rv-fb"><b>Your teacher says:</b><p>' + esc(ns.feedback || 'Something needs fixing. Check the checklist, then turn it in again.') + '</p></div>' +
      '<p class="small muted">This is not a bad grade. Fix it, then turn it in again.</p>' +
      '<button class="btn primary big" data-act="rev-fix" data-node="' + back + '"><svg class="i"><use href="#i-undo"/></svg> Go back to my project</button></div>', 'must');
  }
  // a bar on every page until the sent-back work is turned in again
  function fixBar() {
    if (!S.me || (isTeacher() && route()[0] === 't')) return '';
    var ids = sentBack(), r = route();
    if (!ids.length || (r[0] === 'quest' && r[1] === ids[0] && ids.length === 1)) return '';
    return '<div class="fix-bar" role="status"><span>↩️ <b>Your teacher sent ' + (ids.length === 1 ? esc(title(ids[0])) : ids.length + ' quests') + ' back.</b> Fix it and turn it in again.</span><a class="btn small" href="#/quest/' + ids[0] + '">Fix it now</a></div>';
  }
  function revAsk(force) {
    if (!S.me || S.revAsking || (isTeacher() && route()[0] === 't')) return;
    var n = S.me.state.nodes || {}, waiting = Object.keys(n).some(function (id) { return n[id].status === 'submitted'; });
    // ask every 30 seconds while work is waiting for review; every 3 minutes otherwise (a teacher can also reopen or send back later)
    if (!force && Date.now() - (S.revAsked || 0) < (waiting ? 30000 : 180000)) return;
    S.revAsking = true; S.revAsked = Date.now();
    API.call('myReviews', { sig: revSig() }).then(function (res) {
      S.revAsking = false;
      if (!res || res.same || !res.student) return;
      var before = prof(); S.me = res.student;
      if (res.cls) S.cls = res.cls;
      celebrate(before, S.me.profile, null, true);
      if (!document.querySelector('.modal-wrap') && !S.arcRun) { var y = window.scrollY; S.keepScroll = true; render(); window.scrollTo(0, y); }
      revNoticeCheck();
    }).catch(function () { S.revAsking = false; });
  }
  setInterval(function () {
    revPoll();
    if (!S.me || document.hidden) return;
    staleCheck(); revNoticeCheck(); revAsk(false); if (document.getElementById('crew-slot')) crewAsk(false); crewPop();
  }, 5000);
  // after turning in: one more step in Google Classroom, or the assignment keeps saying "Missing" there
  function gcDoneNote(id) {
    var link = ((S.cls && S.cls.gc) || {})[R.NODE[id].tier];
    if (!link) return;
    if (document.querySelector('.modal-wrap, .fx-wrap')) { setTimeout(function () { gcDoneNote(id); }, 700); return; }
    modal('<div class="rev-note"><div class="rv-ico">✅</div><h2>One more step: Google Classroom</h2><p>Your quest is turned in here. Now tell Google Classroom, or it will still say <b>Missing</b>.</p>' +
      '<ol class="gc-steps"><li>Click the button below.</li><li>In Classroom, click <b>Mark as done</b> (or <b>Turn in</b>).</li><li>Come back to this tab.</li></ol>' +
      '<a class="btn primary big" href="' + esc(link) + '" target="_blank" rel="noopener">Open the assignment in Classroom</a></div>');
  }
  // The review queue looks for new work by itself every 30 seconds. If the teacher is in the middle of
  // reviewing, it only shows a "new work" button, so nothing they are typing or scoring is lost.
  function revPoll() {
    var r = route();
    if (r[0] !== 't' || r[1] !== 'review' || !S.teacher || S.revPolling || document.hidden || Date.now() - (S.revPolled || 0) < 30000) return;
    S.revPolling = true; S.revPolled = Date.now();
    var keys = function () { return pendingList(true).map(function (x) { return x.s.email + '|' + x.id; }); }, was = keys();
    API.call('teacherData').then(function (d) {
      S.revPolling = false;
      var old = S.teacher; S.teacher = d; revApplyLocal();
      var fresh = keys().filter(function (k) { return was.indexOf(k) < 0; }).length;
      if (!fresh || route()[1] !== 'review') { if (!fresh) S.teacher = old; return; }
      var a = document.activeElement, busy = document.querySelector('.modal-wrap') || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || was.length;
      var st = document.getElementById('rv-status');
      if (busy && st) st.innerHTML = '<button class="btn primary small" data-act="rv-fresh">📥 ' + fresh + ' new to review · Show</button>';
      else { var y = window.scrollY; render(); window.scrollTo(0, y); }
    }).catch(function () { S.revPolling = false; });
  }
  // ---- student teams: a partner or team of up to 3 for the quest you are on ----
  function crewSet(d) { S.crew = d; S.crewAt = Date.now(); crewPaint(); crewPop(); }
  function crewAsk(force) {
    if (!S.me || isTeacher() || S.crewBusy || (!force && Date.now() - (S.crewAt || 0) < 45000)) return;
    S.crewBusy = true;
    API.call('crewInfo').then(function (d) { S.crewBusy = false; crewSet(d); }).catch(function () { S.crewBusy = false; S.crewAt = Date.now(); });
  }
  function crewDo(action, args) { return call(action, args).then(crewSet); }
  function crewBan(k) { return '<span class="crew-ban" style="--c:' + esc(k.color) + '"><i>' + esc(k.icon) + '</i><b>' + esc(k.name) + '</b></span>'; }
  function crewBox(id) {
    var k = S.crew; if (!k) crewAsk(true);
    if (!k || k.quest !== id || isTeacher()) return '';
    var m = k.mine;
    if (m) return '<div class="crew-box">' + crewBan(m) + '<p class="small">' + esc(m.members.join(', ')) + (m.invited.length ? '<br><span class="muted">Waiting for ' + esc(m.invited.join(', ')) + '</span>' : '') + '</p><div class="row">' +
      (m.members.length + m.invited.length < 3 ? '<button class="btn small" data-act="crew-invite">Invite</button>' : '') + '<button class="btn small" data-act="crew-leave">Leave team</button></div></div>';
    return '<div class="crew-box"><b>👥 Partner or team?</b>' + k.invites.map(function (v) {
      return '<div class="crew-inv">' + crewBan(v) + '<p class="small">' + esc(v.members.join(', ')) + ' invited you.</p><div class="row"><button class="btn small primary" data-act="crew-yes" data-id="' + v.id + '">Join</button><button class="btn small" data-act="crew-no" data-id="' + v.id + '">No thanks</button></div></div>';
    }).join('') + '<button class="btn small" data-act="crew-new">Make a team</button></div>';
  }
  function crewPaint() { var b = document.getElementById('crew-slot'); if (b) b.innerHTML = crewBox(b.getAttribute('data-node')); }
  // an invite stays up until the student answers it, so nobody misses it
  function crewPop() {
    var v = S.crew && S.crew.invites[0];
    if (!v || isTeacher() || S.arcRun || document.querySelector('.modal-wrap, .fx-wrap')) return;
    modal('<div class="rev-note"><h2>Team invite!</h2>' + crewBan(v) + '<p><b>' + esc(v.members.join(' and ')) + '</b> invited you to join their team for this quest.</p>' +
      '<div class="row"><button class="btn primary big" data-act="crew-yes" data-id="' + v.id + '">Join the team</button><button class="btn" data-act="crew-no" data-id="' + v.id + '">No thanks</button></div></div>', 'must');
  }
  function crewInviteModal() {
    var k = S.crew || {}, f = k.free || [];
    modal('<h2>Invite to ' + esc(k.mine ? k.mine.name : 'your team') + '</h2><p class="muted">You can invite classmates who are on the same quest as you. A team can have up to 3 people. They have to say yes.</p>' +
      (f.length ? f.map(function (s) { return '<div class="row crew-pick"><b>' + esc(s.name) + '</b><button class="btn small primary" data-act="crew-ask" data-who="' + s.hid + '">Invite</button></div>'; }).join('')
        : '<p><b>Nobody else on this quest is free right now.</b> Try again later.</p>') + '<div class="row"><button class="btn" data-act="close-modal">Done</button></div>');
  }
  // coming back to the tab (from Scratch) checks straight away
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.me) { crewAsk(Date.now() - (S.crewAt || 0) > 8000); revNoticeCheck(); if (Date.now() - (S.revAsked || 0) > 8000) revAsk(true); } });
  // An old page left open after an update: ask for one refresh, so every student has the current version
  function staleCheck() {
    if (S.staleShown || !window.SQ_SERVER_BUILD || typeof SQ_BUILD === 'undefined' || window.SQ_SERVER_BUILD === SQ_BUILD) return;
    if (S.arcRun || document.querySelector('.modal-wrap, .fx-wrap')) return;
    S.staleShown = true;
    // never ask twice for the same update: if a refresh did not help, another one will not either
    try { if (localStorage.getItem('sq-stale') === window.SQ_SERVER_BUILD) return; localStorage.setItem('sq-stale', window.SQ_SERVER_BUILD); } catch (e) { }
    modal('<div class="rev-note"><div class="rv-ico">✨</div><h2>Scratch Quest has an update</h2><p>Your work is saved. Refresh to get the newest version.</p>' +
      (window.SQ_APP_URL ? '<a class="btn primary big" href="' + esc(window.SQ_APP_URL) + '" target="_top">Refresh now</a>' : '<p><b>Press the reload button ⟳ at the top of your browser.</b></p>') + '</div>', 'must');
  }
  function celebrate(before, after, el, away) {
    if (!before || !after) return;
    var gain = after.xp - before.xp, coinGain = (after.coinsEarned || 0) - (before.coinsEarned || 0);
    if (!away) floatXP(gain, el, coinGain);
    var newDone = Object.keys(after.done || {}).filter(function (id) { return !(before.done || {})[id]; });
    var newBadges = after.badges.filter(function (b) { return before.badges.indexOf(b) < 0; });
    var leveled = after.level > before.level;
    var newly = A.allUnlockables().filter(function (u) { return !A.isUnlocked(u.unlock, before) && A.isUnlocked(u.unlock, after); });
    var shown = 0, MAX = 4;
    newDone.forEach(function (id) {
      var st = questStars(id), n = R.NODE[id];
      if (shown++ >= MAX) return toast('<svg class="i"><use href="#i-check"/></svg> <b>Quest complete:</b> ' + esc(title(id)), 't-badge');
      var perQ = Math.max(1, ((S.cls && S.cls.arcade) || {}).questsPerTicket || 1), toGo = perQ - (Object.keys(after.done || {}).length % perQ);
      var nsA = (S.me.state.nodes || {})[id] || {};
      SQ_FX.quest({ teacher: away ? nsA.feedback : '', score: away && nsA.grade ? nsA.grade.points + ' / ' + nsA.grade.max : '', title: title(id), approved: away, stars: st.n, starNote: st.note + (toGo < perQ ? ' · ' + toGo + ' more quest' + (toGo === 1 ? '' : 's') + ' to your next arcade ticket' : ''), color: n ? R.BRANCHES[n.branch].color : '#7b2ff7',
        xp: newDone.length === 1 ? Math.max(0, gain) : R.XP.lesson, coins: newDone.length === 1 ? Math.max(0, coinGain) : 0 });
    });
    newBadges.forEach(function (b, i) {
      var B = R.BADGE[b]; if (!B) return;
      var teacher = R.TEACHER_BADGES.some(function (t) { return t.id === b; });
      var aw = teacher ? (S.me.state.awards || []).filter(function (a) { return a.id === b; })[0] : null;
      if (shown++ >= MAX) return toast('<span class="t-ico">' + B.icon + '</span><div><b>Badge earned: ' + esc(B.name) + '</b><br>' + esc(B.desc) + '</div>', 't-badge');
      SQ_FX.badge({ icon: B.icon, name: B.name, desc: B.desc, teacher: teacher, note: aw && aw.note, xp: teacher ? R.XP.award : 0, color: BADGE_COLORS[(b.length + i) % BADGE_COLORS.length] });
    });
    var arcI = (S.cls && S.cls.arcade) || {}, per = Math.max(1, arcI.questsPerTicket || 1);
    var dBefore = Object.keys(before.done || {}).length, dAfter = Object.keys(after.done || {}).length;
    var gotT = Math.floor(dAfter / per) - Math.floor(dBefore / per);
    if (gotT > 0 && shown < MAX + 1) SQ_FX.ticket({ got: gotT, have: AR.tickets((S.me.state.arcade || {}), dAfter, per), minutes: arcI.passMin || 5, open: arcI.mode === 'earned' });
    if (leveled) {
      SQ_FX.level({ from: before.level, to: after.level, rank: after.rank, unlocks: newly.map(function (u) { return u.name; }) });
      setTimeout(confetti, 300);
    } else newly.forEach(function (u) { toast('<span class="t-ico"><svg class="i"><use href="#i-unlock"/></svg></span><div><b>Unlocked: ' + esc(u.name) + '</b><br>Equip it in My Avatar!</div>', 'unlock'); });
    if (gain > 0 && el && !away && !newDone.length) { var xb = document.querySelector('.me-card .xpbar'); if (xb) SQ_FX.coinFly(el, xb, Math.min(8, Math.max(3, Math.round(gain / 10))), 'star'); }
    if (!newDone.length && !newBadges.length && !leveled && coinGain > 0 && !away) {
      setTimeout(function () { SQ_SOUND.play('coin'); }, 160);
      var mc = document.querySelector('.me-card'); if (el && mc) SQ_FX.coinFly(el, mc, Math.min(6, coinGain));
    }
    saveSeen(after);
  }
  // Remember what this student has already celebrated, so things that happen while they're away
  // (a teacher approving a quest or giving a badge) still get their moment next time.
  function seenKey() { return 'sq-seen:' + (S.me && S.me.email); }
  function saveSeen(p) {
    if (!S.me || !p) return;
    try { localStorage.setItem(seenKey(), JSON.stringify({ xp: p.xp, level: p.level, badges: p.badges, done: Object.keys(p.done || {}), ce: p.coinsEarned, owned: p.owned, ab: p.arcadeBest || 0 })); } catch (e) { }
  }
  function checkAway() {
    if (!S.me || isTeacher() && !S.me) return;
    var p = prof(), old = null;
    try { old = JSON.parse(localStorage.getItem(seenKey()) || 'null'); } catch (e) { }
    if (!old) return saveSeen(p);
    var done = {}; (old.done || []).forEach(function (id) { done[id] = 1; });
    var before = { xp: old.xp, level: old.level, badges: old.badges || [], done: done, coinsEarned: old.ce, owned: old.owned || p.owned, arcadeBest: old.ab || 0, rank: '' };
    if (old.level > p.level || old.xp > p.xp) return saveSeen(p); // progress went down (e.g. reopened): nothing to celebrate
    setTimeout(function () { celebrate(before, p, null, true); }, 600);
  }
  function updateMe(res, el) {
    if (!res || !res.student) return;
    var before = prof();
    S.me = res.student;
    celebrate(before, S.me.profile, el);
  }

  window.addEventListener('sq-busy', function (e) {
    var el = document.getElementById('busy-note');
    if (e.detail && !el) { el = document.createElement('div'); el.id = 'busy-note'; el.setAttribute('role', 'status'); el.innerHTML = '<span class="spinner sm"></span> Busy… saving your work, one moment'; document.body.appendChild(el); }
    else if (!e.detail && el) el.remove();
  });
  // ------------------------------------------------------------ boot
  document.body.insertAdjacentHTML('afterbegin', SQ_ICONS.sprite);
  function boot() {
    window.__sqStarted = true;
    $app.innerHTML = '<div class="loading"><div class="spinner"></div>Loading your quest…</div>';
    API.call('bootstrap').then(function (b) {
      S.boot = b; S.me = b.student; S.cls = b.cls;
      if (S.me) checkAway();
      SQ_SOUND.setClassOff(!!(b.cls && b.cls.sounds === false));
      var started = false;
      var go2 = function (q) {
        if (started) return; started = true;
        if (q && L[q] && !S.deepLinked) {
          S.deepLinked = true; S.pendingQuest = q;
          location.hash = (b.user.isTeacher && !b.student) ? '#/t/lesson/' + q : '#/quest/' + q;
        } else if (b.user.isTeacher && !location.hash) location.hash = '#/t/dash';
        render();
      };
      setTimeout(function () { go2(null); }, 2500); // never wait forever for the deep link
      (API.deepLink || function (cb) { cb(null); })(go2);
    }).catch(function (e) {
      $app.innerHTML = '<div class="card narrow center"><h2>Hmm, something went wrong</h2><p>' + esc(e.message) + '</p><button class="btn primary" onclick="location.reload()">Try again</button></div>';
    });
  }

  function isTeacher() { return S.boot && S.boot.user.isTeacher; }

  // ------------------------------------------------------------ chrome
  function header() {
    var r = route()[0], p = prof();
    var tabs; var more = null;
    if (isTeacher() && route()[0] === 't') {
      var pending = S.teacher ? pendingList().length : 0;
      tabs = [['#/t/dash', '<svg class="i"><use href="#i-chart"/></svg>', 'Dashboard'], ['#/t/review', '<svg class="i"><use href="#i-inbox"/></svg>', 'Review' + (pending ? ' <span class="pill">' + pending + '</span>' : '')],
        ['#/t/lessons', '<svg class="i"><use href="#i-library"/></svg>', 'Lessons'], ['#/t/map', '<svg class="i"><use href="#i-map"/></svg>', 'Class Map']];
      more = [['#/t/growth', '<svg class="i"><use href="#i-chart"/></svg>', 'Growth: check-ins'], ['#/t/standards', '<svg class="i"><use href="#i-ruler"/></svg>', 'Standards'], ['#/t/feedback', '<svg class="i"><use href="#i-message"/></svg>', 'Feedback & bugs' + (S.teacher && S.teacher.newBugs ? ' <span class="pill">' + S.teacher.newBugs + '</span>' : '')], ['#/t/classroom', '<svg class="i"><use href="#i-school"/></svg>', 'Google Classroom setup'], ['#/t/classes', '<svg class="i"><use href="#i-sliders"/></svg>', 'All classes & data']];
    } else {
      tabs = [['#/map', '<svg class="i"><use href="#i-map"/></svg>', 'Quest Map'], ['#/avatar', '<svg class="i"><use href="#i-palette"/></svg>', 'My Avatar'], ['#/badges', '<svg class="i"><use href="#i-award"/></svg>', 'Badges'], ['#/cards', '<svg class="i"><use href="#i-blocks"/></svg>', 'Cards'], ['#/arcade', '<svg class="i"><use href="#i-gamepad"/></svg>', 'Arcade'], ['#/class', '<svg class="i"><use href="#i-users"/></svg>', 'My Class']];
    }
    if (simple()) tabs = tabs.slice(0, 3); // Quest Map, My Avatar, Badges
    var cur = location.hash || '#/map';
    if (S.me && checkDue() && !isTeacher()) tabs = []; // the check-in is the only thing on screen until it is turned in
    var html = '<header class="top"><a class="logo" href="' + (isTeacher() && r === 't' ? '#/t/dash' : '#/map') + '"><span class="logo-ico"><svg class="i"><use href="#i-compass"/></svg></span><span>Scratch<b>Quest</b></span></a><nav class="tabs">';
    tabs.forEach(function (t) {
      var active = cur.indexOf(t[0]) === 0 || (t[0] === '#/map' && cur.indexOf('#/quest') === 0);
      html += '<a href="' + t[0] + '" class="' + (active ? 'on' : '') + '"><span aria-hidden="true">' + t[1] + '</span> <span class="tl">' + t[2] + '</span></a>';
    });
    if (more) {
      var mOn = more.some(function (t) { return cur.indexOf(t[0]) === 0; }), bugs = S.teacher && S.teacher.newBugs;
      html += '<details class="more-menu' + (mOn ? ' on' : '') + '"><summary><span class="tl">More</span>' + (bugs ? ' <span class="pill">' + bugs + '</span>' : '') + ' ▾</summary><div class="more-list">' +
        more.map(function (t) { return '<a href="' + t[0] + '"' + (cur.indexOf(t[0]) === 0 ? ' class="on"' : '') + '>' + t[1] + ' ' + t[2] + '</a>'; }).join('') + '</div></details>';
    }
    html += '</nav><div class="me"><button class="snd-btn' + (SQ_SOUND.muted() ? ' off' : '') + '" data-act="sound-toggle" title="' + (SQ_SOUND.muted() ? 'Sound is off' : 'Sound is on') + '" aria-label="' + (SQ_SOUND.muted() ? 'Turn sound on' : 'Turn sound off') + '"><svg class="i"><use href="#i-volume"/></svg></button>' +
      (S.me && r !== 't' ? '<button class="snd-btn" data-act="display" title="Display settings" aria-label="Display settings"><svg class="i"><use href="#i-sliders"/></svg></button>' : '') +
      (S.me || isTeacher() ? '<button class="snd-btn" data-act="bug" title="Report a bug" aria-label="Report a bug"><svg class="i"><use href="#i-bug"/></svg></button>' : '');
    if (isTeacher()) {
      html += r === 't'
        ? (S.me ? '<a class="btn small ghost" href="#/map"><svg class="i"><use href="#i-eye"/></svg> Student view</a>' : '<button class="btn small ghost" data-act="teacher-try"><svg class="i"><use href="#i-eye"/></svg> Try as student</button>')
        : '<a class="btn small ghost" href="#/t/dash"><svg class="i"><use href="#i-school"/></svg> Teacher view</a>';
    }
    if (p && r !== 't') {
      var pct = Math.min(100, Math.round((p.xp - p.levelStart) / (p.levelNext - p.levelStart) * 100));
      var from = pct, bump = false;
      if (S.barXP != null && S.barXP !== p.xp) { from = S.barLv === p.level ? S.barPct : 0; bump = true; }
      S.barXP = p.xp; S.barLv = p.level; S.barPct = pct;
      if (from !== pct) setTimeout(function () { document.querySelectorAll('.me-card .xpbar i[data-to]').forEach(function (i) { i.style.width = i.getAttribute('data-to') + '%'; }); }, 80);
      html += '<a class="me-card' + (bump ? ' fx-bump' : '') + '" href="#/badges" title="' + fmtN(p.xp) + ' XP"><span class="me-av">' + A.svg(S.me.state.avatar, 40) + '</span>' +
        '<span class="me-info"><span class="me-lv">Lv ' + p.level + ' · ' + esc(p.rank) + '</span><span class="xpbar"><i style="width:' + from + '%" data-to="' + pct + '"></i></span>' +
        '<span class="me-xp">' + fmtN(p.xp) + ' XP' + (shopOn() ? ' · <span class="coin"></span> ' + fmtN(Math.max(0, p.coins)) : '') + '</span></span></a>';
    }
    html += '</div></header>';
    if (API.demo) {
      html += '<div class="demo-bar"><svg class="i"><use href="#i-flask"/></svg> <b>Demo mode</b> — data is saved only in this browser. View as: ' +
        '<button class="' + (API.role() === 'student' ? 'on' : '') + '" data-act="demo-role" data-role="student">Student</button>' +
        '<button class="' + (API.role() === 'teacher' ? 'on' : '') + '" data-act="demo-role" data-role="teacher">Teacher</button>' +
        '<button data-act="demo-reset">Reset demo</button></div>';
    }
    return html;
  }

  function render() {
    closeModal();
    stopSpeaking();
    csStop(); document.body.classList.remove('cs-on', 'cs-dark');
    arcStop();
    (S.polls || []).forEach(clearInterval); S.polls = [];
    if (S.nudged) nudgeClear();
    var r = route();
    if (!S.boot) return;
    applyDisplay();
    if (r[0] === 't') {
      if (!isTeacher()) return go('#/map');
      return renderTeacher(r);
    }
    if (!S.me) {
      if (isTeacher()) return go('#/t/dash');
      return renderJoin();
    }
    if (!S.me.state.avatarSet && r[0] !== 'avatar' && !S.skipAvatarPrompt) { S.skipAvatarPrompt = true; return go('#/avatar'); }
    // an open check-in comes before everything else (after making a character): no other page opens until it is turned in
    if (simple() && /^(cards|arcade|class|build)$/.test(r[0])) return go('#/map'); // not part of Simple mode
    if (checkDue() && !isTeacher() && r[0] !== 'check' && !(r[0] === 'avatar' && !S.me.state.avatarSet)) return go('#/check');
    var body = '';
    // students cannot open (or read ahead in) a quest that is locked or not opened yet
    if (r[0] === 'quest' && L[r[1]] && S.me && !isTeacher() && /^(locked|gated)$/.test(R.nodeStatus(S.me.state, r[1], S.cls))) {
      var why = lockedReason(r[1]);
      go('#/map'); toast('<svg class="i"><use href="#i-lock"/></svg> ' + esc(why));
      return;
    }
    if (r[0] === 'quest' && L[r[1]]) body = viewPlayer(r[1]);
    else if (r[0] === 'avatar') body = viewAvatar();
    else if (r[0] === 'badges') body = viewBadges();
    else if (r[0] === 'cards') body = viewCards();
    else if (r[0] === 'check') body = viewCheck();
    else if (r[0] === 'build') body = viewBuild();
    else if (r[0] === 'class') body = viewClass();
    else if (r[0] === 'arcade') body = viewArcade();
    else body = viewMap();
    $app.innerHTML = header() + fixBar() + checkBar() + '<main>' + body + '</main>';
    afterRender(r);
  }
  function afterRender(r) {
    renderBlocks();
    gcCalDraw();
    if (r[0] === 'arcade') { loadArcade(); S.arcTimer = setInterval(arcTick, 1000); }
    document.querySelectorAll('.lockzone').forEach(function (z) { lockUpdate(z, true); });
    if (r[0] === 'quest' && S.me) {
      if (S.help === undefined) { S.help = null; helpLoadMine(); }
      S.polls.push(setInterval(function () { if (S.help && S.help.open) helpLoadMine(); }, 20000));
    }
    if (r[0] === 'map' || r[0] === '' || r[0] === 'class' || (r[0] === 't' && (r[1] === 'map' || r[1] === 'projector'))) loadClassView(r);
    if (r[0] === 'map' || r[0] === '' || (r[0] === 't' && r[1] === 'map')) {
      var you = document.querySelector('.node.current');
      if (you && !S.scrolled) { S.scrolled = true; you.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
    window.scrollTo && r[0] === 'quest' && !S.keepScroll && window.scrollTo(0, 0);
    if (r[0] === 'quest' && S.me && S.me.state.accom && S.me.state.accom.autoRead) {
      var sb = document.querySelector('.say-btn'); if (sb) setTimeout(function () { speakCard(sb); }, 250);
    }
    S.keepScroll = false;
  }
  function loadClassView(r) {
    var classId = r[0] === 't' ? S.tClass : null;
    call('classView', classId ? { classId: classId } : {}).then(function (v) {
      S.view = v;
      var mapBox = document.getElementById('map-box');
      var layer = mapBox && mapBox.querySelector('#tokens');
      if (layer) {
        // map already drawn: only touch the classmates layer, and only if something changed
        var html = tokensSVG(v.members), key = JSON.stringify(v.members.map(function (m) { return [m.id, m.current, m.level, m.avatar]; }));
        if (layer.getAttribute('data-key') !== key) { layer.innerHTML = html; layer.setAttribute('data-key', key); }
      } else if (mapBox) {
        mapBox.innerHTML = mapSVG(r[0] === 't' ? null : S.me.state, v.members, S.cls || v.cls);
        mapBox.querySelector('#tokens').setAttribute('data-key', JSON.stringify(v.members.map(function (m) { return [m.id, m.current, m.level, m.avatar]; })));
      }
      var cb = document.getElementById('class-box');
      if (cb) cb.innerHTML = classBody(v);
      var gb = document.getElementById('goal-box');
      if (gb) gb.innerHTML = goalBar(v);
      var you = document.querySelector('.node.current');
      if (you && !S.scrolled) { S.scrolled = true; you.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }).catch(function () { });
  }

  // ------------------------------------------------------------ join
  function renderJoin() {
    $app.innerHTML = header() + '<main><div class="join">' +
      '<div class="join-hero">' + A.svg(A.randomAvatar(42), 150) + A.svg(A.randomAvatar(7), 120) + A.svg(A.randomAvatar(99), 150) + '</div>' +
      '<div class="card narrow"><h1>Welcome to Scratch Quest!</h1><p class="muted">Learn to code in Scratch by going on an adventure. Earn XP, collect badges, and build your own games, stories, and apps.</p>' +
      '<form data-form="join"><label>Class code<input name="code" maxlength="8" autocomplete="off" placeholder="e.g. ABC12" required class="code-input"></label>' +
      '<label>Your first name (your class will see this)<input name="name" maxlength="24" required value="' + esc(S.boot.user.name === 'You' ? '' : S.boot.user.name) + '"></label>' +
      '<button class="btn primary big">Start my quest <svg class="i"><use href="#i-arrow-right"/></svg></button></form>' +
      (API.demo ? '<p class="hint">Demo tip: use class code <b>DEMO1</b></p>' : '') + '</div></div></main>';
  }

  // ------------------------------------------------------------ map
  function viewMap() {
    var p = prof(), st = S.me.state;
    var next = suggestNext(st);
    var html = '<div class="map-layout"><aside class="map-side">';
    html += '<div class="card hello"><div class="hello-av">' + A.svg(st.avatar, 84) + '</div><div><h2 class="notr">Hi, ' + esc(S.me.name) + '!</h2>' + (A.titleText(st.avatar) ? '<div class="np-title sm">' + esc(A.titleText(st.avatar)) + '</div>' : '') + '<p class="muted">' + esc(S.cls.name) + '</p>' +
      '<p><b>' + p.doneCount + '</b> quests done · <b>' + p.badges.length + '</b> badges</p></div></div>';
    html += goalCard(p, true);
    if (next) {
      var ns = st.nodes[next.id] || {};
      html += '<div class="card next" style="--c:' + br(next.id).color + '"><div class="eyebrow">' + (next.label) + '</div><h3>' + esc(title(next.id)) + '</h3><p class="muted">' + esc(L[next.id].skill) + ' · ' + esc(L[next.id].minutes) + ' min</p>' +
        (ns.status === 'returned' ? '<p class="warn-text"><svg class="i"><use href="#i-undo"/></svg> Your teacher sent this back with feedback.</p>' : '') +
        '<a class="btn primary" href="#/quest/' + next.id + '">' + (next.started ? 'Continue quest <svg class="i"><use href="#i-arrow-right"/></svg>' : 'Start quest <svg class="i"><use href="#i-arrow-right"/></svg>') + '</a></div>';
      if (next.choices) html += '<div class="card"><div class="eyebrow"><svg class="i"><use href="#i-split"/></svg> Choose your path</div><p>Pick the kind of project you want to build next:</p>' +
        next.choices.map(function (id) { return '<a class="path-pick" style="--c:' + br(id).color + '" href="#/quest/' + id + '">' + SQ_ICONS.branch(R.NODE[id].branch) + ' <b>' + esc(br(id).name) + '</b><span>' + esc(title(id)) + '</span></a>'; }).join('') + '</div>';
    } else {
      html += '<div class="card"><h3><svg class="i"><use href="#i-sparkles"/></svg> You finished the whole quest!</h3><p>Go back and try a branch you skipped for bonus XP and the Explorer badge.</p></div>';
    }
    html += dueCard();
    var waiting = Object.keys(st.nodes).filter(function (id) { return st.nodes[id].status === 'submitted'; });
    if (waiting.length) html += '<div class="card"><div class="eyebrow"><svg class="i"><use href="#i-clock"/></svg> Waiting for teacher</div>' + waiting.map(function (id) { return '<div><a href="#/quest/' + id + '">' + esc(title(id)) + '</a></div>'; }).join('') + '</div>';
    html += '<div class="card legend"><div class="eyebrow">Map key</div>' +
      '<div><span class="lg done"></span>Finished</div><div><span class="lg avail"></span>Ready to start</div><div><span class="lg sub"></span>Turned in (waiting)</div><div><span class="lg locked"></span>Locked</div>' +
      '<p class="muted small">Little faces show where your classmates are right now.</p></div>';
    html += '<div id="goal-box"></div>';
    html += '</aside><section class="map-main"><div id="map-box" class="map-box">' + mapSVG(st, (S.view && S.view.members) || [], S.cls) + '</div></section></div>';
    return html;
  }

  // Next suggested quest (+ path choices at forks)
  function suggestNext(st) {
    var started = null, t = -1;
    R.NODES.forEach(function (n) {
      var s = R.nodeStatus(st, n.id, S.cls);
      var ns = st.nodes[n.id];
      if ((s === 'started' || s === 'returned') && ns && (ns.touched || 0) > t) { t = ns.touched || 0; started = n.id; }
    });
    if (started) return { id: started, label: 'Continue your quest', started: true };
    var avail = R.NODES.filter(function (n) { return R.nodeStatus(st, n.id, S.cls) === 'available'; }).map(function (n) { return n.id; });
    if (!avail.length) return null;
    var cur = R.currentNode(st);
    var pick = avail.indexOf(cur) >= 0 ? cur : avail[0];
    var tier = R.NODE[pick].tier;
    var sameTier = avail.filter(function (id) { return R.NODE[id].tier === tier; });
    var fork = sameTier.length > 1;
    return { id: pick, label: fork ? 'Next quest (or pick a path below)' : 'Your next quest', choices: fork ? sameTier : null };
  }

  function mapSVG(state, members, gate) {
    var openThrough = gate && typeof gate === 'object' ? gate.openThrough : gate;
    var W = R.MAP.width, H = R.MAP.height;
    var o = ['<svg class="map" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Quest map">'];
    // illustrated scenery (drawn once and cached)
    o.push(SQ_MAPART.scene());
    // roads: a darker edge underneath, then the road surface; finished stretches turn golden
    var roads = [];
    R.NODES.forEach(function (n) {
      (n.requires || []).concat(n.requiresAny || []).forEach(function (pid) {
        var p = R.NODE[pid];
        var done = state && R.isDone(state, pid) && (R.isDone(state, n.id) || R.prereqsMet(state, n.id));
        var reached = !state || R.isDone(state, pid);
        var my = (n.y - p.y) / 2;
        roads.push({ d: 'M' + p.x + ',' + p.y + ' C' + p.x + ',' + (p.y + my) + ' ' + n.x + ',' + (n.y - my) + ' ' + n.x + ',' + n.y, done: done, reached: reached });
      });
    });
    roads.forEach(function (r) { o.push('<path d="' + r.d + '" class="road-edge' + (r.reached ? '' : ' far') + '"/>'); });
    roads.forEach(function (r) { o.push('<path d="' + r.d + '" class="road' + (r.done ? ' done' : '') + (r.reached ? '' : ' far') + '"/>'); });
    roads.forEach(function (r) { if (r.done) o.push('<path d="' + r.d + '" class="road-line"/>'); });
    // area signs and fork banners
    [[250, 30, 'trunk'], [40, 640, 'games'], [355, 640, 'stories'], [670, 640, 'apps'], [250, 955, 'merge'],
      [40, 1275, 'games', 'Arcade Peaks II'], [355, 1275, 'stories', 'Story Woods II'], [670, 1275, 'apps', 'Gadget Bay II'], [250, 1590, 'finale']].forEach(function (r) {
      var B = R.BRANCHES[r[2]];
      o.push(SQ_MAPART.sign(r[0] + 16, r[1] + 14, esc(r[3] || B.name), SQ_ICONS.BR[r[2]], B.color));
    });
    o.push(SQ_MAPART.banner(500, 611, 'Choose your path'));
    o.push(SQ_MAPART.banner(500, 1236, 'Choose again: same path or a new one'));
    var meId = state ? R.currentNode(state) : null;
    // nodes
    R.NODES.forEach(function (n) {
      var B = R.BRANCHES[n.branch];
      var s = state ? R.nodeStatus(state, n.id, gate) : (n.tier > openThrough ? 'gated' : 'available');
      var cls = 'node s-' + s + (n.id === meId ? ' current' : '');
      var clickable = state ? (s !== 'locked' && (s !== 'gated' || isTeacher())) : true;
      var href = state ? '#/quest/' + n.id : '#/t/lesson/' + n.id;
      o.push('<a ' + (clickable ? 'href="' + href + '"' : 'data-act="locked" data-node="' + n.id + '"') + ' class="' + cls + '" tabindex="0"><title>' + esc(title(n.id)) + ' — ' + statusWord(s) + '</title>');
      var dim = s === 'locked' || s === 'gated';
      o.push('<circle cx="' + n.x + '" cy="' + (n.y + 8) + '" r="41" class="node-base" style="fill:' + (dim ? '#8f84b3' : SQ_MAPART.edgeColor(n.branch)) + '"/>');
      o.push('<circle cx="' + n.x + '" cy="' + n.y + '" r="41" class="node-ring"/>');
      o.push('<circle cx="' + n.x + '" cy="' + n.y + '" r="33" class="node-core"' + (dim ? '' : ' style="fill:' + B.color + '"') + '/>');
      o.push('<ellipse cx="' + (n.x - 10) + '" cy="' + (n.y - 16) + '" rx="13" ry="7" class="node-shine"/>');
      var icoName = { done: 'check', locked: 'lock', gated: 'clock', submitted: 'send', returned: 'undo' }[s];
      if (icoName) o.push('<use href="#i-' + icoName + '" x="' + (n.x - 14) + '" y="' + (n.y - 14) + '" width="28" height="28" class="node-icon"/>');
      else o.push('<text x="' + n.x + '" y="' + (n.y + 9) + '" text-anchor="middle" class="node-ico">' + n.tier + '</text>');
      var lx = n.x, anchor = 'middle', ly = n.y + 62;
      o.push('<text x="' + lx + '" y="' + ly + '" text-anchor="' + anchor + '" class="node-title">' + esc(title(n.id)) + '</text>');
      o.push('</a>');
      if (state && n.id === meId) {
        o.push('<g transform="translate(' + (n.x - 150) + ',' + (n.y - 12) + ')"><g class="you-token"><circle cx="26" cy="26" r="29" fill="#fff" stroke="#facc15" stroke-width="5"/>' +
          avatarImage(state.avatar, 0, 0, 52) + '<text x="26" y="-8" text-anchor="middle" class="you-label">YOU</text></g></g>');
      }
    });
    o.push('<g id="tokens">' + tokensSVG(members) + '</g>');
    o.push('</svg>');
    return o.join('');
  }
  // Classmates standing on their current quest. Kept in its own layer so it can be
  // refreshed without redrawing (and re-animating) the whole map.
  var AV_IMG = {};
  function avatarURI(av) {
    var k = JSON.stringify(av || {});
    if (!AV_IMG[k]) AV_IMG[k] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(A.svg(av, 200));
    return AV_IMG[k];
  }
  function avatarImage(av, x, y, size) {
    return '<image href="' + avatarURI(av) + '" x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '"/>';
  }
  function tokensSVG(members) {
    var o = [], at = {};
    (members || []).forEach(function (m) { if (!m.teacher) (at[m.current] = at[m.current] || []).push(m); });
    Object.keys(at).forEach(function (id) {
      var n = R.NODE[id];
      if (!n) return;
      var here = at[id];
      var pos = tokenPositions(here.length > 6 ? 7 : here.length);
      here.slice(0, 6).forEach(function (m, i) {
        var p = pos[i];
        o.push('<g class="token" transform="translate(' + (n.x + p[0] - 17) + ',' + (n.y + p[1] - 17) + ')"><title>' + esc(m.name) + ' · Lv ' + m.level + '</title>' +
          '<circle cx="17" cy="19" r="19" class="tok-shadow"/><circle cx="17" cy="17" r="19" fill="#fff"/>' + avatarImage(m.avatar, 0, 0, 34) + '</g>');
      });
      if (here.length > 6) {
        var pp = pos[6];
        o.push('<g class="token more" transform="translate(' + (n.x + pp[0]) + ',' + (n.y + pp[1]) + ')"><circle r="17"/><text y="6" text-anchor="middle">+' + (here.length - 6) + '</text></g>');
      }
    });
    return o.join('');
  }
  function tokenPositions(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = (-25 + i * 32) * Math.PI / 180;
      var side = i % 2 === 0 ? 1 : -1, k = Math.floor(i / 2);
      a = (k * 38 - 20) * Math.PI / 180;
      out.push([side * Math.cos(a) * 66, Math.sin(a) * 50 - 8]);
    }
    return out;
  }
  // lesson notes may use <b>, <i> and <br>; everything else is shown as plain text
  function notesHTML(t) { return esc(t || '').replace(/&lt;(\/?(?:b|i|em|strong)|br\s*\/?)&gt;/g, '<$1>'); }
  function statusWord(s) {
    return { locked: 'Locked', gated: 'Not open yet', available: 'Ready', started: 'In progress', submitted: 'Turned in', returned: 'Needs changes', done: 'Finished' }[s] || s;
  }
  function lockedReason(id) {
    var n = R.NODE[id];
    if (S.me && R.nodeStatus(S.me.state, id, S.cls) === 'gated') return 'Your teacher has not opened this quest yet.';
    if (n.requiresAny) return 'Finish one of: ' + n.requiresAny.map(title).join(', ') + '.';
    return 'Finish ' + (n.requires || []).map(title).join(' and ') + ' first.';
  }

  // ------------------------------------------------------------ quest (lesson) view
  function viewQuest(id, teacherPreview) {
    var Ls = L[id], n = R.NODE[id], B = br(id);
    var st = teacherPreview ? R.newState() : S.me.state;
    var status = teacherPreview ? 'available' : R.nodeStatus(st, id, S.cls);
    var ns = st.nodes[id] || { steps: [], quiz: {}, challenge: false };
    var lockedUI = teacherPreview || status === 'locked' || status === 'gated';
    var frozen = status === 'done' || status === 'submitted';
    var video = (S.boot.settings.videos || {})[id];
    var stepsDone = Ls.steps.filter(function (_, i) { return ns.steps[i]; }).length;
    var quizDone = Ls.quiz.filter(function (_, i) { return ns.quiz[i] && ns.quiz[i].correct; }).length;
    var total = Ls.steps.length + Ls.quiz.length;
    var pct = Math.round((stepsDone + quizDone) / total * 100);
    var maxXP = Ls.steps.length * R.XP.step + Ls.quiz.length * (R.XP.quiz + R.XP.quizFirstTry) + R.XP.lesson + R.XP.challenge;

    var h = '<article class="quest" style="--c:' + B.color + '">';
    h += '<a class="back" href="' + (teacherPreview ? '#/t/lessons' : '#/map') + '"><svg class="i"><use href="#i-arrow-left"/></svg> ' + (teacherPreview ? 'All lessons' : 'Back to map') + '</a>';
    h += '<header class="quest-head"><div class="qh-badge">' + SQ_ICONS.branch(n.branch, 'lg') + '<small>Quest ' + n.tier + '</small></div><div class="qh-text"><div class="eyebrow">' + esc(B.name) +
      (Ls.project ? ' · <svg class="i"><use href="#i-sliders"/></svg> ' + esc(Ls.project.name) + ' (' + esc(Ls.project.part) + ')' : '') + '</div><h1>' + esc(Ls.title) + '</h1><p class="tagline">' + esc(Ls.tagline) + '</p>' +
      '<div class="chips"><span class="chip"><svg class="i"><use href="#i-clock"/></svg> ' + esc(Ls.minutes) + ' min</span><span class="chip"><svg class="i"><use href="#i-bulb"/></svg> ' + esc(Ls.skill) + '</span><span class="chip"><svg class="i"><use href="#i-star"/></svg> up to ' + maxXP + ' XP</span></div></div></header>';

    if (!teacherPreview) {
      h += '<div class="qprogress"><span class="xpbar big"><i style="width:' + pct + '%"></i></span><span>' + stepsDone + '/' + Ls.steps.length + ' steps · ' + quizDone + '/' + Ls.quiz.length + ' quick checks</span></div>';
      if (status === 'locked') h += '<div class="banner lock"><svg class="i"><use href="#i-lock"/></svg> This quest is locked. ' + esc(lockedReason(id)) + ' You can read ahead, though!</div>';
      if (status === 'gated') h += '<div class="banner lock"><svg class="i"><use href="#i-clock"/></svg> Your teacher hasn\'t opened this quest yet. You can read ahead!</div>';
      if (status === 'submitted') h += '<div class="banner sub"><svg class="i"><use href="#i-send"/></svg> Turned in! Waiting for your teacher to check it. You can start another quest meanwhile.</div>';
      if (status === 'done') h += '<div class="banner done"><svg class="i"><use href="#i-check-circle"/></svg> Quest complete!' + (ns.feedback ? ' <b>Teacher says:</b> ' + esc(ns.feedback) : '') + '</div>';
      if (status === 'returned') h += '<div class="banner ret"><svg class="i"><use href="#i-undo"/></svg> Your teacher sent this back. <b>Feedback:</b> ' + esc(ns.feedback || 'See your teacher.') + ' Fix it up and turn it in again!</div>';
    } else {
      h += '<div class="banner sub"><svg class="i"><use href="#i-eye"/></svg> Teacher preview — this is what students see. <b>Teacher notes:</b> ' + notesHTML(Ls.teacherNotes) + '<p>' + sheetLink(id, 'Print student checklist') + '</p></div>' + stdFull(id);
    }

    h += '<div class="quest-grid"><div class="quest-main">';
    if (video) h += '<section class="card"><h2><svg class="i"><use href="#i-video"/></svg> Watch first</h2>' + videoEmbed(video) + '</section>';
    h += '<section class="card goal"><h2><svg class="i"><use href="#i-target"/></svg> Your mission</h2><p>' + esc(Ls.goal) + '</p>' + (Ls.warmup ? '<div class="warmup"><b>Warm-up:</b> ' + esc(Ls.warmup) + '</div>' : '') + '</section>';
    if (teacherPreview && SQ_UBD.lessons[id]) h += '<section class="card ubd-card"><h2><svg class="i"><use href="#i-bulb"/></svg> Big idea</h2><p><b>Enduring understanding:</b> Students will understand that ' + esc(SQ_UBD.lessons[id].eu.charAt(0).toLowerCase() + SQ_UBD.lessons[id].eu.slice(1)) + '</p><p><b>Essential question:</b> ' + esc(SQ_UBD.lessons[id].eq) + '</p></section>';
    if (teacherPreview) {
      var pk = primerKeys(id, true);
      if (pk.length) h += '<section class="card"><h2><svg class="i"><use href="#i-sparkles"/></svg> Primer cards</h2><p class="small">Shown only to students whose path skipped these skills:</p>' + pk.map(function (k) { return '<details class="p-more"><summary>' + esc(SQ_PRIMERS[k].title) + '</summary>' + primerCard(k) + '</details>'; }).join('') + '</section>';
      if (Ls.starter) h += '<section class="card"><h2><svg class="i"><use href="#i-briefcase"/></svg> Starter project</h2><p class="small"><b>' + esc(Ls.starter.name) + '.</b> It should contain: ' + esc(Ls.starter.contains) + '</p><p class="small muted">Add its link on the Lessons page so absent students can start here.</p></section>';
      if (Ls.checklist) h += '<section class="card"><h2><svg class="i"><use href="#i-check-circle"/></svg> Turn-in checklist</h2><ul>' + Ls.checklist.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>';
    }

    h += '<section class="card"><h2><svg class="i"><use href="#i-list"/></svg> Steps <span class="muted small">(+' + R.XP.step + ' XP each)</span></h2><ol class="steps">';
    Ls.steps.forEach(function (s, i) {
      var on = !!ns.steps[i];
      h += '<li class="step' + (on ? ' on' : '') + '"><label class="check"><input type="checkbox" data-act="step" data-node="' + id + '" data-idx="' + i + '"' + (on ? ' checked' : '') + (lockedUI || frozen ? ' disabled' : '') + '><span class="box"></span><span class="step-title">' + (i + 1) + '. ' + esc(s.title) + (s.stretch ? ' <span class="stretch-tag"><svg class="i"><use href="#i-star"/></svg> Stretch</span>' : '') + '</span></label>' +
        '<div class="step-body"><p><b>' + (s.short || '') + '</b></p><p>' + s.text + '</p>' + stepBody(id, i, true) + (s.tip ? '<div class="tip"><svg class="i"><use href="#i-bulb"/></svg> ' + s.tip + '</div>' : '') +
        (s.boost ? '<div class="tip boost-tip"><svg class="i"><use href="#i-zap"/></svg> <b>Too easy? Level up:</b> ' + s.boost + '</div>' : '') +
        (s.solo ? '<div class="tip solo-tip"><svg class="i"><use href="#i-user"/></svg> <b>Solo option:</b> ' + s.solo + '</div>' : '') + '</div></li>';
    });
    h += '</ol></section>';

    h += '<section class="card"><h2><svg class="i"><use href="#i-help"/></svg> Quick Check <span class="muted small">(+' + R.XP.quiz + ' XP, +' + R.XP.quizFirstTry + ' bonus on the first try)</span></h2>';
    Ls.quiz.forEach(function (q, qi) {
      var r = ns.quiz[qi];
      var right = r && r.correct;
      h += '<div class="quiz' + (right ? ' right' : '') + '" id="q-' + qi + '"><p class="q"><b>' + (qi + 1) + '.</b> ' + esc(q.q) + '</p>' + (q.blocks ? '<pre class="blocks">' + esc(q.blocks) + '</pre>' : '') + '<div class="choices">';
      q.choices.forEach(function (c, ci) {
        var isAns = right && ci === q.answer;
        h += '<button class="choice' + (isAns ? ' correct' : '') + '" data-act="quiz" data-node="' + id + '" data-q="' + qi + '" data-c="' + ci + '"' + (right || lockedUI ? ' disabled' : '') + '>' + esc(c) + '</button>';
      });
      h += '</div>' + (right ? '<p class="explain say"><svg class="i"><use href="#i-check-circle"/></svg> ' + esc(q.explain) + (r.firstTry ? ' <span class="chip gold">First try!</span>' : '') + '</p>' : '<p class="explain" hidden></p>') + '</div>';
    });
    h += '</section>';

    if (Ls.challenge) {
      h += '<section class="card challenge"><h2><svg class="i"><use href="#i-zap"/></svg> Bonus Challenge <span class="muted small">(+' + R.XP.challenge + ' XP)</span></h2><h3>' + esc(Ls.challenge.title) + '</h3><p>' + Ls.challenge.text + '</p>' +
        ((Ls.challenge.answer || Ls.challenge.blocks) ? '<details class="p-more answer"><summary>Solution (hidden from students)</summary><pre class="blocks">' + esc(Ls.challenge.answer || Ls.challenge.blocks) + '</pre></details>' : '') +
        '<label class="check"><input type="checkbox" data-act="challenge" data-node="' + id + '"' + (ns.challenge ? ' checked' : '') + (lockedUI || frozen ? ' disabled' : '') + '><span class="box"></span><span>I did the bonus challenge!</span></label></section>';
    }

    // turn in
    if (!teacherPreview && !lockedUI) {
      var ready = stepsDone === Ls.steps.length && quizDone === Ls.quiz.length;
      h += '<section class="card turnin"><h2><svg class="i"><use href="#i-send"/></svg> Turn it in <span class="muted small">(+' + R.XP.lesson + ' XP)</span></h2><p>' + esc(Ls.submit) + '</p>';
      if (frozen) {
        h += (ns.link ? '<p>Your project: <a href="' + esc(ns.link) + '" target="_blank" rel="noopener">' + esc(ns.link) + '</a></p>' : '') + (ns.reflection ? '<p class="muted">“' + esc(ns.reflection) + '”</p>' : '');
      } else {
        h += '<button type="button" class="btn share-vid" data-act="share-video"><svg class="i"><use href="#i-eye"/></svg> Watch the video: how to share and turn in</button><form data-form="submit" data-node="' + id + '"><label class="link-box">Link to your Scratch project ' + (S.cls.requireLink ? '' : '<span class="muted">(optional — or show your teacher)</span>') + '<input name="link" type="url" placeholder="https://scratch.mit.edu/projects/…" value="' + esc(ns.link || '') + '"></label>' +
          '<label>Reflection: What was tricky? What are you proud of?<textarea name="reflection" rows="3" maxlength="600">' + esc(ns.reflection || '') + '</textarea></label>' +
          '<button class="btn primary big"' + (ready ? '' : ' disabled') + '>' + (status === 'returned' ? 'Turn in again' : 'Turn in quest') + ' <svg class="i"><use href="#i-check"/></svg></button>' +
          (ready ? '' : '<p class="muted small">Check off every step and answer the Quick Check first.</p>') + '</form>';
      }
      h += '</section>';
    }
    h += '</div><aside class="quest-side">';
    if (Ls.vocab && Ls.vocab.length) h += '<div class="card"><h3><svg class="i"><use href="#i-book"/></svg> Word bank</h3><dl class="vocab">' + Ls.vocab.map(function (v) { return '<dt>' + esc(v.term) + '</dt><dd>' + esc(v.def) + '</dd>'; }).join('') + '</dl></div>';
    h += '<div class="card"><h3><svg class="i"><use href="#i-briefcase"/></svg> Open Scratch</h3><p class="small">Work in a new tab so you can keep this page open.</p><a class="btn" href="https://scratch.mit.edu/projects/editor/" target="_blank" rel="noopener">Open the Scratch editor <svg class="i"><use href="#i-external"/></svg></a></div>';
    var nextIds = R.NODES.filter(function (k) { return (k.requires || []).concat(k.requiresAny || []).indexOf(id) >= 0; }).map(function (k) { return k.id; });
    if (nextIds.length) h += '<div class="card"><h3><svg class="i"><use href="#i-unlock"/></svg> This unlocks</h3>' + nextIds.map(function (k) { return '<div class="unlock-next" style="--c:' + br(k).color + '">' + SQ_ICONS.branch(R.NODE[k].branch) + ' ' + esc(title(k)) + '</div>'; }).join('') + '</div>';
    h += '</aside></div></article>';
    return h;
  }

  // ------------------------------------------------------------ quest player (students)
  // One card at a time: mission <svg class="i"><use href="#i-arrow-right"/></svg> "new to this?" primers <svg class="i"><use href="#i-arrow-right"/></svg> steps <svg class="i"><use href="#i-arrow-right"/></svg> quick checks <svg class="i"><use href="#i-arrow-right"/></svg> bonus <svg class="i"><use href="#i-arrow-right"/></svg> turn in.
  // Narrow on purpose, so it fits in half a Chromebook screen next to Scratch.

  // "Where to look" screenshots for a step
  function shotsFor(list) {
    list = [].concat(list || []).filter(function (k) { return SQ_SHOTS[k]; });
    if (!list.length) return '';
    return '<div class="shots">' + list.map(function (k, j) {
      var cap = SQ_SHOT_INFO[k] || '';
      return '<figure class="shot"><button class="shot-btn" data-act="zoom-shot" data-shot="' + k + '" aria-label="Make bigger: ' + esc(cap) + '">' +
        '<img src="' + SQ_SHOTS[k] + '" alt="' + esc(cap) + '" loading="lazy" onerror="this.closest(\'.shot\')&&(this.closest(\'.shot\').hidden=true)"><span class="shot-zoom" aria-hidden="true"><svg class="i"><use href="#i-search"/></svg></span></button>' +
        '<figcaption>' + (list.length > 1 ? '<b>' + (j + 1) + '.</b> ' : '<svg class="i"><use href="#i-camera"/></svg> ') + esc(cap) + '</figcaption></figure>';
    }).join('') + '</div>';
  }
  // Has this student already learned a skill on their path?
  function learned(skill) {
    var P = SQ_PRIMERS[skill];
    if (!P || !S.me) return true;
    return P.taughtIn.some(function (id) { return R.isDone(S.me.state, id); });
  }
  function primerKeys(id, all) {
    return (L[id].needs || []).filter(function (k) { return SQ_PRIMERS[k] && SQ_PRIMERS[k].taughtIn.indexOf(id) < 0 && (all || !learned(k)); });
  }
  // The build steps a student ticks (saving and sharing is part of the Turn in card, not its own step)
  function coreUI(Ls) { return R.coreSteps(Ls).filter(function (i) { return !Ls.steps[i].wrap; }); }
  // One short line, on every card: which Scratch project this quest is about
  function projLine(id) {
    var Ls = L[id], p = Ls.project, ns = (S.me && S.me.state.nodes[id]) || {};
    if (tested(ns)) return ['🎓', 'your <b>proof project</b> (a new project)'];
    if (Ls.starter) return ['📂', p ? 'your <b>' + esc(p.name) + '</b> project (the same one as last quest)' : 'a project you <b>already made</b>'];
    return ['✨', '<b>one new project</b> for this quest'];
  }
  // The Turn in card says exactly which project to hand in
  function turninWhich(id, ns) {
    var Ls = L[id], p = Ls.project;
    if (tested(ns)) return '<div class="p-proj must"><b>🎓 You skipped the steps, so you are not done yet.</b><p class="say">Make a <b>new</b> Scratch project and build this. This is the project you turn in:</p><p class="say proof-goal">' + esc(Ls.testOut.goal) + '</p></div>';
    return '<div class="p-proj ' + (Ls.starter ? 'old' : 'new') + '"><b>📌 Which project do I turn in?</b><p class="say">' +
      (Ls.starter ? (p ? 'Your <b>' + esc(p.name) + '</b> project: the same one you have been building. Not a new one.' : 'The project you worked on in this quest.')
        : 'The <b>one</b> project you built in this quest’s steps. Do not make another one.' + (p ? ' Keep it: you will open it again next quest.' : '')) + '</p></div>';
  }
  // Which Scratch project does this quest use? Said in plain words at the top of every quest.
  function projectBox(id) {
    var Ls = L[id], p = Ls.project, cont = !!Ls.starter;
    if (tested((S.me && S.me.state.nodes[id]) || {})) return turninWhich(id, S.me.state.nodes[id]);
    var t = cont ? (p ? 'Keep going in your <b>' + esc(p.name) + '</b> project. Open it from <b>My Stuff</b>. Do <b>not</b> start a new one.' : 'This quest uses a project you already made. Open it from <b>My Stuff</b>. The first steps tell you which one.')
      : 'Start a <b>new</b> Scratch project for this quest. Every step goes in that <b>one</b> project.' + (p ? ' You will keep building it in the next quest.' : '');
    return '<div class="p-proj ' + (cont ? 'old' : 'new') + '"><b>' + (cont ? '📂 Open your project' : '✨ New project') + '</b><p class="say">' + t + '</p></div>';
  }
  // What is this step for? One line under the step number.
  function stepWhy(s) {
    var sc = simple() ? 'full' : s.scaffold, w;
    if (s.wrap) w = ['💾', 'Save and share', 'This is how your teacher sees your work.'];
    else if (s.bug) w = ['🐛', 'Bug hunt', 'This script is broken on purpose. Build it, run it, find the bug, then fix it. Same project.'];
    else if (!s.blocks && !s.options) w = ['👀', 'Read and do', 'There are no new blocks to build in this step.'];
    else if (sc === 'parsons') w = ['🧩', 'Practice', 'The blocks are mixed up. Work out the order. It goes in the same project.'];
    else if (sc === 'goal') w = ['💪', 'Your turn', 'Build it yourself with blocks you already know. It goes in the same project.'];
    else w = ['🧱', 'Build and learn', 'Build this script and run it to see what the blocks do. Keep it in your project.'];
    return '<p class="p-why"><span aria-hidden="true">' + w[0] + '</span> <b>' + w[1] + ':</b> ' + w[2] + '</p>';
  }
  // How to turn in, drawn as four small pictures of the Scratch buttons (not photos)
  // the teacher's own video on sharing a project and turning it in, shown on every turn-in card
  var SHARE_VIDEO = 'https://drive.google.com/file/d/1F8jSWLlDmB0mDv5O7mpaZDPrunS22Mo9/view';
  function shareHow() {
    var bar = function (inner) { return '<div class="sh-bar"><i class="sh-logo"></i>' + inner + '</div>'; };
    var step = function (n, t, pic, note) { return '<li><div class="sh-n">' + n + '</div><div class="sh-pic" aria-hidden="true">' + pic + '</div><b class="say">' + t + '</b><span class="say">' + note + '</span></li>'; };
    return '<button type="button" class="btn share-vid" data-act="share-video"><svg class="i"><use href="#i-eye"/></svg> Watch the video: how to share and turn in <small>(video from your teacher)</small></button><ol class="share-how">' +
      step(1, 'Name it', bar('<i class="sh-title hot">My Project</i><i class="sh-share">Share</i>'), 'Click the name box at the top of Scratch. Type a name.') +
      step(2, 'Click Share', bar('<i class="sh-title">My Project</i><i class="sh-share hot">Share</i>'), 'Click the orange Share button at the top.') +
      step(3, 'Copy Link', '<div class="sh-page"><i class="sh-stage"></i><i class="sh-copy hot">Copy Link</i></div>', 'Click See Project Page. Then click Copy Link under the project.') +
      step(4, 'Paste it here', '<div class="sh-paste"><i class="sh-field hot">https://scratch.mit.edu/projects/…</i></div>', 'Come back to this tab. Click the link box and press Ctrl and V.') +
      '</ol>';
  }
  function accom() { return (S.me && S.me.state.accom) || {}; }
  // Simple mode: the ultra-simple version a teacher switches on for one student. Fewer cards, the whole
  // script always shown, no quick checks or timers, a shorter checklist, a calmer screen with bigger text.
  function simple() { return !!accom().simple && !(isTeacher() && route()[0] === 't'); }
  function coreOnly() { return !!accom().coreOnly || simple(); }
  var SIMPLE_MAX = 3; // checklist lines a Simple mode student is asked for (the teacher's rubric matches)
  function questCards(id) {
    var Ls = L[id], cards = [{ type: 'intro' }];
    primerKeys(id).forEach(function (k) { cards.push({ type: 'primer', key: k }); });
    Ls.steps.forEach(function (st, i) { if (!st.wrap && !(st.stretch && coreOnly())) cards.push({ type: 'step', i: i }); });
    if (!simple()) Ls.quiz.forEach(function (_, i) { cards.push({ type: 'quiz', i: i }); });
    if (Ls.challenge && !coreOnly()) cards.push({ type: 'challenge' });
    cards.push({ type: 'turnin' });
    return cards;
  }
  // Pacing: the furthest card a student may open. Everything up to the first unfinished core step or
  // quick check is open; later cards unlock as the work is done. (Teachers previewing are not held back.)
  function furthestCard(id) {
    var ns = S.me.state.nodes[id] || { steps: [], quiz: {} }, cards = questCards(id), Ls = L[id];
    for (var k = 1; k < cards.length; k++) {
      var c = cards[k];
      if (c.type === 'step' && !ns.steps[c.i] && !Ls.steps[c.i].stretch) return k;
      if (c.type === 'quiz' && !(ns.quiz[c.i] && ns.quiz[c.i].correct)) return k;
    }
    return cards.length - 1;
  }
  function paced() { return !isTeacher(); }
  function firstOpenCard(id) {
    var st = S.me.state, ns = st.nodes[id], cards = questCards(id), Ls = L[id];
    var status = R.nodeStatus(st, id, S.cls);
    if (status === 'done' || status === 'submitted' || status === 'returned') return cards.length - 1;
    if (!ns || !ns.touched) return 0;
    for (var k = 1; k < cards.length; k++) {
      var c = cards[k];
      if (c.type === 'step' && !ns.steps[c.i] && !Ls.steps[c.i].stretch) return k;
      if (c.type === 'quiz' && !(ns.quiz[c.i] && ns.quiz[c.i].correct)) return k;
    }
    return cards.length - 1;
  }
  // Deterministic shuffle so the puzzle doesn't reshuffle every time the card redraws
  function shuffled(arr, seed) {
    var a = arr.slice(), s = 0;
    for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) % 2147483647;
    for (var j = a.length - 1; j > 0; j--) { s = (s * 16807) % 2147483647; var r = s % (j + 1); var t = a[j]; a[j] = a[r]; a[r] = t; }
    // never leave it already solved
    if (a.join('\n') === arr.join('\n') && a.length > 1) a.push(a.shift());
    return a;
  }
  // The code part of a step: full script, a block puzzle, or build-it-yourself
  function codeFor(scaffold, blocks, seed, teacher) {
    if (!blocks) return '';
    if (simple() && !teacher) scaffold = 'full'; // no puzzles or build-it-yourself: always show the whole script
    if (scaffold === 'parsons' && !teacher) {
      // one piece per block; an "if" that has an "else" is shown as the if/else block, so the pieces match the answer
      var parts = [], open = [];
      blocks.split('\n').forEach(function (x) {
        x = x.trim(); if (!x) return;
        if (x === 'else') { if (open.length) parts[open[open.length - 1]] += '\nelse\nend'; return; }
        if (x === 'end') { open.pop(); return; }
        if (/^(if\b.*\bthen|repeat\b.*|forever)$/.test(x)) open.push(parts.length);
        parts.push(x);
      });
      return '<div class="scaf scaf-parsons"><div class="scaf-label"><svg class="i"><use href="#i-blocks"/></svg> Puzzle: put these blocks together in the right order</div><div class="parsons">' +
        shuffled(parts, seed).map(function (b) { return '<pre class="blocks">' + esc(b) + '</pre>'; }).join('') + '</div>' +
        '<details class="p-more answer"><summary><svg class="i"><use href="#i-eye"/></svg> Check my answer</summary><pre class="blocks">' + esc(blocks) + '</pre></details></div>';
    }
    if (scaffold === 'goal' && !teacher) {
      return '<div class="scaf scaf-goal"><div class="scaf-label"><svg class="i"><use href="#i-target"/></svg> Build this one yourself! You know these blocks.</div>' +
        '<details class="p-more answer"><summary><svg class="i"><use href="#i-help"/></svg> Stuck? Show me</summary><pre class="blocks">' + esc(blocks) + '</pre></details></div>';
    }
    return (teacher && scaffold !== 'full' ? '<div class="scaf-label small">' + (scaffold === 'parsons' ? '<svg class="i"><use href="#i-blocks"/></svg> Students see these blocks shuffled (puzzle)' : '<svg class="i"><use href="#i-target"/></svg> Hidden from students until "Stuck? Show me"') + '</div>' : '') +
      '<pre class="blocks">' + esc(blocks) + '</pre>';
  }
  function whereFor(s) {
    if (!s.where) return '';
    var ch = { 'new': ['new', '<svg class="i"><use href="#i-sparkles"/></svg> NEW script'], add: ['add', '<svg class="i"><use href="#i-plus"/></svg> ADD to a script'], replace: ['replace', '<svg class="i"><use href="#i-repeat"/></svg> REPLACE a script'] }[s.change] || null;
    return '<div class="where"><span class="w-on"><svg class="i"><use href="#i-user"/></svg> On: <b>' + esc(s.where) + '</b></span>' + (ch ? '<span class="w-chg ' + ch[0] + '">' + ch[1] + '</span>' : '') + '</div>' +
      (s.changeNote ? '<div class="w-note">' + esc(s.changeNote) + '</div>' : '');
  }
  function frameBox(text) {
    return '<div class="frame"><div class="frame-head"><svg class="i"><use href="#i-pencil"/></svg> Use this frame <button class="btn tiny ghost" data-act="copy-frame">Copy</button></div><pre class="frame-text">' + esc(text) + '</pre></div>';
  }
  // "How do I run it?" Scratch only runs code when something starts it. Work out what starts this
  // step's script from its top block, and say so in plain words under the block picture.
  var RUN_ICON = {
    click: '<svg viewBox="0 0 44 36" aria-hidden="true"><rect x="2" y="6" width="26" height="9" rx="3" fill="#4C97FF" stroke="#ffd60a" stroke-width="2.5"/><rect x="2" y="17" width="26" height="9" rx="3" fill="#4C97FF" stroke="#ffd60a" stroke-width="2.5"/><path d="M24 16l13 7-5.5 1.6 3.4 6-2.6 1.5-3.4-6L25 30z" fill="#fff" stroke="#241145" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    flag: '<svg viewBox="0 0 44 36" aria-hidden="true"><path d="M13 4v29" stroke="#3b7d2a" stroke-width="3.5" stroke-linecap="round"/><path d="M13 6c6-4 11 4 19 0v15c-8 4-13-4-19 0z" fill="#4cbf56" stroke="#3b7d2a" stroke-width="2" stroke-linejoin="round"/></svg>',
    key: '<svg viewBox="0 0 44 36" aria-hidden="true"><rect x="6" y="7" width="32" height="24" rx="6" fill="#fff" stroke="#241145" stroke-width="2.2"/><rect x="6" y="7" width="32" height="19" rx="6" fill="#f1edfb" stroke="#241145" stroke-width="2.2"/><path d="M16 17h12" stroke="#241145" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };
  // noHats: this quest has no scripts that start with a 'when...' block yet (Lesson 1), so everything is run by clicking
  function runHint(blocks, change, noHats) {
    var tops = String(blocks || '').split(/\n\s*\n/).map(function (sc) { return sc.trim().split('\n')[0] || ''; }).filter(Boolean);
    if (!tops.length) return '';
    var out = [], seen = {}, add = function (icon, text) { if (!seen[text]) { seen[text] = 1; out.push([icon, text]); } }, m;
    tops.forEach(function (t) {
      if (/^when (green )?flag clicked|^when gf clicked/i.test(t)) add('flag', 'click the <b>green flag</b> above the Stage.');
      else if ((m = /^when \[(.+?) v\] key pressed/i.exec(t))) add('key', 'press the <b>' + esc(m[1]) + '</b> key' + (m[1] === 'any' ? '' : ' on your keyboard') + '.');
      else if (/^when this sprite clicked/i.test(t)) add('click', 'click the <b>sprite</b> on the Stage.');
      else if (/^when (I receive|I start as a clone|backdrop switches)/i.test(t) || /^define /i.test(t)) add('flag', 'start your project with the <b>green flag</b>. This script runs when the rest of your code calls it.');
      else if (/^when /i.test(t)) add('flag', 'do what the yellow block on top says.');
      else if ((change === 'add' || change === 'replace') && !noHats) add('flag', 'put these blocks into your script, then start that script the usual way (the <b>green flag</b>, if it has one).');
      else add('click', '<b>click the stack of blocks</b>. It glows yellow while it runs. Nothing happens until you click it!');
    });
    // when the step also has a green-flag script, that one line is enough
    if (out.some(function (x) { return /^click the <b>green flag/.test(x[1]); })) out = out.filter(function (x) { return !/^start your project/.test(x[1]); });
    return '<div class="run-hint say">' + out.slice(0, 2).map(function (x) { return '<div><span class="run-ico">' + RUN_ICON[x[0]] + '</span><span><b>To run it:</b> ' + x[1] + '</span></div>'; }).join('') + '</div>';
  }
  function stepBody(id, i, teacher) {
    var s = L[id].steps[i], h = '';
    var noHats = !L[id].steps.some(function (x) { return /(^|\n)\s*(when |define )/.test(String(x.blocks || '') + '\n' + (x.options || []).map(function (o) { return o.blocks; }).join('\n')); });
    if (s.bug) {
      // a bug hunt step: the same four moves every time, with the broken script on the card
      var open = teacher || simple() || s.scaffold === 'full', fix = '<pre class="blocks">' + esc(s.blocks) + '</pre>';
      return whereFor({ where: s.where }) + shotsFor(s.shots) + '<ol class="dbg">' +
        '<li><b>Build this broken script.</b> Copy it exactly. The bug is in it on purpose.' + (s.prep ? '<br><span class="say">' + s.prep + '</span>' : '') + '<pre class="blocks">' + esc(s.bug) + '</pre></li>' +
        '<li><b>Run it and watch.</b> <span class="say">' + s.run + '</span></li>' +
        '<li><b>Find the bug.</b> <span class="say">' + s.clue + '</span></li>' +
        '<li><b>Fix your script.</b> Change the script you built. Do not build a second one. Then run it again to check.' +
        (open ? '<div class="scaf-label small">The fixed script looks like this:</div>' + fix : '<details class="p-more answer"><summary><svg class="i"><use href="#i-help"/></svg> Stuck? Show me the fix</summary>' + fix + '</details>') + '</li></ol>';
    }
    h += whereFor(s) + shotsFor(s.shots);
    if (s.options && s.options.length) {
      var key = id + '.' + i;
      S.opt = S.opt || {};
      var pick = teacher ? -1 : (S.opt[key] != null ? S.opt[key] : 0);
      // remember the student's choice across the lesson when later steps offer the same option names
      if (!teacher && S.opt[key] == null && S.optLabel && S.optLabel[id]) {
        s.options.forEach(function (o, j) { if (o.label === S.optLabel[id]) pick = j; });
      }
      h += '<div class="opts"><div class="scaf-label"><svg class="i"><use href="#i-split"/></svg> Pick one way to do it:</div><div class="opt-tabs">' + s.options.map(function (o, j) {
        return '<button class="opt-tab' + (j === pick ? ' on' : '') + '" data-act="opt" data-key="' + key + '" data-j="' + j + '" data-label="' + esc(o.label) + '" data-lesson="' + id + '">' + esc(o.label) + '</button>';
      }).join('') + '</div>';
      s.options.forEach(function (o, j) {
        if (!teacher && j !== pick) return;
        h += '<div class="opt-body">' + (teacher ? '<b>' + esc(o.label) + ':</b> ' : '') + '<p class="say">' + esc(o.short) + '</p>' + codeFor(s.scaffold, o.blocks, key + j, teacher) + runHint(o.blocks, s.change, noHats) + '</div>';
      });
      h += '</div>';
    } else {
      h += codeFor(s.scaffold, s.blocks, id + '.' + i, teacher) + runHint(s.blocks, s.change, noHats);
    }
    if (s.frame) h += frameBox(s.frame);
    return h;
  }
  function primerCard(k) {
    var P = SQ_PRIMERS[k];
    return '<div class="p-kicker"><svg class="i"><use href="#i-sparkles"/></svg> New to this? Quick primer</div><h2 class="p-h say">' + esc(P.title) + '</h2>' +
      '<p class="p-say say">' + esc(P.short) + '</p>' + shotsFor(P.shots) + '<div class="p-text say">' + P.text + '</div>' +
      (P.blocks ? '<pre class="blocks">' + esc(P.blocks) + '</pre>' : '') +
      '<p class="muted small">Try it in a blank project for a minute if you like. Your path skipped the lesson that teaches this, so here is the short version.</p>';
  }

  function viewPlayer(id) {
    var Ls = L[id], n = R.NODE[id], B = br(id), st = S.me.state;
    var status = R.nodeStatus(st, id, S.cls);
    var ns = st.nodes[id] || { steps: [], quiz: {}, challenge: false };
    var readOnly = status === 'locked' || status === 'gated';
    var frozen = status === 'done' || status === 'submitted';
    var cards = questCards(id);
    S.card = S.card || {};
    if (S.card[id] == null) S.card[id] = readOnly ? 0 : firstOpenCard(id);
    var pace = paced() && !readOnly && !frozen, maxK = pace && S.cls.inOrder !== false ? furthestCard(id) : cards.length - 1;
    var k = Math.max(0, Math.min(maxK, S.card[id])), c = cards[k];
    S.card[id] = k;
    if (S.cardKey !== id + ':' + k) { S.cardKey = id + ':' + k; S.cardAt = Date.now(); } // when this card was opened

    function cardDone(cc) {
      if (cc.type === 'intro' || cc.type === 'primer') return !!ns.touched || frozen;
      if (cc.type === 'step') return !!ns.steps[cc.i];
      if (cc.type === 'quiz') return !!(ns.quiz[cc.i] && ns.quiz[cc.i].correct);
      if (cc.type === 'challenge') return !!ns.challenge;
      return status === 'done';
    }
    var h = '<div class="player" style="--c:' + B.color + '">';
    h += '<div class="p-top"><a class="p-back" href="#/map" aria-label="Back to map"><svg class="i"><use href="#i-arrow-left"/></svg> Map</a><div class="p-title"><span class="p-ico">' + SQ_ICONS.branch(n.branch) + '</span>' + esc(Ls.title) + '</div>' +
      '<div class="p-tools"><button class="btn small ghost" data-act="split-help" title="Put Scratch and this side by side"><svg class="i"><use href="#i-columns"/></svg></button></div></div>';
    // the two big actions sit in their own column on the right (above the card on a narrow window)
    h += '<aside class="p-side"><a class="scratch-go" href="https://scratch.mit.edu/projects/editor/" target="scratchwin" rel="noopener" title="Opens Scratch in its own window">' +
        '<span class="sg-blocks" aria-hidden="true"><i></i><i></i><i></i></span><span class="sg-t"><b>Open Scratch</b><small>build it here</small></span><svg class="i"><use href="#i-external"/></svg></a>' +
      (readOnly ? '' : '<button class="help-big help-btn' + (S.help && S.help.open ? ' on' : '') + '" data-act="ask-help" data-node="' + id + '" data-step="' + (helpWhere(c) == null ? '' : helpWhere(c)) + '"><span class="hb-hand" aria-hidden="true">✋</span><span class="sg-t"><b>I’m stuck</b><small>' + (S.help && S.help.open ? 'help is on the way' : 'ask for help') + '</small></span></button>') +
      ((S.boot.settings.videos || {})[id] ? '<button class="side-btn" data-act="quest-video" data-node="' + id + '"><svg class="i"><use href="#i-eye"/></svg><span class="sg-t"><b>Video</b><small>watch it again</small></span></button>' : (S.cls.gcv || {})[R.NODE[id].tier] ? '<a class="side-btn" target="_blank" rel="noopener" href="' + esc(S.cls.gcv[R.NODE[id].tier]) + '"><svg class="i"><use href="#i-eye"/></svg><span class="sg-t"><b>Video</b><small>watch in Classroom</small></span></a>' : '') +
      '<div class="side-proj"><span aria-hidden="true">' + projLine(id)[0] + '</span><span><small>This quest’s project</small>' + projLine(id)[1] + '</span></div>' +
      (readOnly ? '' : '<div id="crew-slot" data-node="' + id + '">' + crewBox(id) + '</div>') +
      '<button class="side-btn" data-act="words" data-node="' + id + '"><svg class="i"><use href="#i-book"/></svg><span class="sg-t"><b>Words</b><small>word bank</small></span></button>' +
      (n.tier >= 6 && !simple() ? '<a class="side-btn" href="#/cards/' + (K.KIT_FOR_BRANCH[n.branch] || (myBuild().kind || 'all')) + '"><svg class="i"><use href="#i-blocks"/></svg><span class="sg-t"><b>Cards</b><small>feature ideas</small></span></a>' : '') +
      (function () {
        // a small "how am I doing" card: this quest's progress, and the student's level
        var core = coreUI(Ls), sd = core.filter(function (i) { return ns.steps[i]; }).length, qd = Ls.quiz.filter(function (_, i) { return ns.quiz[i] && ns.quiz[i].correct; }).length, pp = prof();
        var lv = Math.min(100, Math.round((pp.xp - pp.levelStart) / (pp.levelNext - pp.levelStart) * 100));
        return '<div class="side-card"><div class="sc-h">This quest</div>' +
          '<div class="sc-row"><span>Steps</span><b>' + sd + ' of ' + core.length + '</b></div><div class="xpbar"><i style="width:' + Math.round(sd / Math.max(1, core.length) * 100) + '%"></i></div>' +
          (simple() ? '' : '<div class="sc-row"><span>Quick checks</span><b>' + qd + ' of ' + Ls.quiz.length + '</b></div>') +
          '<div class="sc-h sc-h2">Level ' + pp.level + ' <span class="notr">· ' + esc(pp.rank) + '</span></div><div class="xpbar lvl"><i style="width:' + lv + '%"></i></div>' +
          '<div class="sc-row"><span>' + fmtN(pp.xp) + ' XP</span><b>' + fmtN(Math.max(0, pp.levelNext - pp.xp)) + ' to next level</b></div></div>';
      })() +
      '</aside>';
    h += '<div class="dots" role="tablist">';
    cards.forEach(function (cc, j) {
      var stretch = cc.type === 'step' && Ls.steps[cc.i].stretch;
      var lbl = cc.type === 'intro' ? '<svg class="i"><use href="#i-target"/></svg>' : cc.type === 'primer' ? '<svg class="i"><use href="#i-sparkles"/></svg>' : cc.type === 'step' ? String(cc.i + 1) : cc.type === 'quiz' ? '?' : cc.type === 'challenge' ? '<svg class="i"><use href="#i-zap"/></svg>' : '<svg class="i"><use href="#i-send"/></svg>';
      h += '<button class="dot' + (j === k ? ' now' : '') + (cardDone(cc) ? ' done' : '') + (stretch ? ' stretch' : '') + ' t-' + cc.type + (j > maxK ? ' locked' : '') + '"' + (j > maxK ? ' aria-disabled="true" data-why="Finish this card first. The next ones unlock as you go."' : '') + ' data-act="card" data-node="' + id + '" data-to="' + j + '" aria-label="Card ' + (j + 1) + (stretch ? ' (stretch)' : '') + '">' + lbl + '</button>';
    });
    h += '</div>';
    if (readOnly) h += '<div class="banner lock small">' + (status === 'locked' ? '<svg class="i"><use href="#i-lock"/></svg> Locked. ' + esc(lockedReason(id)) : '<svg class="i"><use href="#i-clock"/></svg> Your teacher hasn\'t opened this yet.') + ' You can peek!</div>';
    h += helpBanner();
    if (status === 'returned' && c.type !== 'turnin') h += '<div class="banner ret small"><svg class="i"><use href="#i-undo"/></svg> Teacher feedback: ' + esc(ns.feedback || 'See your teacher.') + '</div>';

    h += '<section class="pcard t-' + c.type + '"><button class="say-btn" data-act="speak" aria-label="Read this card out loud"><svg class="i"><use href="#i-volume"/></svg> <span>Read to me</span></button>';
    var nextBtn = k < cards.length - 1 ? '<button class="btn big" data-act="card" data-node="' + id + '" data-to="' + (k + 1) + '">Next <svg class="i"><use href="#i-arrow-right"/></svg></button>' : '';
    var backBtn = k > 0 ? '<button class="btn ghost" data-act="card" data-node="' + id + '" data-to="' + (k - 1) + '"><svg class="i"><use href="#i-arrow-left"/></svg> Back</button>' : '<span></span>';

    if (c.type === 'intro') {
      var video = (S.boot.settings.videos || {})[id];
      var starter = (S.boot.settings.starters || {})[id];
      var core = coreUI(Ls).length;
      h += '<div class="p-kicker">' + esc(B.name) + ' · Quest ' + n.tier + (Ls.project ? ' · ' + esc(Ls.project.name) + ' ' + esc(Ls.project.part) : '') + '</div>' +
        '<h1 class="p-h say">' + esc(Ls.title) + '</h1><p class="p-big say">' + esc(Ls.tagline) + '</p>' +
        (video ? videoEmbed(video) : '') +
        '<div class="p-goal"><b><svg class="i"><use href="#i-target"/></svg> Your mission</b><p class="say">' + esc(Ls.mission || Ls.goal) + '</p></div>' +
        (function () { var r = myDue().filter(function (x) { return x.t === R.NODE[id].tier; })[0]; return r ? '<div><span class="cs-due p-due due-' + r.di.k + '">' + esc(r.di.t) + '</span></div>' : ''; })() +
        projectBox(id) +
        (SQ_UBD.lessons[id] && !simple() ? '<div class="p-bigq"><b><svg class="i"><use href="#i-help"/></svg> Big question</b><p class="say">' + esc(SQ_UBD.lessons[id].eq) + '</p></div>' : '') +
        '<div class="p-meta"><span><svg class="i"><use href="#i-clock"/></svg> ' + esc(Ls.minutes) + ' min</span><span><svg class="i"><use href="#i-list"/></svg> ' + core + ' steps' + (Ls.steps.length > core && !coreOnly() ? ' + ' + (Ls.steps.length - core) + ' stretch' : '') + '</span></div>' +
        (simple() ? '' : testOutBox(id, Ls, ns, readOnly || frozen || status === 'returned')) +
        (n.branch === 'finale' ? buildBox(id) : '') +
        (Ls.starter && starter ? '<div class="starter"><svg class="i"><use href="#i-briefcase"/></svg> <b>Missed the last quest, or lost your project?</b> <a href="' + esc(starter) + '" target="_blank" rel="noopener">Open the starter project <svg class="i"><use href="#i-external"/></svg></a>, click <b>Remix</b>, and start from here.</div>' : '') +
        (Ls.warmup && !simple() ? '<details class="p-more"><summary><svg class="i"><use href="#i-flame"/></svg> Warm-up question</summary><p class="say">' + esc(Ls.warmup) + '</p></details>' : '') +
        (stdOf(id).s.length && !simple() ? '<details class="p-more std-mini"><summary><svg class="i"><use href="#i-ruler"/></svg> Standards</summary><ul>' + stdOf(id).s.map(function (x) { return '<li><b>6-8.' + esc(x[0]) + '</b> ' + esc(SQ_DLCS.standards[x[0]]) + '</li>'; }).join('') + '</ul></details>' : '') +
        '<div class="p-nav"><span></span><button class="btn primary big" data-act="card" data-node="' + id + '" data-to="1">' + (ns.touched ? 'Keep going <svg class="i"><use href="#i-arrow-right"/></svg>' : 'Let\'s go! <svg class="i"><use href="#i-arrow-right"/></svg>') + '</button></div>';
    } else if (c.type === 'primer') {
      h += primerCard(c.key) + '<div class="p-nav">' + backBtn + nextBtn.replace('btn big', 'btn primary big').replace('Next <svg class="i"><use href="#i-arrow-right"/></svg>', 'Got it <svg class="i"><use href="#i-arrow-right"/></svg>') + '</div>';
    } else if (c.type === 'step') {
      var s = Ls.steps[c.i], on = !!ns.steps[c.i];
      var coreList = coreUI(Ls), num = s.stretch ? 'Stretch step' : 'Step ' + (coreList.indexOf(c.i) + 1) + ' of ' + coreList.length;
      h += '<div class="p-kicker">' + num + (s.stretch ? ' <span class="stretch-tag"><svg class="i"><use href="#i-star"/></svg> If you have time</span>' : '') + '</div><h2 class="p-h say">' + esc(s.title) + '</h2>' + stepWhy(s) +
        '<p class="p-say say">' + (s.short || s.text) + '</p>' + stepBody(id, c.i) + (s.wrap ? shareHow() : '') +
        '<div class="p-extras">' + (s.short ? '<details class="p-more"' + (s.open ? ' open' : '') + '><summary><svg class="i"><use href="#i-book"/></svg> Tell me more</summary><div class="p-text say">' + s.text + '</div></details>' : '') +
        (s.tip ? '<details class="p-more hint"><summary><svg class="i"><use href="#i-bulb"/></svg> Need a hint?</summary><p class="say">' + s.tip + '</p></details>' : '') +
        (s.boost && !simple() ? '<details class="p-more boost"><summary><svg class="i"><use href="#i-zap"/></svg> Too easy? Level up</summary><p class="say">' + s.boost + '</p></details>' : '') +
        (s.solo ? '<details class="p-more solo"><summary><svg class="i"><use href="#i-user"/></svg> No partner free right now?</summary><p class="say">' + s.solo + '</p></details>' : '') + (readOnly || simple() ? '' : confBtn(id, 'step', c.i)) + '</div>';
      if (readOnly || frozen) h += '<div class="p-nav">' + backBtn + (nextBtn || '<span></span>') + '</div>';
      else if (on) h += '<div class="p-done"><svg class="i"><use href="#i-check-circle"/></svg> Done! <button class="linklike" data-act="undo-step" data-node="' + id + '" data-idx="' + c.i + '">undo</button></div><div class="p-nav">' + backBtn + nextBtn + '</div>';
      else h += (pace && S.cls.stepCheck && !simple() ? '<div class="lockzone step-zone"><label class="check step-check"><input type="checkbox" data-need="tick the box when you have done this step in Scratch"><span class="box"></span><span class="say">I did this step in Scratch, and it works.</span></label><p class="lock-note" hidden></p>' : '<div class="step-zone">') +
        '<div class="p-nav">' + backBtn + '<span class="row">' + (s.stretch ? '<button class="btn ghost" data-act="card" data-node="' + id + '" data-to="' + (k + 1) + '">Skip</button>' : '') +
        (function () {
          // "I did it!" stays grey until the student has had time to actually do the step
          var readyAt = pace && S.cls.stepSec && !simple() ? Math.max(S.cardAt, S.lastStepAt || 0) + S.cls.stepSec * 1000 : 0, wait = readyAt > Date.now();
          return '<button data-lock-btn class="btn primary big' + (wait ? ' locked' : '') + '"' + (wait ? ' aria-disabled="true" data-ready-at="' + readyAt + '" data-why="Do this step in Scratch first. The button turns green when you have had time to try it."' : '') +
            ' data-act="did-step" data-node="' + id + '" data-idx="' + c.i + '"><svg class="i"><use href="#i-check-circle"/></svg> I did it! <small data-label="+' + R.XP.step + ' XP">' + (wait ? 'do the step first' : '+' + R.XP.step + ' XP') + '</small></button>';
        })() + '</span></div></div>';
    } else if (c.type === 'quiz') {
      var q = Ls.quiz[c.i], r = ns.quiz[c.i], right = r && r.correct;
      h += '<div class="quiz' + (right ? ' right' : '') + '" id="q-' + c.i + '"><div class="p-kicker">Quick check ' + (c.i + 1) + ' of ' + Ls.quiz.length + (q.blocks ? ' · <svg class="i"><use href="#i-eye"/></svg> Predict' : '') + '</div><h2 class="p-h say">' + esc(q.q) + '</h2>' +
        (q.blocks ? '<pre class="blocks">' + esc(q.blocks) + '</pre>' : '') + '<div class="choices big">';
      q.choices.forEach(function (ch, ci) {
        h += '<button class="choice' + (right && ci === q.answer ? ' correct' : '') + '" data-act="quiz" data-node="' + id + '" data-q="' + c.i + '" data-c="' + ci + '"' + (right || readOnly ? ' disabled' : '') + '>' + esc(ch) + '</button>';
      });
      h += '</div>' + (right ? '<p class="explain say"><svg class="i"><use href="#i-check-circle"/></svg> ' + esc(q.explain) + (r.firstTry ? ' <span class="chip gold">First try!</span>' : '') + '</p>' : '<p class="explain" hidden></p>') + (readOnly ? '' : '<div class="conf-row">' + confBtn(id, 'quiz', c.i) + '</div>') + '</div>';
      h += '<div class="p-nav">' + backBtn + (right ? nextBtn.replace('btn big', 'btn primary big') : readOnly ? nextBtn : '<span></span>') + '</div>';
    } else if (c.type === 'challenge') {
      var Ch = Ls.challenge, ans = Ch.answer || Ch.blocks;
      h += '<div class="p-kicker"><svg class="i"><use href="#i-zap"/></svg> Expert challenge · optional</div><h2 class="p-h say">' + esc(Ch.title) + '</h2><p class="p-say say">' + (Ch.short || Ch.text) + '</p>' +
        '<div class="p-extras">' + (Ch.short ? '<details class="p-more"><summary><svg class="i"><use href="#i-book"/></svg> Tell me more</summary><div class="p-text say">' + Ch.text + '</div></details>' : '') +
        (ans ? '<details class="p-more answer"><summary><svg class="i"><use href="#i-help"/></svg> Stuck? Show me one way</summary><pre class="blocks">' + esc(ans) + '</pre></details>' : '') + '</div>';
      if (readOnly || frozen) h += '<div class="p-nav">' + backBtn + nextBtn + '</div>';
      else if (ns.challenge) h += '<div class="p-done"><svg class="i"><use href="#i-zap"/></svg> Challenge complete! <button class="linklike" data-act="undo-chal" data-node="' + id + '">undo</button></div><div class="p-nav">' + backBtn + nextBtn + '</div>';
      else h += '<div class="p-nav">' + backBtn + '<span class="row"><button class="btn ghost" data-act="card" data-node="' + id + '" data-to="' + (k + 1) + '">Skip</button><button class="btn primary big" data-act="did-chal" data-node="' + id + '"><svg class="i"><use href="#i-zap"/></svg> I did it! <small>+' + R.XP.challenge + ' XP</small></button></span></div>';
    } else {
      var coreIdx = coreUI(Ls);
      var stepsLeft = coreIdx.filter(function (i) { return !ns.steps[i]; }).length;
      var quizLeft = simple() ? 0 : Ls.quiz.filter(function (_, i) { return !(ns.quiz[i] && ns.quiz[i].correct); }).length;
      if (status === 'done') {
        h += '<div class="p-celebrate">🏆</div><h2 class="p-h center say">Quest complete!</h2>' + (ns.grade ? '<p class="center"><span class="chip gold big-chip">Score: ' + ns.grade.points + ' / ' + ns.grade.max + '</span></p>' : '') + (ns.feedback ? '<div class="p-goal"><b>Teacher says:</b><p>' + esc(ns.feedback) + '</p></div>' : '') +
          (S.cls.wizards !== false && !simple() && !wizOn() && !(S.me.state.wizard || {}).asked ? '<div class="wiz-ask"><span class="wz-ico">🧙</span><div class="grow"><b>Want to be a Quest Wizard?</b><span>You finished this quest. Ask your teacher, and help classmates who get stuck on it.</span></div><button class="btn" data-act="wizard" data-on="1">Ask my teacher</button></div>' : '') +
          rateBox(id) + '<div class="p-nav center"><a class="btn primary big" href="#/map">Back to the map <svg class="i"><use href="#i-arrow-right"/></svg></a></div>';
      } else if (status === 'submitted') {
        h += rateBox(id);
        h += '<div class="p-celebrate"><svg class="i"><use href="#i-send"/></svg></div><h2 class="p-h center say">Turned in!</h2><p class="p-big center say">Your teacher will check it soon.' + (S.cls.moveOn !== false ? ' You can start your next quest while you wait.' : ' Your next quest opens when it is approved.') + '</p><div class="p-nav center"><a class="btn primary big" href="#/map">Back to the map <svg class="i"><use href="#i-arrow-right"/></svg></a></div>';
      } else if (readOnly) {
        h += '<h2 class="p-h">Turn it in</h2><p class="p-big">You can turn this in once the quest is open.</p><div class="p-nav">' + backBtn + '<span></span></div>';
      } else if (stepsLeft || quizLeft) {
        h += '<h2 class="p-h say">Almost there!</h2><p class="p-big say">Finish ' + (stepsLeft ? stepsLeft + ' more step' + (stepsLeft > 1 ? 's' : '') : '') + (stepsLeft && quizLeft ? ' and ' : '') + (quizLeft ? quizLeft + ' quick check' + (quizLeft > 1 ? 's' : '') : '') + ' first.</p>' +
          '<div class="p-nav">' + backBtn + '<button class="btn primary big" data-act="card" data-node="' + id + '" data-to="' + firstOpenCard(id) + '">Show me <svg class="i"><use href="#i-arrow-right"/></svg></button></div>';
      } else {
        h += '<div class="lockzone"><div class="p-kicker">Last step!</div><h2 class="p-h say"><svg class="i"><use href="#i-send"/></svg> ' + (status === 'returned' ? 'Fix it and turn it in again' : 'Name it, share it, turn it in') + '</h2>' +
          (status === 'returned' ? '<div class="rv-fb"><b>Your teacher says:</b><p class="say">' + esc(ns.feedback || 'Something needs fixing. Check the checklist.') + '</p>' + (ns.link ? '<a class="btn small" href="' + esc(ns.link) + '" target="scratchwin" rel="noopener"><svg class="i"><use href="#i-external"/></svg> Open my project</a>' : '') + '</div>' : '') +
          turninWhich(id, ns) + shareHow() +
          (function () { var ws = Ls.steps.filter(function (x) { return x.wrap; })[0]; return ws ? '<details class="p-more"><summary><svg class="i"><use href="#i-book"/></svg> Tell me more</summary><div class="p-text say">' + ws.text + '</div></details>' : ''; })() +
          ((tested(ns) ? Ls.testOut.spec : Ls.checklist) ? '<div class="checklist"><b class="say">Check your project has:</b>' + (tested(ns) ? Ls.testOut.spec : simple() ? Ls.checklist.slice(0, SIMPLE_MAX) : Ls.checklist).map(function (x, j) { return '<label class="check small-check"><input type="checkbox" data-need="checklist"' + (ns.link ? ' checked' : '') + '><span class="box"></span><span class="say">' + esc(x) + '</span></label>'; }).join('') + '</div>' : '') +
          '<p class="p-text say">' + esc(Ls.submit) + '</p>' +
          '<form data-form="submit" data-node="' + id + '"><label class="link-box"><span class="link-tag">👇 Paste your link here</span>Paste your Scratch link ' + (S.cls.requireLink || tested(ns) ? '' : '<span class="muted">(or just show your teacher)</span>') + '<input name="link" type="url" placeholder="https://scratch.mit.edu/projects/…" value="' + esc(ns.link || '') + '"' + (S.cls.requireLink || tested(ns) ? ' data-need="paste your Scratch link"' : '') + '></label>' +
          (simple() ? '' : '<label>One thing you\'re proud of <span class="muted">(optional)</span><input name="reflection" maxlength="300" value="' + esc(ns.reflection || '') + '"></label>') +
          '<p class="lock-note" hidden></p><div class="p-nav">' + backBtn + '<button class="btn primary big" data-lock-btn>' + (status === 'returned' ? 'Turn in again' : 'Turn it in!') + ' <small>+' + R.XP.lesson + ' XP</small></button></div></form></div>' + rateBox(id);
      }
    }
    h += '</section></div>';
    return h;
  }
  // ---- read aloud (built into Chrome/ChromeOS, works offline, no account needed)
  var speech = window.speechSynthesis || null;
  function selectText(el) { var r = document.createRange(); r.selectNodeContents(el); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); toast('Text selected. Press Ctrl+C to copy.'); }
  function stopSpeaking() {
    if (!speech) return;
    try { speech.cancel(); } catch (e) { }
    document.querySelectorAll('.say-btn.on').forEach(function (b) { b.classList.remove('on'); b.querySelector('span').textContent = 'Read to me'; });
  }
  function pickVoice() {
    var vs = speech.getVoices() || [];
    return vs.filter(function (v) { return /en-US/i.test(v.lang) && /Google|Samantha|Aria|Jenny|Natural/i.test(v.name); })[0] ||
      vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
  }
  function speakCard(btn) {
    if (!speech || typeof SpeechSynthesisUtterance === 'undefined') { toast('<svg class="i"><use href="#i-volume"/></svg> Read-aloud isn\'t available in this browser. Try Chrome.'); return; }
    if (btn.classList.contains('on')) { stopSpeaking(); return; }
    stopSpeaking();
    var card = btn.closest('.pcard');
    var parts = [];
    card.querySelectorAll('.say').forEach(function (el) {
      var d = el.closest('details');
      if (d && !d.open) return; // skip folded-away text (closed "Tell me more", hints)
      parts.push(el.textContent);
    });
    var ch = card.querySelectorAll('.choice');
    if (ch.length && !card.querySelector('.quiz.right')) parts.push('Your choices are: ' + Array.prototype.map.call(ch, function (b) { return b.textContent; }).join('. Or, '));
    var text = parts.join('. ').replace(/[✅📨📖💡🎯🔥⚡]/gu, '').replace(/→|➜/g, ', then ').replace(/[\[\]()]/g, '').replace(/\s+/g, ' ').replace(/\.\s*\./g, '.');
    var u = new SpeechSynthesisUtterance(text);
    u.rate = ({ slow: 0.72, fast: 1.15 })[disp().speak] || 0.92; u.pitch = 1.05; u.lang = 'en-US';
    var v = pickVoice();
    if (SQ_I18N.lang() === 'pt') { u.lang = 'pt-BR'; v = (speech.getVoices() || []).filter(function (x) { return /^pt/i.test(x.lang); }).sort(function (a, b) { return /BR/i.test(b.lang) - /BR/i.test(a.lang); })[0] || null; }
    if (v) u.voice = v;
    u.onend = u.onerror = function () { btn.classList.remove('on'); btn.querySelector('span').textContent = 'Read to me'; };
    btn.classList.add('on'); btn.querySelector('span').textContent = 'Stop';
    speech.speak(u);
  }
  if (speech && speech.onvoiceschanged !== undefined) speech.onvoiceschanged = function () { };

  function splitHelp() {
    modal('<h2><svg class="i"><use href="#i-columns"/></svg> Scratch + Quest, side by side</h2><div class="split-pic"><div class="sp-l"><svg class="i"><use href="#i-external"/></svg> Scratch</div><div class="sp-r"><svg class="i"><use href="#i-compass"/></svg> Quest</div></div>' +
      '<ol class="split-steps"><li>Click <b><svg class="i"><use href="#i-external"/></svg> Scratch <svg class="i"><use href="#i-external"/></svg></b> to open Scratch.</li><li>In Scratch, press <kbd>Alt</kbd> + <kbd>[</kbd> to snap it <b>left</b>.</li><li>Come back here and press <kbd>Alt</kbd> + <kbd>]</kbd> to snap this <b>right</b>.</li></ol>' +
      '<p class="muted small">Not on a Chromebook? Windows: <kbd>⊞ Win</kbd> + <kbd><svg class="i"><use href="#i-arrow-left"/></svg></kbd> / <kbd><svg class="i"><use href="#i-arrow-right"/></svg></kbd>. Mac: drag the windows side by side.</p><div class="row center"><button class="btn primary" data-act="close-modal">Got it!</button></div>');
  }
  function wordsModal(id) {
    var Ls = L[id];
    modal('<h2><svg class="i"><use href="#i-book"/></svg> Word bank</h2><p class="muted small">Tap a word to see what it means.</p><div class="wordlist">' + (Ls.vocab || []).map(function (v) {
      return '<details class="word"><summary>' + (v.icon ? '<span class="w-ico">' + esc(v.icon) + '</span> ' : '') + esc(v.term) + '</summary><p>' + esc(v.def) + '</p></details>';
    }).join('') + '</div>');
  }

  // ------------------------------------------------------------ avatar editor
  // ------------------------------------------------------------ Character Studio (avatar builder + shop)
  var AV_TABS = [['Looks', [['hair', 'Hair'], ['eyes', 'Eyes'], ['mouth', 'Mouth'], ['outfit', 'Outfit'], ['hat', 'Hats'], ['extra', 'Glasses & more']]],
    ['Bling', [['aura', 'Auras'], ['effect', 'Sparkles'], ['pet', 'Pets'], ['bg', 'Backgrounds'], ['frame', 'Frames'], ['title', 'Titles']]]];
  var AV_COLOR_FOR = { hair: 'hairColor', outfit: 'outfitColor', bg: 'bgColor' };
  function coinTag(n, cls) { return '<span class="coin-tag ' + (cls || '') + '"><span class="coin" aria-hidden="true"></span>' + fmtN(n) + '</span>'; }
  function shopOn() { return !(S.cls && S.cls.shop === false); }
  function itemState(cat, item, p, d) {
    var ok = A.isUnlocked(item.unlock, p);
    var forSale = item.unlock && item.unlock.price;
    return { ok: ok, forSale: forSale && !ok, equipped: d[cat] === item.id, price: forSale ? item.unlock.price : 0, key: forSale ? item.unlock.key : null };
  }
  // items in the draft that the student hasn't bought yet
  function unpaid(d, p) {
    var out = [];
    Object.keys(A.CATALOG).forEach(function (cat) {
      var it = A.itemOf(cat, d[cat]);
      if (it && it.unlock && it.unlock.price && !A.isUnlocked(it.unlock, p)) out.push({ cat: cat, item: it });
    });
    return out;
  }
  function collectionCount(p) {
    var have = 0, total = 0;
    Object.keys(A.CATALOG).forEach(function (cat) { A.CATALOG[cat].forEach(function (i) { if (i.id === 'none') return; total++; if (A.isUnlocked(i.unlock, p)) have++; }); });
    return { have: have, total: total };
  }
  function goalCard(p, compact) {
    if (!p.goal || !shopOn()) return '';
    var parts = p.goal.split(':'), it = A.itemOf(parts[0], parts[1]);
    if (!it) return '';
    var price = it.unlock.price, pct = Math.min(100, Math.round(Math.max(0, p.coins) / price * 100));
    var prev = Object.assign({}, S.me.state.avatar); prev[parts[0]] = parts[1];
    return '<div class="card goal-card r-' + it.rarity + '">' + (compact ? '' : '') +
      '<div class="goal-row"><div class="goal-av">' + (parts[0] === 'title' ? '<span class="title-prev sm">' + esc(it.name) + '</span>' : A.svg(prev, 56)) + '</div>' +
      '<div class="grow"><div class="eyebrow">Saving up for</div><b>' + esc(it.name) + '</b> <span class="rar-chip r-' + it.rarity + '">' + A.RARITY[it.rarity].name + '</span>' +
      '<div class="xpbar coinbar"><i style="width:' + pct + '%"></i></div><div class="small">' + coinTag(Math.max(0, p.coins)) + ' of ' + fmtN(price) + (p.coins >= price ? ' · <b>You can buy it!</b>' : ' · ' + fmtN(price - p.coins) + ' to go') + '</div></div></div>' +
      (compact ? '<a class="btn small" href="#/avatar">Open the studio</a>' : '') + '</div>';
  }
  function viewAvatar() {
    var p = prof();
    if (!S.avatarDraft) S.avatarDraft = JSON.parse(JSON.stringify(Object.assign({}, A.DEFAULT, S.me.state.avatar || {})));
    var d = S.avatarDraft, tab = S.avatarTab || 'hair';
    var col = collectionCount(p), owe = unpaid(d, p), title = A.titleText(d);
    var h = '<div class="studio"><section class="card studio-stage">' +
      '<div class="stage-top"><h1>' + (S.me.state.avatarSet ? 'Character Studio' : 'Create your hero!') + '</h1>' + (shopOn() ? '<div class="coin-pill" title="Coins: earn 1 for every 5 XP">' + coinTag(Math.max(0, p.coins), 'big') + '<small>coins</small></div>' : '') + '</div>' +
      '<div class="pedestal' + (S.studioBurst ? ' burst' : '') + '"><div class="spot"></div>' +
      '<i class="tw t1"></i><i class="tw t2"></i><i class="tw t3"></i><i class="tw t4"></i><i class="tw t5"></i>' +
      '<div class="stage-av">' + A.svg(d, 230, { title: 'Your character' }) + '</div><div class="plinth"></div></div>' +
      '<div class="nameplate"><b class="notr">' + esc(S.me.name) + '</b>' + (title ? '<span class="np-title">' + esc(title) + '</span>' : '') + '<span class="np-lv">Level ' + p.level + ' · ' + esc(p.rank) + '</span></div>';
    if (owe.length) {
      var cost = owe.reduce(function (a, x) { return a + x.item.unlock.price; }, 0);
      h += '<div class="tryon"><b>Trying on:</b> ' + owe.map(function (x) { return esc(x.item.name); }).join(', ') + ' (' + coinTag(cost) + ')' +
        '<div class="row center">' + (owe.length === 1 ? (p.coins >= cost ? '<button class="btn primary" data-act="av-buy" data-cat="' + owe[0].cat + '" data-id="' + owe[0].item.id + '">Buy for ' + coinTag(cost) + '</button>' : '<button class="btn" data-act="av-goal" data-key="' + owe[0].item.unlock.key + '">Save up for it</button>') : '') +
        '<button class="btn ghost" data-act="av-undo-try">Take ' + (owe.length > 1 ? 'them' : 'it') + ' off</button></div></div>';
    }
    h += '<div class="row center"><button class="btn" data-act="av-random"><svg class="i"><use href="#i-dice"/></svg> Surprise me</button><button class="btn primary big" data-act="av-save"><svg class="i"><use href="#i-save"/></svg> Save my look</button></div>' +
      '<div class="collect"><div class="row between small"><b>Collection</b><span>' + col.have + ' / ' + col.total + ' items</span></div><div class="xpbar"><i style="width:' + Math.round(col.have / col.total * 100) + '%"></i></div></div>' +
      '<div class="row center small muted"><button class="linklike" data-act="sound-toggle">' + (SQ_SOUND.muted() ? 'Sound is off: turn it on' : 'Sound is on: turn it off') + '</button></div>' +
      goalCard(p) + '<a class="arc-promo" href="#/arcade"><svg class="i"><use href="#i-gamepad"/></svg><span><b>Block Rush arcade</b><small>Power-ups, tickets and the class leaderboard</small></span><svg class="i"><use href="#i-arrow-right"/></svg></a></section>';
    // ---- the shop / wardrobe
    h += '<section class="card studio-shop"><div class="studio-tabs">' + AV_TABS.map(function (g) {
      return '<div class="tab-group"><span class="tg-label">' + g[0] + '</span>' + g[1].map(function (t) {
        var items = A.CATALOG[t[0]].filter(function (i) { return i.id !== 'none' && (shopOn() || !(i.unlock && i.unlock.price)); });
        var have = items.filter(function (i) { return A.isUnlocked(i.unlock, p); }).length;
        return '<button class="' + (t[0] === tab ? 'on' : '') + '" data-act="av-tab" data-tab="' + t[0] + '">' + t[1] + ' <small>' + have + '/' + items.length + '</small></button>';
      }).join('') + '</div>';
    }).join('') + '</div>';
    if (tab === 'hair' || tab === 'eyes' || tab === 'mouth') {
      h += '<div class="av-sub">Skin</div><div class="swatches">' + A.COLORS.skin.slice(0, 8).map(function (c) { return swatch('skin', c, d.skin === c, true); }).join('') + '</div>';
      h += '<div class="av-sub">Fantasy skin</div><div class="swatches">' + A.COLORS.skin.slice(8).map(function (c) { return swatch('skin', c, d.skin === c, true); }).join('') + '</div>';
    }
    var colorKey = AV_COLOR_FOR[tab];
    if (colorKey) h += '<div class="av-sub">' + ({ hairColor: 'Hair color', outfitColor: 'Outfit color', bgColor: 'Background color' })[colorKey] + '</div><div class="swatches">' + A.COLORS[colorKey].map(function (c) {
      return swatch(colorKey, c, d[colorKey] === c, A.isUnlocked(A.COLOR_UNLOCK[c], p));
    }).join('') + '</div>';
    if (tab === 'outfit' && A.NUMBERED[d.outfit]) h += '<div class="av-sub">Jersey number</div><input class="av-num" type="number" min="0" max="99" inputmode="numeric" aria-label="Jersey number, 0 to 99" value="' + esc(d.num == null ? '' : d.num) + '" placeholder="0 to 99">';
    h += '<div class="av-sub">' + (tab === 'title' ? 'Titles show under your name' : 'Style') + '</div><div class="item-grid">';
    A.CATALOG[tab].forEach(function (item) {
      if (!shopOn() && item.unlock && item.unlock.price) return;
      var st = itemState(tab, item, p, d), test = Object.assign({}, d); test[tab] = item.id;
      var status = st.equipped ? (st.forSale ? '<span class="st-try">Trying on</span>' : '<span class="st-on"><svg class="i"><use href="#i-check"/></svg> Wearing</span>')
        : st.ok ? (item.unlock && item.unlock.price ? '<span class="st-own">Owned</span>' : '<span class="st-free">Free</span>')
        : st.forSale ? coinTag(st.price, p.coins >= st.price ? 'can' : 'cant')
        : '<span class="st-lock"><svg class="i"><use href="#i-lock"/></svg> ' + esc(A.unlockText(item.unlock)) + '</span>';
      var goal = st.forSale && p.goal === st.key;
      h += '<button class="item r-' + item.rarity + (st.equipped ? ' on' : '') + (!st.ok && !st.forSale ? ' locked' : '') + (st.forSale ? ' sale' : '') + '" data-act="av-pick" data-cat="' + tab + '" data-id="' + item.id + '"' +
        ' title="' + esc(item.name + (st.ok ? '' : ' (' + A.unlockText(item.unlock) + ')')) + '">' +
        (item.rarity !== 'common' ? '<span class="rar-chip r-' + item.rarity + '">' + A.RARITY[item.rarity].name + '</span>' : '') +
        (goal ? '<span class="goal-flag">Goal</span>' : '') +
        (tab === 'title' ? '<span class="title-prev">' + esc(item.id === 'none' ? 'No title' : item.name) + '</span>' : A.svg(test, 86)) +
        '<span class="item-name">' + esc(item.name) + '</span>' + status + '</button>';
    });
    return h + '</div></section></div>';
  }
  function swatch(key, c, on, ok) {
    var bg = c === 'neon' ? 'linear-gradient(135deg,#ff3cac,#784ba0,#2b86c5)' : c;
    return '<button class="sw' + (on ? ' on' : '') + (ok ? '' : ' locked') + '" style="background:' + bg + '" data-act="av-color" data-key="' + key + '" data-c="' + c + '" title="' + (ok ? c : esc(A.unlockText(A.COLOR_UNLOCK[c]))) + '" aria-label="color ' + c + '">' + (ok ? '' : '<svg class="i"><use href="#i-lock"/></svg>') + '</button>';
  }
  // ------------------------------------------------------------ pacing timer and idle nudges
  setInterval(function () {
    document.querySelectorAll('[data-ready-at]').forEach(function (b) {
      var left = Math.ceil((+b.getAttribute('data-ready-at') - Date.now()) / 1000), sm = b.querySelector('small');
      if (left > 0) { if (sm) sm.textContent = 'ready in ' + left + 's'; return; }
      b.removeAttribute('data-ready-at'); b.removeAttribute('data-why');
      if (sm) sm.textContent = sm.getAttribute('data-label');
      var zone = b.closest('.lockzone');
      if (zone) { lockUpdate(zone); return; } // still needs its box ticked
      b.removeAttribute('aria-disabled'); b.classList.remove('locked');
      b.classList.add('ready-pop'); SQ_SOUND.play('ready');
    });
    nudgeTick();
  }, 1000);
  // Nudges: when a student has not clicked, typed or scrolled for a while, the next thing to do
  // pulses and a small tip points at it. Work steps wait much longer (students are building in Scratch).
  S.lastAct = Date.now();
  function nudgeClear() {
    document.querySelectorAll('.nudge').forEach(function (e) { e.classList.remove('nudge'); });
    var tip = document.getElementById('nudge-tip'); if (tip) tip.remove();
    S.nudged = false;
  }
  function nudgeReset() { S.lastAct = Date.now(); if (S.nudged) nudgeClear(); }
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) { document.addEventListener(ev, nudgeReset, { passive: true, capture: true }); });
  var lastMove = 0;
  document.addEventListener('pointermove', function () { var n = Date.now(); if (n - lastMove > 1500) { lastMove = n; nudgeReset(); } }, { passive: true });
  function nudgeTarget() {
    var r = route();
    if (!S.me || r[0] === 't' || S.arcRun || document.querySelector('.modal-wrap, .fx-wrap')) return null;
    if (r[0] === 'quest') {
      var card = document.querySelector('.pcard'); if (!card) return null;
      var need = [].filter.call(card.querySelectorAll('.lockzone [data-need]'), function (el) { return el.type === 'checkbox' ? !el.checked : !String(el.value || '').trim(); })[0];
      if (need && need.closest('.step-zone')) return { el: need.closest('label'), text: 'Finished this step in Scratch? Tick the box, then tap I did it!', work: true, alt: card.querySelector('.p-more.hint summary') || document.querySelector('.help-btn') };
      if (need) return need.type === 'checkbox' ? { el: need.closest('label'), text: 'Check your project, then tick each box.' } : { el: need, text: 'Paste your Scratch project link here.' };
      var ch = card.querySelector('.quiz:not(.right):not(.cooling) .choices'); if (ch) return { el: ch, text: 'Pick the answer you think is right.' };
      var did = card.querySelector('[data-act="did-step"]');
      if (did) return did.getAttribute('aria-disabled') ? null : { el: did, text: 'Finished this step in Scratch? Tap I did it!', work: true, alt: card.querySelector('.p-more.hint summary') || document.querySelector('.help-btn') };
      if (card.querySelector('[data-act="did-chal"]')) return { el: card.querySelector('.p-nav .row') || card.querySelector('[data-act="did-chal"]'), text: 'Try the challenge, or tap Skip to move on.', work: true };
      var b = card.querySelector('.p-nav .btn.primary:not(.locked)') || card.querySelector('.p-nav .btn.big:not(.locked)');
      return b ? { el: b, text: 'Tap here to keep going.' } : null;
    }
    if (r[0] === 'avatar') { var sv = document.querySelector('[data-act="av-save"]'); return sv && !S.me.state.avatarSet ? { el: sv, text: 'Happy with your character? Tap Save my look.' } : null; }
    if (r[0] === 'map' || r[0] === '') { var go2 = document.querySelector('main a.btn.primary[href^="#/quest/"]'); return go2 ? { el: go2, text: 'Your next quest is ready. Tap here to open it.' } : null; }
    return null;
  }
  function nudgeShow(el, text) {
    nudgeClear();
    var r0 = el.getBoundingClientRect();
    if (r0.top < 70 || r0.bottom > innerHeight - 10) el.scrollIntoView({ block: 'center', behavior: document.documentElement.classList.contains('rm') ? 'auto' : 'smooth' });
    el.classList.add('nudge');
    var tip = document.createElement('div'); tip.id = 'nudge-tip'; tip.setAttribute('role', 'status'); tip.textContent = text;
    document.body.appendChild(tip);
    var place = function () {
      if (!el.isConnected || !tip.isConnected) return;
      var r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight, above = r.top > th + 24;
      tip.style.left = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + 'px';
      tip.style.top = (above ? r.top - th - 12 : r.bottom + 12) + 'px';
      tip.classList.toggle('below', !above);
      tip.style.setProperty('--ax', Math.max(14, Math.min(tw - 14, r.left + r.width / 2 - parseFloat(tip.style.left))) + 'px');
    };
    place(); setTimeout(place, 450);
    SQ_SOUND.play('pop');
  }
  function nudgeTick() {
    var sec = (S.cls && S.cls.nudgeSec) || 0;
    if (!sec || document.hidden || !S.boot) return;
    var tg = nudgeTarget();
    if (!tg) { if (S.nudged) nudgeClear(); return; }
    var idle = (Date.now() - S.lastAct) / 1000, delay = tg.work ? Math.max(120, sec * 4) : sec;
    if (idle >= delay && !S.nudged) { nudgeShow(tg.el, tg.text); S.nudged = 'next'; }
    else if (tg.work && tg.alt && idle >= delay * 2 && S.nudged === 'next') { nudgeShow(tg.alt, 'Stuck? Open the hint, or tap I’m stuck to ask for help.'); S.nudged = 'help'; }
  }

  // ------------------------------------------------------------ help requests, feedback, locked buttons
  var FB_REASONS = [['unclear', '😵', 'The instructions were unclear'], ['broken', '🐞', 'My code didn’t work'], ['hard', '🧗', 'Too hard'], ['easy', '😴', 'Too easy'], ['other', '💬', 'Something else']];
  var FACES = ['😣', '😕', '😐', '🙂', '🤩'], FACE_WORDS = ['Not fun', 'Meh', 'OK', 'Good', 'Awesome'];
  function fbFor(id) { return ((S.me && S.me.state.fb) || {})[id] || {}; }
  function confBtn(id, kind, i) {
    var has = (fbFor(id).flags || {})[kind + ':' + i];
    return '<button class="conf-btn' + (has ? ' has' : '') + '" data-act="confusing" data-node="' + id + '" data-kind="' + kind + '" data-idx="' + i + '">' +
      (has ? '<svg class="i"><use href="#i-check"/></svg> You flagged this. Thanks!' : '🤔 Confusing?') + '</button>';
  }
  function rateBox(id) {
    var fb = fbFor(id);
    return '<form class="rate-box" data-form="rate" data-node="' + id + '"><div class="row between"><b>Rate this quest</b>' + (fb.rating ? '<span class="muted small">You can change it</span>' : '<span class="chip gold">+' + R.XP.rate + ' XP</span>') + '</div>' +
      '<div class="faces" role="radiogroup" aria-label="Rating">' + FACES.map(function (f, i) {
        return '<label class="face"><input type="radio" name="rating" value="' + (i + 1) + '"' + (fb.rating === i + 1 ? ' checked' : '') + '><span>' + f + '</span><small>' + FACE_WORDS[i] + '</small></label>';
      }).join('') + '</div>' +
      '<label>What was the hardest part? <span class="muted">(optional)</span><input name="hardest" maxlength="200" value="' + esc(fb.hardest || '') + '"></label>' +
      '<label>What would make this quest better? <span class="muted">(optional)</span><input name="change" maxlength="200" value="' + esc(fb.change || '') + '"></label>' +
      '<button class="btn">' + (fb.rating ? 'Update my rating' : 'Send my rating') + '</button></form>';
  }
  function helpWhere(c) { return c.type === 'step' ? c.i : (c.type === 'quiz' || c.type === 'turnin' || c.type === 'challenge') ? c.type : null; }
  function helpBanner() {
    if (!(S.help && S.help.open)) return '';
    var wz = S.help.wz || [];
    return '<div class="banner helpwait" role="status"><span class="hand">✋</span> <span class="grow"><b>Help is on the way!</b> ' +
      (wz.length ? 'While you wait, ask a Quest Wizard 🧙 who finished this quest: <b class="notr">' + wz.map(function (w) { return esc(w.name); }).join(', ') + '</b>.' : 'Keep trying while you wait…') + '</span>' +
      '<span class="row">' + wz.map(function (w) { return '<button class="btn small" data-act="thank-wizard" data-who="' + w.id + '"><span class="notr">' + esc(w.name) + '</span> helped me 🧙</button>'; }).join('') +
      '<button class="btn small" data-act="cancel-help">I figured it out 👍</button></span></div>';
  }
  function wizOn() { var z = S.me && S.me.state.wizard; return !!(z && z.on); }
  function tested(ns) { return !!(ns && ns.test && ns.test.pass); }
  // "Already know this? Prove it": the door to testing out of a starter quest
  function testOutBox(id, Ls, ns, closed) {
    if (!Ls.testOut || S.cls.testOut === false) return '';
    if (tested(ns)) return '<div class="test-box got"><span class="tb-ico">🎓</span><div class="grow"><b>You tested out of the steps!</b><span>You still owe a project. Build the proof project below and turn it in.</span></div></div>';
    if (ns.test) return '<div class="test-box"><span class="tb-ico">💪</span><div class="grow"><b>You tried the test: ' + ns.test.score + ' of ' + Ls.testOut.quiz.length + '.</b><span>This quest has something new for you. Work through the steps.</span></div></div>';
    if (closed) return '';
    return '<div class="test-box"><span class="tb-ico">🎓</span><div class="grow"><b>Already know this?</b><span>Pass a 5-question test to skip the steps. You still build and turn in a project to prove it.</span></div><button class="btn" data-act="test-out" data-node="' + id + '">Prove it</button></div>';
  }
  function testOutModal(id) {
    var T = L[id].testOut;
    modal('<h2>🎓 Prove it: ' + esc(L[id].title) + '</h2><p>Get <b>' + (T.quiz.length - 1) + ' of ' + T.quiz.length + '</b> right and you skip the steps. Then you build this and turn it in:</p><div class="p-goal"><p>' + esc(T.goal) + '</p></div>' +
      '<p class="muted small">You get one try. If you miss, nothing is lost: you do the quest the normal way.</p>' +
      '<form data-form="test-out" data-node="' + id + '" class="stack test-form">' + T.quiz.map(function (q, i) {
        return '<fieldset class="tq"><legend>' + (i + 1) + '. ' + esc(q.q) + '</legend>' + (q.blocks ? '<pre class="blocks">' + esc(q.blocks) + '</pre>' : '') +
          q.choices.map(function (ch, ci) { return '<label class="tq-c"><input type="radio" name="q' + i + '" value="' + ci + '"><span>' + esc(ch) + '</span></label>'; }).join('') + '</fieldset>';
      }).join('') + '<button class="btn primary big">Check my answers</button></form>', 'wide');
    renderBlocks();
  }
  function wizardCard() {
    if (!S.me || S.cls.wizards === false) return '';
    var z = S.me.state.wizard || {}, can = prof().doneCount > 0;
    var right = z.on ? '<span class="chip gold">🧙 You are a Quest Wizard</span>'
      : z.asked ? '<span class="chip">Asked. Your teacher will decide.</span> <button class="btn small ghost" data-act="wizard" data-on="0">Cancel</button>'
      : can ? '<button class="btn" data-act="wizard" data-on="1">Ask to be a Quest Wizard</button>' : '<span class="muted small">Finish a quest to ask.</span>';
    return '<div class="card wiz-card"><span class="wz-ico">🧙</span><div class="grow"><b>Quest Wizards</b>' +
      '<p>Your teacher picks Quest Wizards to help classmates who are stuck on a quest the Wizard already finished. Give hints and ask questions. Never take the mouse! When your teacher sees you helped, you earn <b>+' + R.XP.wizard + ' XP</b>.</p>' +
      (z.helped ? '<p class="small"><b>' + z.helped + '</b> help' + (z.helped > 1 ? 's' : '') + ' awarded so far.</p>' : '') + '</div>' + right + '</div>';
  }
  // Teacher Dashboard: Wizard requests and helps waiting for the teacher
  function tWizardCard(ss) {
    var asks = ss.filter(function (s) { var z = s.state.wizard; return z && z.asked && !z.on; });
    var credits = [];
    ss.forEach(function (s) { ((s.state.wizard || {}).pending || []).forEach(function (x) { credits.push({ s: s, x: x }); }); });
    var wiz = ss.filter(function (s) { return s.state.wizard && s.state.wizard.on; });
    if (!asks.length && !credits.length && !wiz.length) return '';
    var h = '<div class="card wiz-t"><h2>🧙 Quest Wizards</h2>';
    if (asks.length) h += '<p class="small"><b>Asked to be a Wizard</b></p><ul class="wiz-list">' + asks.map(function (s) {
      return '<li><b>' + esc(s.name) + '</b> <span class="muted small">' + s.profile.doneCount + ' quests done</span><span class="row"><button class="btn small primary" data-act="wiz-set" data-email="' + esc(s.email) + '" data-on="1">Make Wizard</button><button class="btn small ghost" data-act="wiz-set" data-email="' + esc(s.email) + '" data-on="0">Not now</button></span></li>';
    }).join('') + '</ul>';
    if (credits.length) h += '<p class="small"><b>Helps to award</b> (a classmate tapped “helped me”)</p><ul class="wiz-list">' + credits.map(function (c) {
      return '<li><span><b>' + esc(c.s.name) + '</b> helped ' + esc(c.x.by || 'a classmate') + (c.x.node ? ' on <i>' + esc(title(c.x.node)) + '</i>' : '') + ' <span class="muted small">' + ago(c.x.at) + '</span></span><span class="row"><button class="btn small primary" data-act="wiz-credit" data-email="' + esc(c.s.email) + '" data-id="' + c.x.id + '" data-award="1">Award +' + R.XP.wizard + ' XP</button><button class="btn small ghost" data-act="wiz-credit" data-email="' + esc(c.s.email) + '" data-id="' + c.x.id + '" data-award="0">Dismiss</button></span></li>';
    }).join('') + '</ul>';
    if (wiz.length) h += '<p class="small muted">Wizards now: ' + wiz.map(function (s) { return esc(s.name); }).join(', ') + '. Make or remove a Wizard on a student’s page.</p>';
    return h + '</div>';
  }

  function helpLoadMine() {
    if (document.hidden) return;
    API.call('myHelp', {}).then(function (res) {
      var was = S.help && S.help.open;
      S.help = res.help;
      if (was && !res.help.open) toast('<span class="t-ico">✋</span><div><b>Your teacher marked your help request as done.</b></div>');
      if (was !== res.help.open && route()[0] === 'quest') { S.keepScroll = true; var y = window.scrollY; render(); window.scrollTo(0, y); }
    }).catch(function () { });
  }
  function agoShort(t, nowT) { var m = Math.max(0, Math.round(((nowT || Date.now()) - t) / 60000)); return m < 1 ? 'just now' : m + ' min ago'; }
  function helpListHTML(list, classId, nowT) {
    return '<ul class="help-list">' + list.map(function (h) {
      return '<li>' + avatarImgTag(h.avatar, 'hl-av') + '<div class="grow"><b>' + esc(h.name) + '</b> <span class="muted small">' + agoShort(h.at, nowT) + '</span><div class="small">' + esc(h.where) + '</div>' +
        (h.note ? '<div class="hl-note">“' + esc(h.note) + '”</div>' : '') + (h.wz && h.wz.length ? '<div class="small muted">🧙 Wizards who can help: ' + esc(h.wz.map(function (w) { return w.name; }).join(', ')) + '</div>' : '') + '</div><button class="btn small primary" data-act="help-done" data-who="' + h.who + '" data-class="' + classId + '"><svg class="i"><use href="#i-check"/></svg> Helped</button></li>';
    }).join('') + '</ul>';
  }
  // Teacher Dashboard: the "needs help" card, refreshed every 10 seconds while the Dashboard is open
  function tHelpStart() {
    if (S.tHelpTimer) clearInterval(S.tHelpTimer);
    var tick = function () {
      if (document.hidden) return;
      var box = document.getElementById('t-helpbox'), c = tc();
      if (!box || !c) { clearInterval(S.tHelpTimer); S.tHelpTimer = null; return; }
      API.call('helpList', { classId: c.id }).then(function (res) { tHelpPaint(res, c.id); }).catch(function () { });
    };
    tick(); S.tHelpTimer = setInterval(tick, 15000);
  }
  function helpKeep(list) { var g = S.helpGone || {}, n = Date.now(); return list.filter(function (h) { return !(g[h.who] && n - g[h.who] < 20000 && h.at < g[h.who]); }); }
  function tHelpPaint(res, classId) {
    res.list = helpKeep(res.list); S.tHelpLast = res;
    var box = document.getElementById('t-helpbox'); if (!box) return;
    var seen = S.tHelpSeen || (S.tHelpSeen = {}), fresh = res.list.filter(function (h) { return !seen[h.who + h.at]; });
    if (S.tHelpLoaded && fresh.length) SQ_SOUND.play('doorbell');
    res.list.forEach(function (h) { seen[h.who + h.at] = 1; }); S.tHelpLoaded = true;
    box.innerHTML = res.list.length ? '<div class="card needhelp"><h2><span class="hand">✋</span> ' + res.list.length + ' need' + (res.list.length === 1 ? 's' : '') + ' help</h2>' + helpListHTML(res.list, classId, res.serverNow) + '</div>' : '';
  }

  // Locked buttons: grey but still clickable, so a click can explain what's missing.
  function lockUpdate(zone, quiet) {
    var btn = zone.querySelector('[data-lock-btn]'); if (!btn) return;
    var missing = [].filter.call(zone.querySelectorAll('[data-need]'), function (el) { return el.type === 'checkbox' ? !el.checked : !String(el.value || '').trim(); });
    var note = zone.querySelector('.lock-note');
    if (missing.length) {
      btn.classList.add('locked'); btn.setAttribute('aria-disabled', 'true');
      var boxes = missing.filter(function (el) { return el.type === 'checkbox'; }).length, other = missing.filter(function (el) { return el.type !== 'checkbox'; });
      var bits = [], named = missing.filter(function (el) { return el.type === 'checkbox' && el.getAttribute('data-need') !== 'checklist'; });
      boxes -= named.length;
      if (boxes) bits.push('tick ' + boxes + ' more checklist item' + (boxes > 1 ? 's' : ''));
      named.concat(other).forEach(function (el) { bits.push(el.getAttribute('data-need')); });
      if (note) { note.hidden = false; note.textContent = 'To go on: ' + bits.join(', ') + '.'; }
    } else if (btn.hasAttribute('data-ready-at')) {
      if (note) note.hidden = true; // everything is ticked; the step timer is still counting down
    } else if (btn.classList.contains('locked')) {
      btn.classList.remove('locked'); btn.removeAttribute('aria-disabled');
      if (note) note.hidden = true;
      if (!quiet) { btn.classList.remove('ready-pop'); void btn.offsetWidth; btn.classList.add('ready-pop'); SQ_SOUND.play('ready'); }
    }
  }
  function lockedClick(btn) {
    SQ_SOUND.play('buzz');
    btn.classList.remove('shake-red'); void btn.offsetWidth; btn.classList.add('shake-red');
    var zone = btn.closest('.lockzone');
    if (zone) {
      var note = zone.querySelector('.lock-note'); if (note) { note.classList.remove('flash-red'); void note.offsetWidth; note.classList.add('flash-red'); }
      var missing = [].filter.call(zone.querySelectorAll('[data-need]'), function (el) { return el.type === 'checkbox' ? !el.checked : !String(el.value || '').trim(); });
      missing.forEach(function (el) { var t = el.type === 'checkbox' ? el.closest('label') : el; t.classList.add('need-miss'); setTimeout(function () { t.classList.remove('need-miss'); }, 1800); });
      if (missing[0]) (missing[0].type === 'checkbox' ? missing[0].closest('label') : missing[0]).scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    var why = btn.getAttribute('data-why'); if (why) toast('<svg class="i"><use href="#i-lock"/></svg> ' + esc(why));
  }
  function copyText(text, msg) {
    var ok = function () { toast('<svg class="i"><use href="#i-clipboard"/></svg> ' + (msg || 'Copied! Paste it to Claude.')); };
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      var done = false; try { done = document.execCommand('copy'); } catch (e) { }
      ta.remove();
      if (done) ok(); else modal('<h2>Copy the report</h2><p class="muted">Press Ctrl+C (or ⌘C) to copy.</p><textarea class="report-box" rows="16">' + esc(text) + '</textarea>', 'wide');
      var box = document.querySelector('.report-box'); if (box) box.select();
    };
    try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (e) { fallback(); }
  }

  // ------------------------------------------------------------ teacher: lesson feedback report
  function fbStepLabel(Lx, i) { var core = R.coreSteps(Lx), j = core.indexOf(i); return j >= 0 ? String(j + 1) : 'Stretch (' + (i + 1) + ')'; }
  function fbScope() {
    var c = tc(), all = S.fbAll;
    return S.teacher.students.filter(function (s) { return !s.isTeacher && (all || !c || s.classId === c.id); });
  }
  function fbStats(id, ss) {
    var Lx = L[id], o = { id: id, started: 0, finished: 0, ratings: [], steps: [], quiz: [], hardest: [], change: [] };
    Lx.steps.forEach(function (st, i) { o.steps.push({ i: i, title: st.title, flags: 0, reasons: {}, notes: [], help: 0 }); });
    Lx.quiz.forEach(function (q, i) { o.quiz.push({ i: i, q: q.q, answered: 0, missed: 0, flags: 0 }); });
    var other = 0;
    ss.forEach(function (s) {
      var ns = s.state.nodes[id], fb = (s.state.fb || {})[id];
      if (ns && (ns.touched || ns.steps.some(Boolean) || Object.keys(ns.quiz || {}).length)) o.started++;
      if (ns && (ns.status === 'done' || ns.status === 'submitted')) o.finished++;
      if (ns) Object.keys(ns.quiz || {}).forEach(function (k) { var r = ns.quiz[k], Q = o.quiz[k]; if (!Q || !r || !r.tries) return; Q.answered++; if (!r.firstTry) Q.missed++; });
      if (!fb) return;
      if (fb.rating) o.ratings.push(fb.rating);
      if (fb.hardest) o.hardest.push(fb.hardest);
      if (fb.change) o.change.push(fb.change);
      Object.keys(fb.flags || {}).forEach(function (k) {
        var f = fb.flags[k], parts = k.split(':'), arr = parts[0] === 'quiz' ? o.quiz : o.steps, x = arr[+parts[1]];
        if (!x) return;
        x.flags++;
        if (parts[0] === 'step') { x.reasons[f.reason] = (x.reasons[f.reason] || 0) + 1; if (f.note) x.notes.push(f.note); }
      });
      Object.keys(fb.help || {}).forEach(function (k) { if (o.steps[+k] && /^\d+$/.test(k)) o.steps[+k].help += fb.help[k]; else other += fb.help[k]; });
    });
    o.otherHelp = other;
    o.avg = o.ratings.length ? o.ratings.reduce(function (a, b) { return a + b; }, 0) / o.ratings.length : 0;
    o.hot = o.steps.filter(function (x) { return x.flags || x.help; }).sort(function (a, b) { return (b.flags * 2 + b.help) - (a.flags * 2 + a.help); });
    o.hardQ = o.quiz.filter(function (q) { return q.answered && q.missed / q.answered >= 0.3; });
    o.any = o.started || o.ratings.length || o.hot.length;
    return o;
  }
  function reasonText(r) { var x = FB_REASONS.filter(function (z) { return z[0] === r; })[0]; return x ? x[2].toLowerCase().replace('my code', 'the code').replace('’', '\'') : r; }
  function fbMarkdown(ids) {
    var ss = fbScope(), c = tc(), d = new Date();
    var date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    var md = '# Scratch Quest lesson feedback\n\n6th grade: Scratch · ' + date + ' · ' + ss.length + ' students in ' + (S.fbAll || !c ? 'all classes' : c.name) + ' · student names removed\n\n' +
      'Please use this to improve the lessons in the Scratch Quest repository. Each lesson is a JavaScript file (path given) in the `SQ_LESSONS.<id> = {...}` format described in `docs/LESSON_SPEC.md`; run `node tools/validate.js` after editing. ' +
      'Steps are numbered the way students see them (Step 1 = the first build step; optional "stretch" steps are marked). Quiz "missed" counts first tries only. ' +
      'Saved progress is stored by step position, so change a step\'s content in place rather than inserting or removing steps.\n';
    ids.forEach(function (id) {
      var o = fbStats(id, ss), Lx = L[id];
      var dist = [1, 2, 3, 4, 5].map(function (n) { return n + '★ ' + o.ratings.filter(function (r) { return r === n; }).length; }).join(', ');
      md += '\n## Quest ' + id + ': ' + Lx.title + '\n\nFile: `src/lessons/' + id + '.js`\n\n- Students started: ' + o.started + ', finished: ' + o.finished + '\n' +
        '- Rating: ' + (o.ratings.length ? (Math.round(o.avg * 10) / 10) + ' / 5 from ' + o.ratings.length + ' student' + (o.ratings.length > 1 ? 's' : '') + ' (' + dist + ')' : 'no ratings yet') + '\n';
      md += '\n### Build steps students found confusing or needed help with\n\n';
      if (!o.hot.length) md += 'None flagged.\n';
      else {
        md += '| Step | Title | Confusing flags | Reasons | Help requests |\n|---|---|---|---|---|\n';
        o.hot.forEach(function (x) { md += '| ' + fbStepLabel(Lx, x.i) + ' | ' + x.title.replace(/\|/g, '/') + ' | ' + x.flags + ' | ' + (Object.keys(x.reasons).map(function (r) { return reasonText(r) + ' ' + x.reasons[r]; }).join(', ') || '') + ' | ' + x.help + ' |\n'; });
        var notes = []; o.hot.forEach(function (x) { x.notes.forEach(function (n) { notes.push('- Step ' + fbStepLabel(Lx, x.i) + ': "' + n.replace(/"/g, '\'') + '"'); }); });
        if (notes.length) md += '\n' + notes.join('\n') + '\n';
      }
      if (o.otherHelp) md += '\nOther help requests (quick check, turning in, challenge): ' + o.otherHelp + '\n';
      md += '\n### Quiz\n\n| Q | Question | Missed on first try | Confusing flags |\n|---|---|---|---|\n';
      o.quiz.forEach(function (q, i) { md += '| ' + (i + 1) + ' | ' + q.q.replace(/\|/g, '/').replace(/\n/g, ' ') + ' | ' + (q.answered ? Math.round(q.missed / q.answered * 100) + '% (' + q.missed + '/' + q.answered + ')' : 'no answers yet') + ' | ' + q.flags + ' |\n'; });
      md += '\n### "What was the hardest part?"\n\n' + (o.hardest.length ? o.hardest.map(function (x) { return '- ' + x; }).join('\n') : '(no answers)') + '\n';
      md += '\n### "What would make this quest better?"\n\n' + (o.change.length ? o.change.map(function (x) { return '- ' + x; }).join('\n') : '(no answers)') + '\n';
    });
    return md;
  }
  function fbIds() { var ss = fbScope(); return R.NODES.map(function (n) { return n.id; }).filter(function (id) { return fbStats(id, ss).any; }); }
  function tFeedback() {
    var ss = fbScope(), c = tc(), ids = fbIds();
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-message"/></svg> Lesson feedback</h1>' + classPicker() +
      '<label class="switch small"><input type="checkbox" data-act="fb-all"' + (S.fbAll ? ' checked' : '') + '> All my classes</label></div>' +
      '<div class="t-actions"><button class="btn primary" data-act="fb-copy"' + (ids.length ? '' : ' disabled') + '><svg class="i"><use href="#i-clipboard"/></svg> Copy report for Claude</button><button class="btn" data-act="fb-download"' + (ids.length ? '' : ' disabled') + '><svg class="i"><use href="#i-save"/></svg> Download .md</button></div></div>';
    h += '<div class="banner small"><svg class="i"><use href="#i-alert"/></svg> The report leaves out student names, but students type their own notes. Skim them for names before you paste the report into an AI tool.</div>';
    h += tBugs();
    if (!ids.length) return h + '<div class="card"><h2>No feedback yet</h2><p>Students can tap <b>🤔 Confusing?</b> under any step or quick check, ask for help with <b>✋ I’m stuck</b>, and rate each quest when they turn it in (+' + R.XP.rate + ' XP).</p></div>';
    ids.forEach(function (id) {
      var o = fbStats(id, ss), Lx = L[id];
      h += '<div class="card fb-card"><div class="row between"><h2>' + SQ_ICONS.branch(R.NODE[id].branch) + ' ' + esc(Lx.title) + ' <span class="muted small">' + id + '</span></h2><button class="btn small ghost" data-act="fb-copy" data-node="' + id + '"><svg class="i"><use href="#i-clipboard"/></svg> Copy this lesson</button></div>' +
        '<div class="fb-stats"><span><b>' + (o.ratings.length ? (Math.round(o.avg * 10) / 10) + '</b> / 5 ' + FACES[Math.max(0, Math.round(o.avg) - 1)] + ' <span class="muted">(' + o.ratings.length + ')</span>' : '—</b> no ratings') + '</span><span><b>' + o.started + '</b> started</span><span><b>' + o.finished + '</b> finished</span></div>';
      if (o.hot.length) h += '<h3>Most flagged steps</h3><ul class="fb-list">' + o.hot.slice(0, 4).map(function (x) {
        return '<li><b>Step ' + fbStepLabel(Lx, x.i) + ': ' + esc(x.title) + '</b> · ' + x.flags + ' flag' + (x.flags === 1 ? '' : 's') + ', ' + x.help + ' help request' + (x.help === 1 ? '' : 's') +
          (Object.keys(x.reasons).length ? '<div class="small muted">' + Object.keys(x.reasons).map(function (r) { return esc(reasonText(r)) + ' ×' + x.reasons[r]; }).join(' · ') + '</div>' : '') +
          (x.notes.length ? '<div class="small">' + x.notes.slice(0, 3).map(function (n) { return '“' + esc(n) + '”'; }).join(' ') + '</div>' : '') + '</li>';
      }).join('') + '</ul>';
      if (o.hardQ.length) h += '<h3>Quick checks missed by 30% or more on the first try</h3><ul class="fb-list">' + o.hardQ.map(function (q) { return '<li>Q' + (q.i + 1) + ': ' + esc(q.q) + ' · <b>' + Math.round(q.missed / q.answered * 100) + '%</b> (' + q.missed + '/' + q.answered + ')</li>'; }).join('') + '</ul>';
      var quotes = o.hardest.map(function (x) { return ['Hardest', x]; }).concat(o.change.map(function (x) { return ['Better if', x]; }));
      if (quotes.length) h += '<h3>Students said</h3><ul class="fb-quotes">' + quotes.slice(0, 6).map(function (q) { return '<li><span class="muted small">' + q[0] + ':</span> “' + esc(q[1]) + '”</li>'; }).join('') + '</ul>';
      h += '</div>';
    });
    return h;
  }

  // ------------------------------------------------------------ display settings, translation, bug reports
  function disp() { return (S.me && S.me.state.display) || {}; }
  function applyDisplay() {
    var d = route()[0] === 't' ? {} : disp(), h = document.documentElement;
    if (simple() && (!d.size || d.size === 'm')) d = Object.assign({}, d, { size: 'l' });
    applyLook(d);
    h.classList.toggle('simple', simple());
    SQ_I18N.set(d.lang === 'pt' ? 'pt' : 'en', function (lang, items) { return API.call('translate', { lang: lang, items: items }).then(function (r) { return r.out; }); });
  }
  // Everything about how the page looks (not the language): sizes, fonts, spacing, colors, movement
  var FONTS = { lexend: '"Lexend"', lexwide: '"Lexend Exa"', lexxwide: '"Lexend Giga"', atkinson: '"Atkinson Hyperlegible"', comic: '"Comic Neue"' };
  var DISPLAY_OPTS = {
    size: ['Text size', [['s', 'Small'], ['m', 'Normal'], ['l', 'Large'], ['xl', 'Extra large'], ['xxl', 'Huge']]],
    font: ['Letters', [['default', 'Scratch Quest (default)'], ['lexend', 'Lexend (easy to read)'], ['lexwide', 'Lexend, wide'], ['lexxwide', 'Lexend, extra wide'], ['atkinson', 'Atkinson Hyperlegible'], ['comic', 'Comic Neue (handwriting style)']]],
    line: ['Space between lines', [['n', 'Normal'], ['w', 'More'], ['x', 'A lot more']]],
    letters: ['Space between letters and words', [['n', 'Normal'], ['w', 'More'], ['x', 'A lot more']]],
    theme: ['Colors', [['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark'], ['cream', 'Cream paper'], ['blue', 'Soft blue'], ['green', 'Soft green'], ['pink', 'Soft pink']]],
    speak: ['Read to me speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]]
  };
  function applyLook(d) {
    var h = document.documentElement, font = d.font === 'easy' ? 'lexend' : d.font, theme = d.theme || 'auto';
    ['s', 'l', 'xl', 'xxl'].forEach(function (x) { h.classList.toggle('fs-' + x, d.size === x); });
    h.classList.toggle('font-easy', !!FONTS[font]); h.style.setProperty('--rf', FONTS[font] || '"Lexend"');
    ['w', 'x'].forEach(function (x) { h.classList.toggle('ls-' + x, d.line === x); h.classList.toggle('lt-' + x, d.letters === x); });
    ['cream', 'blue', 'green', 'pink'].forEach(function (x) { h.classList.toggle('tint-' + x, theme === x); });
    if (theme === 'auto') h.removeAttribute('data-theme'); else h.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
    h.classList.toggle('hc', !!d.contrast); h.classList.toggle('rm', !!d.motion);
  }
  function displayFields(d) {
    d = Object.assign({}, d || {}); if (d.font === 'easy') d.font = 'lexend';
    function sel(k) {
      var o = DISPLAY_OPTS[k], cur = d[k] || (k === 'size' ? 'm' : k === 'speak' ? 'normal' : o[1][0][0]);
      return '<label>' + o[0] + ' <select name="' + k + '">' + o[1].map(function (x) { return '<option value="' + x[0] + '"' + (cur === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
    }
    return '<div class="disp-grid"><label>Language <select name="lang" class="notr"><option value="en"' + (d.lang !== 'pt' ? ' selected' : '') + '>English</option><option value="pt"' + (d.lang === 'pt' ? ' selected' : '') + '>Português (Brasil)</option></select></label>' +
      sel('size') + sel('font') + sel('theme') + sel('line') + sel('letters') + sel('speak') + '</div>' +
      '<label class="switch"><input type="checkbox" name="contrast"' + (d.contrast ? ' checked' : '') + '> Stronger contrast (darker text and outlines)</label>' +
      '<label class="switch"><input type="checkbox" name="motion"' + (d.motion ? ' checked' : '') + '> Less movement (calmer animations)</label>';
  }
  function displayFrom(v) { return { size: v.size, lang: v.lang, font: v.font, line: v.line, letters: v.letters, theme: v.theme, speak: v.speak, contrast: !!v.contrast, motion: !!v.motion }; }
  // remember the last few errors so a bug report can include them
  var ERRS = [], AUTO = {};
  function noteError(msg) {
    msg = String(msg || 'Error').slice(0, 300);
    ERRS.push(msg); if (ERRS.length > 5) ERRS.shift();
    if (S.boot && (S.me || isTeacher()) && !AUTO[msg] && Object.keys(AUTO).length < 3) {
      AUTO[msg] = 1;
      API.call('reportBug', { auto: true, text: msg, where: location.hash, info: bugInfo() }).catch(function () { });
    }
  }
  window.addEventListener('error', function (e) { noteError((e.message || 'Error') + (e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno : '')); });
  window.addEventListener('unhandledrejection', function (e) { var r = e.reason; if (r && r.name && r.name !== 'Error') noteError(r.name + ': ' + r.message); });
  function bugInfo() {
    var r = route(), o = { page: location.hash || '#/map', screen: innerWidth + 'x' + innerHeight, device: navigator.userAgent, build: typeof SQ_BUILD === 'undefined' ? '' : SQ_BUILD,
      online: String(navigator.onLine), display: JSON.stringify(disp()), errors: ERRS.join(' | ') };
    if (r[0] === 'quest' && S.card) o.card = 'card ' + ((S.card[r[1]] || 0) + 1);
    return o;
  }
  function bugWhere() {
    var r = route();
    if (r[0] === 'quest' && L[r[1]]) return 'Quest: ' + L[r[1]].title + ', card ' + (((S.card || {})[r[1]] || 0) + 1);
    return 'Page: ' + (location.hash || '#/map');
  }
  function loadBugs() {
    if (S.bugs) return;
    S.bugs = [];
    call('bugList', {}).then(function (res) { S.bugs = res.bugs; S.bugsLoaded = true; if (route()[1] === 'feedback') render(); }).catch(function () { S.bugs = null; });
  }
  function bugsMarkdown() {
    var md = '# Scratch Quest bug reports\n\nReported from student and teacher devices. Names are removed. The app source is in `src/` (see `src/app.js` for the page code and `src/service.js` for the server rules).\n';
    (S.bugs || []).filter(function (b) { return b.status !== 'fixed'; }).forEach(function (b, i) {
      md += '\n## ' + (i + 1) + '. ' + b.text.replace(/\n/g, ' ') + '\n\n- When: ' + new Date(b.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' + (b.auto ? ' (caught automatically)' : ' (typed by a ' + (b.cls === 'teacher' ? 'teacher' : 'student') + ')') + '\n- Where: ' + (b.where || '?') + '\n';
      Object.keys(b.info || {}).forEach(function (k) { if (b.info[k]) md += '- ' + k + ': ' + b.info[k] + '\n'; });
    });
    return md;
  }
  function tBugs() {
    loadBugs();
    var list = S.bugs || [], open = list.filter(function (b) { return b.status !== 'fixed'; });
    var h = '<div class="card bug-card"><div class="row between"><h2><svg class="i"><use href="#i-bug"/></svg> Bug reports ' + (open.length ? '<span class="pill">' + open.length + '</span>' : '') + '</h2>' +
      '<button class="btn small" data-act="bug-copy"' + (open.length ? '' : ' disabled') + '><svg class="i"><use href="#i-clipboard"/></svg> Copy for Claude</button></div>';
    if (!S.bugsLoaded) return h + '<p class="muted small">Loading…</p></div>';
    if (!list.length) return h + '<p class="muted small">No bug reports. Students and teachers can send one with the bug button at the top of any page. Errors on a student’s Chromebook are also reported automatically.</p></div>';
    h += '<ul class="bug-list">' + list.slice(0, 60).map(function (b) {
      return '<li class="' + (b.status === 'fixed' ? 'fixed' : '') + '"><div class="grow"><b>' + esc(b.text) + '</b><div class="small muted">' + ago(b.at) + ' · ' + esc(b.name || '') + (b.cls ? ' · ' + esc(b.cls) : '') + ' · ' + esc(b.where || '') + (b.auto ? ' · <span class="chip">caught automatically</span>' : '') + '</div>' +
        '<details class="small"><summary>Device details</summary><ul>' + Object.keys(b.info || {}).map(function (k) { return b.info[k] ? '<li><b>' + esc(k) + ':</b> ' + esc(b.info[k]) + '</li>' : ''; }).join('') + '</ul></details></div>' +
        '<div class="row"><button class="btn small' + (b.status === 'fixed' ? ' ghost' : ' primary') + '" data-act="bug-status" data-id="' + b.id + '" data-status="' + (b.status === 'fixed' ? 'new' : 'fixed') + '">' + (b.status === 'fixed' ? 'Reopen' : '<svg class="i"><use href="#i-check"/></svg> Fixed') + '</button>' +
        '<button class="btn small ghost" data-act="bug-del" data-id="' + b.id + '" aria-label="Delete this report"><svg class="i"><use href="#i-trash"/></svg></button></div></li>';
    }).join('') + '</ul></div>';
    return h;
  }

  // ------------------------------------------------------------ arcade
  var AR = SQ_ARCADE;
  var PU_ICON = {
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>',
    slow: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    double: '<path d="M4 8l5 8M9 8l-5 8M14 16h6l-6-8h6" />',
    ticket: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v2h18v-2a2 2 0 0 0 0-4 2 2 0 0 0 0-4V6H3zM9 6v12"/>'
  };
  function puIcon(id) {
    var c = id === 'ticket' ? '#7b2ff7' : AR.POWER[id].color;
    return '<span class="pu-ico" style="--pc:' + c + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + PU_ICON[id] + '</svg></span>';
  }
  function arcLeft(ms) { var m = Math.floor(Math.max(0, ms) / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : fmtLeft(ms); }
  function arcNow() { return Date.now() + (S.arcSkew || 0); }
  function arcStop() {
    if (S.arcTimer) { clearInterval(S.arcTimer); S.arcTimer = null; }
    if (S.arcGame) { S.arcGame.stop(); S.arcGame = null; }
    S.arcRun = null;
  }
  function viewArcade() { return '<div id="arc-box" class="arcade">' + (S.arc ? arcHTML() : '<div class="card center muted">Loading the arcade…</div>') + '</div>'; }
  function loadArcade() {
    return call('arcade', {}).then(function (res) {
      S.arc = res; S.arcSkew = res.now - Date.now();
      if (!S.arcRun) arcPaint();
    }).catch(function () { });
  }
  function arcPaint() { var b = document.getElementById('arc-box'); if (b) b.innerHTML = arcHTML(); }
  function arcLive() {
    var a = S.arc; if (!a) return 'off';
    var m = a.info.mode;
    if (m !== 'off' && a.info.closes && arcNow() > a.info.closes) m = 'off';
    return m;
  }
  function arcCanPlay() { var m = arcLive(); return m === 'free' || (m === 'earned' && S.arc.me.until > arcNow()); }
  function arcWait() { return arcLive() === 'earned' ? Math.max(0, (S.arc.me.next || 0) - arcNow()) : 0; } // time left before another ticket can be used
  function arcStatusChip() {
    var a = S.arc, m = arcLive();
    if (m === 'off') return '<span class="arc-chip off"><svg class="i"><use href="#i-lock"/></svg> Locked</span>';
    if (m === 'free') return '<span class="arc-chip free"><svg class="i"><use href="#i-unlock"/></svg> Free play · closes in <b id="arc-clock">' + arcLeft(a.info.closes - arcNow()) + '</b></span>';
    if (a.me.until > arcNow()) return '<span class="arc-chip pass"><svg class="i"><use href="#i-clock"/></svg> Your pass: <b id="arc-clock">' + arcLeft(a.me.until - arcNow()) + '</b> left</span>';
    if (arcWait()) return '<span class="arc-chip off"><svg class="i"><use href="#i-clock"/></svg> On a break</span>';
    return '<span class="arc-chip open"><svg class="i"><use href="#i-unlock"/></svg> Open · use a ticket to play</span>';
  }
  // The two games are separate files in the Apps Script version (to keep the app small): fetch them the
  // first time the Arcade is opened, then draw the page.
  function gamesReady() { return typeof SQ_GAME !== 'undefined' && typeof SQ_KART !== 'undefined'; }
  function lazyGames() {
    if (gamesReady() || S.lazyBusy || typeof SQ_LAZY === 'undefined') return;
    S.lazyBusy = true; S.lazyFail = false;
    var left = SQ_LAZY.length, end = function (ok) { if (!ok) S.lazyFail = true; if (--left > 0) return; S.lazyBusy = false; var b = document.getElementById('arc-box'); if (b && S.arc) { b.innerHTML = arcHTML(); } };
    SQ_LAZY.forEach(function (u) { var sc = document.createElement('script'); sc.src = u; sc.onload = function () { end(true); }; sc.onerror = function () { end(false); }; document.head.appendChild(sc); });
  }
  function arcHTML() {
    if (!gamesReady()) { lazyGames(); return '<div class="card center muted">' + (S.lazyFail && !S.lazyBusy ? 'The arcade games could not load. Check the internet connection, then reload the page.' : 'Loading the arcade…') + '</div>'; }
    var a = S.arc, me = a.me, m = arcLive(), p = prof(), shop = shopOn();
    var G = arcG(), board = G === 'kart' ? (a.kartBoard || []) : a.board, myBest = G === 'kart' ? me.kart.best : me.best, myAll = G === 'kart' ? me.kart.allBest : me.allBest;
    var h = '<div class="arc-tabs" role="tablist">' + [['rush', 'Block Rush', 'blocks'], ['kart', 'Kart Dash', 'flag']].map(function (x) {
      return '<button role="tab" class="' + (G === x[0] ? 'on' : '') + '" data-act="arc-game" data-game="' + x[0] + '"><svg class="i"><use href="#i-' + x[2] + '"/></svg> ' + x[1] + '</button>'; }).join('') + '</div>' +
      '<section class="arc-hero' + (G === 'kart' ? ' kart' : '') + '"><div><div class="eyebrow">Scratch Quest Arcade</div><h1>' + AR.GAMES[G] + '</h1><p>' + (G === 'kart' ? 'Race your kart for 60 seconds. Clean passes in a row are worth more. Crashes and oil cost points, and the grass scores nothing.' : 'Catch falling code blocks and dodge the bugs. It gets fast, and later bugs weave and chase you.') + '</p></div>' +
      '<div class="arc-hero-side">' + arcStatusChip() + '<div class="arc-wallet"><span>' + puIcon('ticket') + '<b>' + me.tickets + '</b> ticket' + (me.tickets === 1 ? '' : 's') + '</span>' + (shop ? '<span>' + coinTag(Math.max(0, p.coins), 'big') + '</span>' : '') + '</div></div></section>';
    h += '<div class="arc-grid"><section class="card arc-play" id="arc-play">' + arcPlayPanel() + '</section>';
    // leaderboard
    h += '<section class="card arc-board"><h2><svg class="i"><use href="#i-award"/></svg> Top scores</h2>';
    if (!board.length) h += '<p class="muted">No scores yet this round. Be the first!</p>';
    else h += '<ol class="lb">' + board.map(function (b, i) {
      return '<li class="' + (b.key === a.you ? 'me ' : '') + (i < 3 ? 'top' + (i + 1) : '') + '"><span class="lb-n">' + (i + 1) + '</span>' + avatarImgTag(b.avatar, 'lb-av') +
        '<span class="lb-name notr">' + esc(b.name) + (b.title ? '<small>' + esc(b.title) + '</small>' : '') + '</span><b class="lb-score">' + fmtN(b.score) + '</b></li>';
    }).join('') + '</ol>';
    h += '<div class="arc-mine"><div><span>Your best this round</span><b>' + fmtN(myBest) + '</b></div><div><span>All-time best</span><b>' + fmtN(myAll) + '</b></div></div>';
    if (G === 'kart') h += '<p class="muted small">Every 100 points earns 1 coin (up to ' + AR.RUN_COINS + ' a game and ' + AR.DAY_COINS + ' a day). When a round ends, the top 3 in each game win ' + AR.ROUND_PRIZES.join(', ') + ' coins.</p></section></div>' + (shop ? garageHTML() : '');
    else h += '<h3>Score goals</h3><ul class="arc-goals">' + AR.GOALS.map(function (g) {
      var got = (me.goals || []).indexOf(g[0]) >= 0;
      return '<li class="' + (got ? 'got' : '') + '"><span>' + (got ? '<svg class="i"><use href="#i-check"/></svg> ' : '') + 'Score ' + fmtN(g[0]) + '</span>' + coinTag(g[1]) + '</li>';
    }).join('') + '</ul><p class="muted small">Every 100 points also earns 1 coin (up to ' + AR.RUN_COINS + ' a game and ' + AR.DAY_COINS + ' a day). When a round ends, the top 3 win ' + AR.ROUND_PRIZES.join(', ') + ' coins.</p>';
    // trophies (titles earned by score)
    if (G === 'rush') h += '<h3>Arcade titles</h3><ul class="arc-troph">' + A.CATALOG.title.filter(function (t) { return t.unlock && t.unlock.arcade; }).map(function (t) {
      var got = me.allBest >= t.unlock.arcade;
      return '<li class="r-' + t.rarity + (got ? ' got' : '') + '"><span class="title-prev sm">' + esc(t.name) + '</span><span class="small">' + (got ? '<svg class="i"><use href="#i-check"/></svg> Unlocked: wear it in the <a href="#/avatar">studio</a>' : 'Score ' + fmtN(t.unlock.arcade)) + '</span></li>';
    }).join('') + '</ul></section></div>';
    // shop
    if (shop) {
      h += '<section class="card arc-shop"><div class="row between"><h2><svg class="i"><use href="#i-zap"/></svg> Power-up shop</h2><span class="muted small">Each power-up works for one run. Bring up to ' + AR.MAX_POWER + '.</span></div><div class="pu-grid">';
      h += '<div class="pu-card ticket">' + puIcon('ticket') + '<b>Arcade ticket</b><p>' + a.info.passMin + ' minutes of play' + (a.info.coolMin ? ', then a ' + a.info.coolMin + '-minute break' : '') + '. ' + arcTicketRule() + '</p>' +
        '<div class="pu-foot"><span class="small">You have ' + me.tickets + '</span>' + (a.info.ticketPrice ? '' : '<span class="small muted">Earn only</span>') + '<button' + (a.info.ticketPrice ? '' : ' hidden') + ' class="btn small' + (p.coins >= a.info.ticketPrice ? ' primary' : ' locked" aria-disabled="true" data-why="You need ' + (a.info.ticketPrice - p.coins) + ' more coins. Earn coins by finishing steps and quests.') + '" data-act="arc-buy" data-item="ticket">' + coinTag(a.info.ticketPrice) + '</button></div></div>';
      AR.POWERUPS.forEach(function (u) {
        if (G === 'kart' && AR.KART_POWER.indexOf(u.id) < 0) return;
        var n = me.inv[u.id] || 0, ok = p.coins >= u.price, kd = G === 'kart' ? ({ shield: 'Blocks your first bump or oil slip.', magnet: 'Pulls coins toward your kart for 20 seconds.', double: 'Pass and coin points count twice for 30 seconds.' })[u.id] : null;
        if (kd) u = { id: u.id, name: u.name, price: u.price, desc: kd };
        h += '<div class="pu-card">' + puIcon(u.id) + '<b>' + esc(u.name) + '</b><p>' + esc(u.desc) + '</p><div class="pu-foot"><span class="small">' + (n ? 'You have <b>' + n + '</b>' : 'None yet') + '</span>' +
          '<button class="btn small' + (ok ? ' primary' : ' locked" aria-disabled="true" data-why="You need ' + (u.price - p.coins) + ' more coins for ' + esc(u.name) + '.') + '" data-act="arc-buy" data-item="' + u.id + '">' + coinTag(u.price) + '</button></div></div>';
      });
      h += '</div><p class="muted small">Coins come from XP (1 coin for every 5 XP). Spending coins never lowers your XP or level.</p></section>';
    }
    return h;
  }
  function arcG() { return S.arcGameSel === 'kart' ? 'kart' : 'rush'; }
  function statBar(label, v) { return '<span class="kstat"><small>' + label + '</small><i><b style="width:' + Math.max(8, Math.min(100, Math.round((v - 0.8) / 0.75 * 100))) + '%"></b></i></span>'; }
  // The garage: karts to buy with coins, and three parts on each kart to upgrade
  function garageHTML() {
    var me = S.arc.me, p = prof(), K = me.kart;
    var h = '<section class="card arc-garage"><div class="row between"><h2><svg class="i"><use href="#i-flag"/></svg> Garage</h2><span class="muted small">Your driver is your own character. Upgrades stay with the kart.</span></div><div class="kart-grid">';
    AR.KARTS.forEach(function (k) {
      var own = K.owned[k.id], on = K.active === k.id, st = AR.kartStats(k.id, own || {}), ok = p.coins >= k.price;
      h += '<div class="kart-card r-' + k.rarity + (on ? ' on' : '') + (own ? '' : ' locked-k') + '">' + (k.rarity !== 'common' ? '<span class="rar-chip r-' + k.rarity + '">' + A.RARITY[k.rarity].name + '</span>' : '') +
        '<div class="kart-top">' + SQ_KART.icon(k.color, k.accent, 58) + '<div><b>' + esc(k.name) + '</b><p>' + esc(k.desc) + '</p></div></div>' +
        '<div class="kstats">' + statBar('Speed', st.speed) + statBar('Steering', st.handling) + statBar('Boost', st.boost) + '</div>';
      if (!own) h += '<button class="btn' + (ok ? ' primary' : ' locked" aria-disabled="true" data-why="You need ' + (k.price - p.coins) + ' more coins for the ' + esc(k.name) + '.') + '" data-act="kart-buy" data-kart="' + k.id + '">Buy ' + coinTag(k.price) + '</button>';
      else {
        h += '<div class="kparts">' + AR.PARTS.map(function (pt) {
          var lv = own[pt.id] || 0, max = lv >= AR.PART_PRICES.length, price = AR.PART_PRICES[lv], can = !max && p.coins >= price;
          return '<div class="kpart"><span><b>' + pt.name + '</b> <span class="pips">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < lv ? 'on' : '') + '"></i>'; }).join('') + '</span></span>' +
            (max ? '<span class="chip gold">MAX</span>' : '<button class="btn tiny' + (can ? ' primary' : ' locked" aria-disabled="true" data-why="You need ' + (price - p.coins) + ' more coins to upgrade the ' + pt.name.toLowerCase() + '.') + '" data-act="kart-up" data-kart="' + k.id + '" data-part="' + pt.id + '" title="' + esc(pt.desc) + '">+ ' + coinTag(price) + '</button>') + '</div>';
        }).join('') + '</div>' + (on ? '<span class="st-on"><svg class="i"><use href="#i-check"/></svg> Driving this kart</span>' : '<button class="btn small" data-act="kart-pick" data-kart="' + k.id + '">Drive this kart</button>');
      }
      h += '</div>';
    });
    return h + '</div></section>';
  }
  function arcTicketRule() {
    var a = S.arc, n = a.info.questsPerTicket || 1;
    return n === 1 ? 'You earn a ticket for every quest you finish.' : 'You earn a ticket for every ' + n + ' quests you finish (' + a.me.toNext + ' more to go).';
  }
  function arcPlayPanel() {
    var a = S.arc, me = a.me, m = arcLive();
    if (m === 'off') return '<div class="arc-lock"><svg class="i big-ico"><use href="#i-lock"/></svg><h2>The arcade is locked</h2><p>Your teacher opens it during class. Until then, finish quests to earn tickets' + (shopOn() ? ' and save coins for power-ups' : '') + '.</p><a class="btn primary" href="#/map">Back to my quests</a></div>';
    if (!arcCanPlay()) {
      if (arcWait()) return '<div class="arc-lock"><svg class="i big-ico"><use href="#i-clock"/></svg><h2>Time for a break</h2><p>You can use another ticket in <b id="arc-wait">' + arcLeft(arcWait()) + '</b></p><a class="btn primary" href="#/map">Back to my quests</a></div>';
      return '<div class="arc-lock open"><svg class="i big-ico"><use href="#i-gamepad"/></svg><h2>The arcade is open!</h2><p>Use a ticket to play for <b>' + a.info.passMin + ' minutes</b>.</p>' +
        (me.tickets ? '<button class="btn primary big" data-act="arc-pass">Use a ticket · play ' + a.info.passMin + ' min</button>' : '<p class="muted">You have no tickets yet. ' + arcTicketRule() + (shopOn() && a.info.ticketPrice ? ' You can also buy one below.' : '') + '</p>') + '</div>';
    }
    var G = arcG(), sel = (S.arcSel || []).filter(function (id) { return G !== 'kart' || AR.KART_POWER.indexOf(id) >= 0; }), inv = me.inv, owned = AR.POWERUPS.filter(function (u) { return inv[u.id] && (G !== 'kart' || AR.KART_POWER.indexOf(u.id) >= 0); });
    S.arcSel = sel;
    var kk = AR.KART[me.kart.active] || AR.KARTS[0];
    var h = '<div class="arc-ready"><h2>Ready to play?</h2>';
    if (owned.length) {
      h += '<p class="small">Pick up to ' + AR.MAX_POWER + ' power-ups for this run:</p><div class="pu-pick">' + owned.map(function (u) {
        var on = sel.indexOf(u.id) >= 0;
        return '<button class="pu-tog' + (on ? ' on' : '') + '" data-act="arc-sel" data-id="' + u.id + '" title="' + esc(u.desc) + '">' + puIcon(u.id) + '<span>' + esc(u.name) + '</span><small>x' + inv[u.id] + '</small></button>';
      }).join('') + '</div>';
    } else if (shopOn()) h += '<p class="small muted">Tip: power-ups from the shop below give you a head start.</p>';
    h += '<button class="btn primary huge" data-act="arc-go"><svg class="i"><use href="#i-gamepad"/></svg> ' + (G === 'kart' ? 'Start the race' : 'Play Block Rush') + '</button>' +
      (G === 'kart' ? '<div class="kart-now">' + SQ_KART.icon(kk.color, kk.accent, 44) + '<span>Driving: <b>' + esc(kk.name) + '</b></span></div><p class="small muted">Steer with the mouse, your finger, or the arrow keys. Grass slows you down, oil makes you slip, and blue pads give a boost.</p></div>'
        : '<p class="small muted">Move with the mouse, your finger, or the arrow keys. Blocks in a row build a combo. Gold stars are worth 50!</p></div>');
    return h;
  }
  function arcTick() {
    if (!S.arc || route()[0] !== 'arcade') return;
    var el = document.getElementById('arc-clock'), m = arcLive();
    if (el) el.textContent = arcLeft((m === 'free' ? S.arc.info.closes : S.arc.me.until) - arcNow());
    if (S.arcRun) return; // never interrupt a run in progress
    var playable = arcCanPlay();
    if (S.arcWasPlayable && !playable) { S.arcWasPlayable = false; arcPaint(); }
    S.arcWasPlayable = playable;
    var wait = arcWait(), w = document.getElementById('arc-wait');
    if (w && wait) w.textContent = arcLeft(wait);
    else if (w) arcPaint(); // the wait is over: show the ticket button
    S.arcPoll = (S.arcPoll || 0) + 1;
    if (S.arcPoll % 45 === 0 && !document.hidden) loadArcade(); // notice when the teacher opens or locks the arcade
  }
  function arcStartGame() {
    var box = document.getElementById('arc-play');
    if (!box || S.arcRun) return;
    S.arcRun = 'starting';
    var G = arcG();
    call('arcadeStart', { power: S.arcSel || [], game: G }).then(function (res) {
      S.arcRun = res.run; S.arc.me = res.me; S.arcSel = [];
      box.innerHTML = '<div class="arc-stage"><canvas id="arc-canvas" aria-label="' + AR.GAMES[G] + ' game"></canvas>' +
        (res.run.power.length ? '<div class="arc-powers">' + res.run.power.map(function (id) { return puIcon(id) + '<span>' + esc(AR.POWER[id].name) + '</span>'; }).join('') + '</div>' : '') + '</div>';
      var img = new Image(), gav = Object.assign({}, S.me.state.avatar, { bg: 'solid', bgColor: 'transparent', frame: 'none' }); img.src = avatarURI(gav);
      var cv = document.getElementById('arc-canvas');
      if (!cv) { S.arcRun = null; return; } // the student left the arcade before the game could start
      cv.scrollIntoView({ block: 'center', behavior: 'smooth' });
      var done = function (score) { arcFinish(res.run.id, score); };
      S.arcGame = G === 'kart' ? SQ_KART.create(cv, { avatar: img, kart: AR.kartStats(S.arc.me.kart.active, S.arc.me.kart.owned[S.arc.me.kart.active]), power: res.run.power, onEnd: done })
        : SQ_GAME.create(cv, { avatar: img, power: res.run.power, onEnd: done });
    }).catch(function () { S.arcRun = null; arcPaint(); });
  }
  function arcFinish(runId, score) {
    var before = prof();
    call('arcadeEnd', { runId: runId, score: score }).then(function (res) {
      if (S.arcGame) { S.arcGame.stop(); S.arcGame = null; }
      S.arcRun = null; S.arc.me = res.me; if (res.game === 'kart') S.arc.kartBoard = res.board; else S.arc.board = res.board; S.me = res.student;
      arcPaint();
      var unlocked = res.game === 'kart' ? [] : A.CATALOG.title.filter(function (t) { return t.unlock && t.unlock.arcade && res.score >= t.unlock.arcade && (before.arcadeBest || 0) < t.unlock.arcade; });
      if (res.newBest || unlocked.length || (res.goals || []).length) { SQ_SOUND.play('badge'); confetti(); } else if (res.coins) SQ_SOUND.play('coin');
      celebrate(before, S.me.profile, null, true);
      modal('<div class="arc-result"><div class="eyebrow">' + AR.GAMES[res.game || 'rush'] + '</div><div class="arc-big">' + fmtN(res.score) + '</div><p>points</p>' +
        (res.newBest ? '<p class="arc-nb"><svg class="i"><use href="#i-star"/></svg> New personal best!</p>' : '<p class="muted">Your best this round: ' + fmtN(res.game === 'kart' ? res.me.kart.best : res.me.best) + '</p>') +
        (res.place ? '<p>You are <b>#' + res.place + '</b> on the class leaderboard.</p>' : '') +
        (res.coins ? '<p class="arc-coins">' + coinTag(res.coins, 'big') + ' coins earned</p>' : '') +
        (res.goals || []).map(function (g) { return '<p class="arc-nb">Score goal reached: ' + fmtN(g.score) + ' (+' + g.coins + ' coins)</p>'; }).join('') +
        unlocked.map(function (t) { return '<p class="arc-nb">New title unlocked: <b>' + esc(t.name) + '</b></p>'; }).join('') +
        '<div class="row center">' + (arcCanPlay() ? '<button class="btn primary" data-act="arc-again">Play again</button>' : '') + '<button class="btn" data-act="close-modal">Done</button></div></div>', 'arc-modal');
    }).catch(function () { S.arcRun = null; if (S.arcGame) { S.arcGame.stop(); S.arcGame = null; } arcPaint(); });
  }
  // ---- teacher controls (Dashboard)
  function tArcadeCard(c) {
    var a = c.arcade || { mode: 'off', passMin: 5, ticketPrice: 40 }, board = (S.tArcBoard || {})[c.id];
    var modes = [['off', 'lock', 'Locked', 'Nobody can play.'], ['earned', 'clock', 'Earned passes', 'Students spend a ticket for a ' + a.passMin + '-minute pass.'], ['free', 'unlock', 'Free play', 'Everyone can play, no ticket needed.']];
    var h = '<div class="card t-arcade"><div class="row between"><h2><svg class="i"><use href="#i-gamepad"/></svg> Arcade: Block Rush</h2>' +
      (a.mode !== 'off' ? '<span class="arc-chip ' + (a.mode === 'free' ? 'free' : 'pass') + '">Open until ' + new Date(a.closes).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</span>' : '<span class="arc-chip off">Locked</span>') + '</div>' +
      '<div class="arc-modes">' + modes.map(function (m) {
        return '<button class="arc-mode' + (a.mode === m[0] ? ' on' : '') + '" data-act="arc-mode" data-mode="' + m[0] + '" data-id="' + c.id + '"><svg class="i"><use href="#i-' + m[1] + '"/></svg><b>' + m[2] + '</b><small>' + m[3] + '</small></button>';
      }).join('') + '</div>' +
      '<form class="row arc-set" data-form="arc-set" data-id="' + c.id + '"><label>Open for <select name="minutes" id="arc-min-' + c.id + '">' + [15, 30, 45, 60, 90].map(function (n) { return '<option value="' + n + '"' + (n === (S.arcMin || 45) ? ' selected' : '') + '>' + n + ' min</option>'; }).join('') + '</select></label>' +
      '<label>Pass length <select name="passMin">' + [3, 5, 10, 15].map(function (n) { return '<option value="' + n + '"' + (n === a.passMin ? ' selected' : '') + '>' + n + ' min</option>'; }).join('') + '</select></label>' +
      '<label>Wait between tickets <select name="coolMin">' + [0, 5, 10, 15, 20, 30].map(function (n) { return '<option value="' + n + '"' + (n === a.coolMin ? ' selected' : '') + '>' + (n ? n + ' min' : 'None') + '</option>'; }).join('') + '</select></label>' +
      '<label>Quests per ticket <select name="questsPerTicket">' + [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + (n === (a.questsPerTicket || 2) ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label>Ticket price (0 = can’t buy) <input type="number" name="ticketPrice" min="0" max="1000" step="10" value="' + a.ticketPrice + '" class="tiny-input"></label><button class="btn small">Save</button></form>' +
      '<p class="muted small">It locks itself when the time runs out, so it never stays open after class. Locking ends everyone’s passes right away (a game in progress can finish). Students earn a ticket for every ' + (a.questsPerTicket || 2) + ' finished quest' + ((a.questsPerTicket || 2) === 1 ? '' : 's') + '. Games earn coins (1 per 100 points, up to ' + AR.RUN_COINS + ' a game and ' + AR.DAY_COINS + ' a day), score goals pay one-time prizes, and starting a new round gives the top 3 ' + AR.ROUND_PRIZES.join(', ') + ' coins.</p>';
    h += '<div class="row between"><h3>Top scores this round</h3><button class="btn small ghost" data-act="arc-reset" data-id="' + c.id + '"><svg class="i"><use href="#i-refresh"/></svg> Start a new round</button></div>';
    if (!board) h += '<p class="muted small" id="arc-tboard">Loading…</p>';
    else if (!board.length) h += '<p class="muted small">No scores yet.</p>';
    else h += '<ol class="lb compact">' + board.slice(0, 5).map(function (b, i) { return '<li><span class="lb-n">' + (i + 1) + '</span>' + avatarImgTag(b.avatar, 'lb-av') + '<span class="lb-name">' + esc(b.name) + '</span><b class="lb-score">' + fmtN(b.score) + '</b></li>'; }).join('') + '</ol>';
    return h + '</div>';
  }
  function tArcadeLoad(c) {
    if ((S.tArcBoard || {})[c.id]) return;
    call('arcadeBoardFor', { classId: c.id }).then(function (res) { S.tArcBoard = S.tArcBoard || {}; S.tArcBoard[c.id] = res.board; if (route()[1] === 'dash') render(); }).catch(function () { });
  }

  // ------------------------------------------------------------ badges
  function viewBadges() {
    var p = prof();
    var pct = Math.round((p.xp - p.levelStart) / (p.levelNext - p.levelStart) * 100);
    var h = '<div class="badges-page"><div class="card level-card"><div class="lv-circle"><span>LEVEL</span><b>' + p.level + '</b></div><div class="grow"><h1>' + esc(p.rank) + '</h1>' +
      '<div class="xpbar big"><i style="width:' + pct + '%"></i></div><p>' + fmtN(p.xp) + ' XP · <b>' + fmtN(p.levelNext - p.xp) + ' XP</b> to level ' + (p.level + 1) + '</p>' +
      '<p class="muted small">Earn XP: each step +' + R.XP.step + ' · quick check +' + R.XP.quiz + ' (+' + R.XP.quizFirstTry + ' first try) · bonus challenge +' + R.XP.challenge + ' · finished quest +' + R.XP.lesson + ' · teacher badge +' + R.XP.award + '</p></div></div>';
    h += '<h2><svg class="i"><use href="#i-award"/></svg> Badges <span class="muted">' + p.badges.length + ' / ' + (R.BADGES.length + R.TEACHER_BADGES.length) + '</span></h2><div class="badge-grid">';
    R.BADGES.concat(R.TEACHER_BADGES).forEach(function (b) {
      var got = p.badges.indexOf(b.id) >= 0;
      var aw = (S.me.state.awards || []).filter(function (a) { return a.id === b.id; })[0];
      var teacherOnly = R.TEACHER_BADGES.indexOf(b) >= 0;
      h += '<div class="badge' + (got ? ' got' : '') + '"><div class="b-ico">' + (got ? b.icon : '<svg class="i"><use href="#i-lock"/></svg>') + '</div><b>' + esc(b.name) + '</b><span>' + esc(b.desc) + '</span>' +
        (teacherOnly ? '<em>' + (aw && aw.note ? '“' + esc(aw.note) + '”' : 'Given by your teacher') + '</em>' : '') + '</div>';
    });
    h += '</div>';
    var upcoming = A.allUnlockables().filter(function (u) { return !A.isUnlocked(u.unlock, p); }).sort(function (a, b) { return (a.unlock.level || 99) - (b.unlock.level || 99); });
    if (upcoming.length) {
      h += '<h2><svg class="i"><use href="#i-lock"/></svg> Coming soon for your avatar</h2><div class="unlock-list">' + upcoming.map(function (u) { return '<div class="unl"><b>' + esc(u.name) + '</b><span>' + esc(A.unlockText(u.unlock)) + '</span></div>'; }).join('') + '</div>';
    }
    return h + '</div>';
  }

  // ============================================================ FEATURE CARDS & BUILD KIT
  var K = SQ_CARDS;
  function myBuild() { var b = (S.me && S.me.state.build) || {}; b.must = b.must || []; b.cards = b.cards || {}; return b; }
  function stars(n) { return '<span class="fc-lv" title="Level ' + n + ' of 3">' + '★★★'.slice(0, n) + '<span class="off">' + '★★★'.slice(n) + '</span></span>'; }
  function cardTile(c, b) {
    var cat = K.CATS[c.cat], has = b && b.cards[c.id] !== undefined;
    return '<div class="fc-tile" style="--cc:' + cat.color + '"><button class="fc-open" data-act="card-open" data-id="' + c.id + '"><span class="fc-cat">' + esc(cat.name) + '</span>' +
      '<b class="fc-t">' + esc(c.title) + '</b><span class="fc-what">' + esc(c.what) + '</span>' + stars(c.level) + '</button>' +
      (b && b.kind ? (has ? '<span class="fc-in">' + (b.cards[c.id] ? '✓ Done' : '✓ In my build') + '</span>' : '<button class="btn small fc-add" data-act="card-add" data-id="' + c.id + '">＋ Add to my build</button>') : '') + '</div>';
  }
  function viewCards() {
    var b = myBuild(), kind = route()[1] || S.cardKind || (b.kind || 'all');
    S.cardKind = kind;
    var tabs = [['all', 'All cards']].concat(Object.keys(K.KITS).map(function (k) { return [k, K.KITS[k].icon + ' ' + K.KITS[k].name]; }));
    var list = K.CARDS.filter(function (c) { return kind === 'all' || c.kinds.indexOf(kind) >= 0 || c.kinds.indexOf('any') >= 0; });
    var h = '<div class="cards-page"><div class="row between wrap"><div><h1>🃏 Feature Cards</h1><p class="muted">Each card shows how to build one feature. Follow it, then change it to make it yours.</p></div>' +
      '<a class="btn primary" href="#/build">🧰 My Build Kit' + (b.kind ? ': ' + esc(K.KITS[b.kind].name) : '') + '</a></div>' +
      '<div class="chip-tabs">' + tabs.map(function (t) { return '<a class="chip-tab' + (t[0] === kind ? ' on' : '') + '" href="#/cards/' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>';
    Object.keys(K.CATS).forEach(function (cat) {
      var cs = list.filter(function (c) { return c.cat === cat; });
      if (!cs.length) return;
      h += '<h2 class="fc-h" style="--cc:' + K.CATS[cat].color + '">' + esc(K.CATS[cat].name) + '</h2><div class="fc-grid">' + cs.map(function (c) { return cardTile(c, b); }).join('') + '</div>';
    });
    return h + '</div>';
  }
  function cardModal(id) {
    var c = K.CARD[id]; if (!c) return;
    var cat = K.CATS[c.cat], b = myBuild(), has = b.cards[id] !== undefined;
    modal('<div class="fc-card" style="--cc:' + cat.color + '"><div class="fc-head"><span class="fc-cat">' + esc(cat.name) + '</span>' + stars(c.level) + '</div>' +
      '<h2>' + esc(c.title) + '</h2><p class="fc-what big">' + esc(c.what) + '</p>' +
      '<ol class="fc-steps">' + c.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<pre class="blocks">' + esc(c.blocks) + '</pre>' +
      '<div class="fc-twist"><b>⚡ Level it up</b> ' + esc(c.twist) + '</div>' +
      '<div class="row">' + (b.kind ? (has ? '<button class="btn" data-act="card-done" data-id="' + id + '">' + (b.cards[id] ? '↩ Not done yet' : '✓ I built this') + '</button>' : '<button class="btn primary" data-act="card-add" data-id="' + id + '">＋ Add to my build</button>') : '<a class="btn" href="#/build" data-act="close-modal">🧰 Choose what to build first</a>') +
      '<a class="btn ghost" href="https://scratch.mit.edu/projects/editor/" target="scratchwin" rel="noopener">Open Scratch <svg class="i"><use href="#i-external"/></svg></a></div></div>', 'wide');
    renderBlocks();
  }
  function viewBuild() {
    var b = myBuild();
    var h = '<div class="build-page"><a class="back" href="#/cards"><svg class="i"><use href="#i-arrow-left"/></svg> Feature Cards</a><h1>🧰 My Build Kit</h1>';
    if (!b.kind) {
      return h + '<p class="big">What are you making? Pick one. You get a list of what it must have, and feature cards to help you build it.</p><div class="kit-grid">' +
        Object.keys(K.KITS).map(function (k) { var x = K.KITS[k]; return '<button class="kit-pick" data-act="kit-pick" data-kind="' + k + '"><span class="kit-ico">' + x.icon + '</span><b>' + esc(x.name) + '</b><span>' + esc(x.pitch) + '</span></button>'; }).join('') + '</div></div>';
    }
    var kit = K.KITS[b.kind], mine = Object.keys(b.cards).filter(function (id) { return K.CARD[id]; });
    var mustDone = kit.must.filter(function (_, i) { return b.must[i]; }).length, featDone = mine.filter(function (id) { return b.cards[id]; }).length;
    h += '<div class="card kit-head"><span class="kit-ico">' + kit.icon + '</span><div class="grow"><b>My ' + esc(kit.name.toLowerCase()) + '</b><span class="muted small">' + esc(kit.pitch) + '</span></div><button class="btn small ghost" data-act="kit-change">Change</button></div>';
    h += '<div class="two-col"><div class="card"><h2>✅ It must have <span class="muted small">' + mustDone + ' of ' + kit.must.length + '</span></h2><div class="xpbar"><i style="width:' + Math.round(mustDone / kit.must.length * 100) + '%"></i></div>' +
      kit.must.map(function (m, i) { return '<label class="check"><input type="checkbox" data-act="kit-must" data-i="' + i + '"' + (b.must[i] ? ' checked' : '') + '><span class="box"></span><span>' + esc(m) + '</span></label>'; }).join('') + '</div>';
    h += '<div class="card"><h2>🃏 My features <span class="muted small">' + featDone + ' built</span></h2>' + (mine.length ? '<ul class="my-feats">' + mine.map(function (id) {
      var c = K.CARD[id];
      return '<li class="' + (b.cards[id] ? 'done' : '') + '" style="--cc:' + K.CATS[c.cat].color + '"><label class="check"><input type="checkbox" data-act="card-done" data-id="' + id + '"' + (b.cards[id] ? ' checked' : '') + '><span class="box"></span></label><button class="linklike" data-act="card-open" data-id="' + id + '">' + esc(c.title) + '</button>' + stars(c.level) + '<button class="icon-x" data-act="card-remove" data-id="' + id + '" aria-label="Remove ' + esc(c.title) + '">×</button></li>';
    }).join('') + '</ul>' : '<p class="muted">Add 2 or 3 features from the cards below. Start with one ★ card.</p>') + '<p class="small muted">Make each one yours: change the sprites, numbers, sounds and words.</p></div></div>';
    var sugg = kit.cards.filter(function (id) { return b.cards[id] === undefined; }).map(function (id) { return K.CARD[id]; });
    h += '<h2>Ideas for your ' + esc(kit.name.toLowerCase()) + '</h2><div class="fc-grid">' + sugg.map(function (c) { return cardTile(c, b); }).join('') + '</div><p><a href="#/cards/all">See every card</a></p></div>';
    return h;
  }
  // build changes show at once and save shortly after
  function buildSave(change) {
    var b = myBuild(); change(b); S.me.state.build = b;
    var y = window.scrollY; S.keepScroll = true; render(); window.scrollTo(0, y);
    clearTimeout(S.buildT);
    S.buildT = setTimeout(function () { call('saveBuild', { build: S.me.state.build }).then(function (res) { S.me.state.build = res.student.state.build; }).catch(function () { }); }, 800);
  }
  function buildBox(id) {
    var b = myBuild();
    return '<div class="build-box"><span class="kit-ico">🧰</span><div class="grow"><b>Your Build Kit</b><span>' + (b.kind ? 'You are making a ' + esc(K.KITS[b.kind].name.toLowerCase()) + '. Check what it must have and pick feature cards.' : 'Choose Game, Story, App or Animation. You get a must-have list and feature cards to help.') + '</span></div><a class="btn primary" href="#/build">Open my Build Kit</a></div>';
  }

  // ============================================================ UNIT CHECK-INS (pre and post) AND GROWTH
  function checkOpen() { var w = S.cls && S.cls.assess; return w === 'pre' || w === 'post' ? w : ''; }
  function checkDue() { var w = checkOpen(); return !!(w && S.me && !(S.me.state.assess || {})[w]); }
  // a bar on every student page while a check-in is open and not done
  function checkBar() {
    if (!S.me || (isTeacher() && route()[0] === 't') || !checkDue() || route()[0] === 'check') return '';
    return '<div class="fix-bar check-bar" role="status"><span>📋 <b>' + (checkOpen() === 'pre' ? 'Unit check-in' : 'End-of-unit check-in') + '.</b> About 10 minutes. ' + (checkOpen() === 'pre' ? 'It shows what you already know. It is not graded.' : 'Show how much you have learned!') + '</span><a class="btn small" href="#/check">Start</a></div>';
  }
  function viewCheck() {
    var d = S.check;
    if (!d) { API.call('assessGet', {}).then(function (r) { S.check = r; S.checkAns = S.checkAns || {}; if (route()[0] === 'check') render(); }).catch(function () { }); return '<div class="loading"><div class="spinner"></div></div>'; }
    var h = '<div class="check-page">' + (checkDue() && !isTeacher() ? '' : '<a class="back" href="#/map"><svg class="i"><use href="#i-arrow-left"/></svg> Quest Map</a>');
    if (S.checkDone) {
      var r = S.checkDone;
      h += '<div class="card center"><div class="p-celebrate">' + (r.postScore !== undefined ? '📈' : '✅') + '</div>';
      if (r.postScore !== undefined) {
        var gain = r.postScore - r.preScore;
        h += '<h1>Look how far you came!</h1><div class="grow-bars"><div><span>At the start</span><div class="xpbar big"><i style="width:' + Math.round(r.preScore / r.total * 100) + '%"></i></div><b>' + r.preScore + ' of ' + r.total + '</b></div>' +
          '<div><span>Now</span><div class="xpbar big team"><i style="width:' + Math.round(r.postScore / r.total * 100) + '%"></i></div><b>' + r.postScore + ' of ' + r.total + '</b></div></div>' +
          '<p class="big">' + (gain > 0 ? 'You grew by <b>' + gain + '</b> question' + (gain === 1 ? '' : 's') + '. That is real learning!' : 'You held steady. Your projects show what you can build!') + '</p>';
      } else h += '<h1>Check-in done!</h1><p class="big">' + (r.which === 'pre' ? 'Thanks! This shows your starting point. You will take one like it at the end to see how much you grew.' : 'Thanks for showing what you know!') + '</p>';
      return h + '<p><span class="chip gold">+' + R.XP.assess + ' XP</span></p><a class="btn primary big" href="#/map">Back to the map</a></div></div>';
    }
    if (!d.items) {
      return h + '<div class="card center"><h1>' + (d.open === 'off' ? 'No check-in is open right now' : 'You already finished this check-in') + '</h1><p class="muted">' + (d.mine.postScore !== undefined ? 'Start: ' + d.mine.preScore + ' of ' + d.mine.total + ' · Now: ' + d.mine.postScore + ' of ' + d.mine.total : 'Your teacher will open the next one.') + '</p><a class="btn primary" href="#/map">Back to the map</a></div></div>';
    }
    var pre = d.open === 'pre';
    h += '<h1>📋 ' + (pre ? 'Unit check-in' : 'End-of-unit check-in') + '</h1><div class="card"><p class="big">' + (pre ? 'This is not graded. It shows what you know BEFORE the unit, so we can see how much you grow.' : 'Same kind of questions as at the start. Take your time and show what you learned.') + '</p>' +
      '<p>Work on your own. If you do not know one yet, choose <b>I don’t know yet</b>. That is a fine answer' + (pre ? ', and an honest one helps your teacher' : '') + '.</p></div>' +
      '<form data-form="check" class="stack test-form">' + d.items.map(function (q, i) {
        var cur = S.checkAns[i];
        return '<fieldset class="tq"><legend>' + (i + 1) + '. ' + esc(q.q) + '</legend>' + (q.blocks ? '<pre class="blocks">' + esc(q.blocks) + '</pre>' : '') +
          q.c.concat(['I don’t know yet']).map(function (ch, ci) { var v = ci === 4 ? -1 : ci; return '<label class="tq-c' + (ci === 4 ? ' idk' : '') + '"><input type="radio" name="q' + i + '" value="' + v + '"' + (cur === v ? ' checked' : '') + '><span>' + esc(ch) + '</span></label>'; }).join('') + '</fieldset>';
      }).join('') + '<p class="muted small" id="check-left"></p><button class="btn primary big">Turn in my check-in</button></form></div>';
    return h;
  }

  // ---- teacher: the Growth report
  function grStudents() { var live = liveClassIds(); return (S.teacher ? S.teacher.students : []).filter(function (s) { return !s.isTeacher && (S.grAll ? live[s.classId] : s.classId === S.tClass); }); }
  function pct(n, d) { return d ? Math.round(n / d * 100) : null; }
  function pctT(v) { return v === null ? '–' : v + '%'; }
  function growthData() {
    var K = S.akey, ss = grStudents(), T = K.length;
    var pre = ss.filter(function (s) { return (s.state.assess || {}).pre; }), post = ss.filter(function (s) { return (s.state.assess || {}).post; }), both = post.filter(function (s) { return s.state.assess.pre; });
    var avg = function (list, w) { return list.length ? list.reduce(function (a, s) { return a + s.state.assess[w].score; }, 0) / list.length : null; };
    var right = function (list, w, i) { return list.filter(function (s) { return s.state.assess[w].ans[i] === K[i][w].a; }).length; };
    var items = K.map(function (it, i) {
      // the wrong answer chosen most often on the latest check-in taken
      var w = post.length ? 'post' : 'pre', list = post.length ? post : pre, counts = {};
      list.forEach(function (s) { var a = s.state.assess[w].ans[i]; if (a !== it[w].a) counts[a] = (counts[a] || 0) + 1; });
      var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
      return { i: i, k: it.k, s: it.s, from: it.from, pre: pct(right(pre, 'pre', i), pre.length), post: pct(right(post, 'post', i), post.length),
        miss: top === undefined ? '' : (+top === -1 ? 'I don’t know yet' : it[w].c[+top]), missN: top === undefined ? 0 : counts[top], missOf: list.length, q: it[w].q };
    });
    var byStd = {};
    items.forEach(function (x) { var b = byStd[x.s] = byStd[x.s] || { s: x.s, n: 0, pre: 0, post: 0, hasPre: x.pre !== null, hasPost: x.post !== null, skills: [], from: [] }; b.n++; b.pre += x.pre || 0; b.post += x.post || 0; b.skills.push(x.k); if (b.from.indexOf(x.from) < 0) b.from.push(x.from); });
    var stds = Object.keys(byStd).map(function (k) { var b = byStd[k]; b.pre = b.hasPre ? Math.round(b.pre / b.n) : null; b.post = b.hasPost ? Math.round(b.post / b.n) : null; return b; });
    var goalPts = S.grGoal === undefined ? 30 : S.grGoal, mastery = 80;
    var met = both.filter(function (s) { var a = s.state.assess, p0 = a.pre.score / T * 100, p1 = a.post.score / T * 100; return p1 >= mastery || p1 - p0 >= goalPts; }).length;
    return { n: ss.length, pre: pre, post: post, both: both, T: T, avgPre: avg(pre, 'pre'), avgPost: avg(post, 'post'), avgPreBoth: avg(both, 'pre'), avgPostBoth: avg(both, 'post'), items: items, stds: stds, goalPts: goalPts, mastery: mastery, met: met };
  }
  // unit standards the check-in does not test (they are judged through projects), and ones taught in only one quest
  function stdGaps() {
    var tested = {}; S.akey.forEach(function (it) { tested[it.s] = 1; });
    var count = {}; Object.keys(SQ_DLCS.lessons).forEach(function (l) { SQ_DLCS.lessons[l].s.forEach(function (x) { (count[x[0]] = count[x[0]] || []).push(l); }); });
    return { untested: Object.keys(count).filter(function (k) { return !tested[k]; }).sort(), thin: Object.keys(count).filter(function (k) { return count[k].length === 1; }).sort(), count: count };
  }
  function tGrowth() {
    var c = tc(), h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-chart"/></svg> Growth: unit check-ins</h1>' + (S.grAll ? '' : classPicker()) +
      '<div class="chip-tabs rv-scope"><button class="chip-tab' + (S.grAll ? '' : ' on') + '" data-act="gr-scope" data-all="0">This class</button><button class="chip-tab' + (S.grAll ? ' on' : '') + '" data-act="gr-scope" data-all="1">All classes</button></div></div></div>';
    if (!S.akey) { API.call('assessKey', {}).then(function (r) { S.akey = r.items; if (route()[1] === 'growth') render(); }).catch(function () { }); return h + '<div class="loading"><div class="spinner"></div></div>'; }
    var g = growthData(), gaps = stdGaps();
    // open / close for this class
    if (c && !S.grAll) {
      var st = c.assess || 'off';
      h += '<div class="card"><h2>Check-in for ' + esc(c.name) + '</h2><p class="small muted">The pre-check is open automatically for every class, so each student is taken to it the first time they sign in and cannot move on until they turn it in. Open the post-check after the last quest. Choose Closed to let students skip it. Students take each one once (about 10 minutes, 16 questions), and get +' + R.XP.assess + ' XP for finishing. The two check-ins ask different questions about the same 16 skills.</p>' +
        '<div class="row gr-open">' + [['off', 'Closed'], ['pre', 'Pre-check open'], ['post', 'Post-check open']].map(function (o) { return '<button class="btn' + (st === o[0] ? ' primary' : '') + '" data-act="gr-open" data-w="' + o[0] + '" data-class="' + c.id + '">' + (st === o[0] ? '● ' : '') + o[1] + '</button>'; }).join('') + '</div></div>';
    }
    var f1 = function (v) { return v === null ? '–' : (Math.round(v * 10) / 10) + ' / ' + g.T + ' (' + Math.round(v / g.T * 100) + '%)'; };
    h += '<div class="stats"><div class="stat"><b>' + g.pre.length + ' / ' + g.n + '</b><span>took the pre-check</span></div><div class="stat"><b>' + g.post.length + ' / ' + g.n + '</b><span>took the post-check</span></div>' +
      '<div class="stat"><b>' + (g.avgPre === null ? '–' : Math.round(g.avgPre / g.T * 100) + '%') + '</b><span>average at the start</span></div><div class="stat"><b>' + (g.avgPost === null ? '–' : Math.round(g.avgPost / g.T * 100) + '%') + '</b><span>average at the end</span></div>' +
      '<div class="stat"><b>' + (g.both.length ? (g.avgPostBoth - g.avgPreBoth >= 0 ? '+' : '') + Math.round((g.avgPostBoth - g.avgPreBoth) / g.T * 100) + ' pts' : '–') + '</b><span>average growth (' + g.both.length + ' took both)</span></div></div>';
    if (!g.pre.length && !g.post.length) return h + '<div class="card center"><h2>No check-ins yet</h2><p class="muted">Open the pre-check above. Results appear here as students finish.</p></div>';
    h += '<div class="card"><h2>🎯 Growth goal (SLG)</h2><p>Target: a student meets the goal if they score <b>' + g.mastery + '% or higher</b> on the post-check, or grow by <label class="gr-goal"><input type="number" min="5" max="80" step="5" value="' + g.goalPts + '" data-act="gr-goal" class="tiny-input"> percentage points</label> or more.</p>' +
      (g.both.length ? '<div class="xpbar big team"><i style="width:' + pct(g.met, g.both.length) + '%"></i></div><p class="big"><b>' + g.met + ' of ' + g.both.length + '</b> students (' + pct(g.met, g.both.length) + '%) met the goal.</p>' : '<p class="muted">This fills in once students have taken both check-ins.</p>') +
      '<div class="row"><button class="btn primary" data-act="gr-copy" data-what="slg"><svg class="i"><use href="#i-clipboard"/></svg> Copy SLG summary (no student names)</button><button class="btn" data-act="gr-copy" data-what="csv"><svg class="i"><use href="#i-clipboard"/></svg> Copy student scores (for your records)</button></div></div>';
    // by standard
    var flag = function (b) { return b.post !== null ? (b.post < 60 ? ['bad', 'Reteach'] : b.post < 75 ? ['mid', 'Review'] : ['ok', 'Solid']) : (b.pre < 35 ? ['mid', 'New to most'] : b.pre >= 70 ? ['ok', 'Already known'] : ['', 'Some know it']); };
    h += '<div class="card"><h2>By standard</h2><p class="small muted">' + (g.post.length ? 'Red = under 60% on the post-check: reteach. Yellow = under 75%: review.' : 'Before the unit: what students already know, and what is new to most of them.') + '</p><div class="table-wrap"><table class="gc-grade-table gr-table"><tr><th>Standard</th><th>Skills checked</th><th>Start</th><th>End</th><th>Change</th><th></th></tr>' +
      g.stds.sort(function (a, b) { return (a.post === null ? a.pre : a.post) - (b.post === null ? b.pre : b.post); }).map(function (b) { var fl = flag(b);
        return '<tr><td><b>6-8.' + esc(b.s) + '</b><div class="small muted">' + esc(SQ_DLCS.standards[b.s]) + '</div></td><td class="small">' + esc(b.skills.join(', ')) + '<div class="muted">taught in ' + b.from.map(function (x) { return 'Q' + R.NODE[x].tier; }).join(', ') + '</div></td><td>' + pctT(b.pre) + '</td><td>' + pctT(b.post) + '</td><td>' + (b.pre !== null && b.post !== null ? (b.post - b.pre >= 0 ? '+' : '') + (b.post - b.pre) : '–') + '</td><td><span class="gr-flag ' + fl[0] + '">' + fl[1] + '</span></td></tr>'; }).join('') + '</table></div></div>';
    // by question
    h += '<div class="card"><h2>By question</h2><p class="small muted">Lowest first. The answer students chose most often when they got it wrong shows what they are thinking.</p><div class="table-wrap"><table class="gc-grade-table gr-table"><tr><th>Skill</th><th>Start</th><th>End</th><th>Most common wrong answer (' + (g.post.length ? 'post' : 'pre') + '-check)</th></tr>' +
      g.items.slice().sort(function (a, b) { return (a.post === null ? a.pre : a.post) - (b.post === null ? b.pre : b.post); }).map(function (x) {
        return '<tr><td><b>' + esc(x.k) + '</b><div class="small muted">' + (x.i + 1) + '. ' + esc(x.q) + '</div></td><td>' + pctT(x.pre) + '</td><td>' + pctT(x.post) + '</td><td class="small">' + (x.missN ? '“' + esc(x.miss) + '” <span class="muted">(' + x.missN + ' of ' + x.missOf + ')</span>' : '<span class="muted">none</span>') + '</td></tr>'; }).join('') + '</table></div></div>';
    // coverage
    h += '<div class="card"><h2>Standards coverage</h2><p><b>Not on the check-in (' + gaps.untested.length + '):</b> these are shown through projects, so judge them with the project rubrics.</p><ul class="small">' + gaps.untested.map(function (k) { return '<li><b>6-8.' + esc(k) + '</b> ' + esc(SQ_DLCS.standards[k]) + ' <span class="muted">(' + gaps.count[k].map(function (l) { return 'Q' + R.NODE[l].tier; }).join(', ') + ')</span></li>'; }).join('') + '</ul>' +
      '<p><b>Taught in only one quest (' + gaps.thin.length + '):</b> thin coverage. A student who misses or rushes that quest never meets the standard, and students on other paths may not see it at all.</p><ul class="small">' + gaps.thin.map(function (k) { var l = gaps.count[k][0]; return '<li><b>6-8.' + esc(k) + '</b> only in Quest ' + R.NODE[l].tier + ', ' + esc(title(l)) + (R.NODE[l].branch === 'games' || R.NODE[l].branch === 'stories' || R.NODE[l].branch === 'apps' ? ' <span class="gr-flag mid">one path only</span>' : '') + '</li>'; }).join('') + '</ul></div>';
    // students
    h += '<div class="card"><h2>Students</h2><div class="table-wrap"><table class="gc-grade-table gr-table"><tr><th>Student</th>' + (S.grAll ? '<th>Class</th>' : '') + '<th>Start</th><th>End</th><th>Growth</th><th></th></tr>' +
      grStudents().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) { var a = s.state.assess || {}, p0 = a.pre ? a.pre.score : null, p1 = a.post ? a.post.score : null;
        return '<tr><td><a href="#/t/student/' + encodeURIComponent(s.email) + '">' + esc(s.name) + '</a></td>' + (S.grAll ? '<td class="small">' + esc(classNameOf(s.classId)) + '</td>' : '') + '<td>' + (p0 === null ? '<span class="muted">not taken</span>' : p0 + ' / ' + g.T) + '</td><td>' + (p1 === null ? '<span class="muted">not taken</span>' : p1 + ' / ' + g.T) + '</td><td>' + (p0 !== null && p1 !== null ? '<b>' + (p1 - p0 >= 0 ? '+' : '') + (p1 - p0) + '</b>' : '–') + '</td>' +
          '<td>' + (a.pre || a.post ? '<button class="linklike small" data-act="gr-reset" data-email="' + esc(s.email) + '" data-w="' + (a.post ? 'post' : 'pre') + '">let them retake the ' + (a.post ? 'post' : 'pre') + '-check</button>' : '') + '</td></tr>'; }).join('') + '</table></div></div>';
    return h;
  }
  function growthMarkdown() {
    var g = growthData(), gaps = stdGaps(), c = tc(), L2 = [];
    var p = function (v) { return v === null ? 'n/a' : Math.round(v / g.T * 100) + '%'; };
    L2.push('# Scratch unit: student growth (pre-check and post-check)', '', 'Scope: ' + (S.grAll ? 'all classes' : (c ? c.name : '')) + ' · ' + g.n + ' students · ' + g.T + ' questions per check-in, matched by skill and standard (MA DLCS grades 6-8).', '');
    L2.push('## Results', '- Took the pre-check: ' + g.pre.length + ' of ' + g.n, '- Took the post-check: ' + g.post.length + ' of ' + g.n, '- Average at the start: ' + p(g.avgPre), '- Average at the end: ' + p(g.avgPost));
    if (g.both.length) L2.push('- Students who took both: ' + g.both.length + '. Their average went from ' + p(g.avgPreBoth) + ' to ' + p(g.avgPostBoth) + ' (' + (g.avgPostBoth - g.avgPreBoth >= 0 ? '+' : '') + Math.round((g.avgPostBoth - g.avgPreBoth) / g.T * 100) + ' percentage points).', '- Growth goal: ' + g.mastery + '% or higher on the post-check, or growth of ' + g.goalPts + ' percentage points or more. Met by ' + g.met + ' of ' + g.both.length + ' students (' + pct(g.met, g.both.length) + '%).');
    L2.push('', '## By standard', '| Standard | Skills checked | Start | End | Change |', '|---|---|---|---|---|');
    g.stds.forEach(function (b) { L2.push('| 6-8.' + b.s + ' ' + SQ_DLCS.standards[b.s] + ' | ' + b.skills.join(', ') + ' | ' + pctT(b.pre) + ' | ' + pctT(b.post) + ' | ' + (b.pre !== null && b.post !== null ? (b.post - b.pre >= 0 ? '+' : '') + (b.post - b.pre) : 'n/a') + ' |'); });
    var weak = g.stds.filter(function (b) { return (b.post === null ? b.pre : b.post) < 60; });
    L2.push('', '## Areas to improve instruction', weak.length ? weak.map(function (b) { return '- 6-8.' + b.s + ' (' + b.skills.join(', ') + '): ' + pctT(b.post === null ? b.pre : b.post) + ' correct' + (b.post === null ? ' before the unit' : ' after the unit') + '. Taught in ' + b.from.map(function (x) { return 'Quest ' + R.NODE[x].tier; }).join(', ') + '.'; }).join('\n') : '- No standard was under 60%.');
    L2.push('', '## Questions missed most', g.items.slice().sort(function (a, b) { return (a.post === null ? a.pre : a.post) - (b.post === null ? b.pre : b.post); }).slice(0, 5).map(function (x) { return '- ' + x.k + ' (6-8.' + x.s + '): ' + pctT(x.post === null ? x.pre : x.post) + ' correct.' + (x.missN ? ' Most common wrong answer: "' + x.miss + '" (' + x.missN + ' of ' + x.missOf + ').' : ''); }).join('\n'));
    L2.push('', '## Standards coverage', 'Not on the check-in (assessed through project rubrics): ' + gaps.untested.map(function (k) { return '6-8.' + k; }).join(', ') + '.', 'Taught in only one quest (thin coverage): ' + gaps.thin.map(function (k) { return '6-8.' + k + ' (Quest ' + R.NODE[gaps.count[k][0]].tier + ')'; }).join(', ') + '.');
    return L2.join('\n');
  }
  function growthCSV() {
    var T = S.akey.length;
    return ['Student,Class,Pre (of ' + T + '),Post (of ' + T + '),Growth'].concat(grStudents().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) { var a = s.state.assess || {}, p0 = a.pre ? a.pre.score : '', p1 = a.post ? a.post.score : '';
      return '"' + s.name.replace(/"/g, '') + '","' + classNameOf(s.classId).replace(/"/g, '') + '",' + p0 + ',' + p1 + ',' + (p0 !== '' && p1 !== '' ? p1 - p0 : ''); })).join('\n');
  }

  // ------------------------------------------------------------ class
  function viewClass() {
    return '<div class="class-page"><h1><svg class="i"><use href="#i-users"/></svg> ' + esc(S.cls.name) + '</h1><div id="goal-box"></div>' + wizardCard() + '<div id="class-box">' + (S.view ? classBody(S.view) : '<div class="loading"><div class="spinner"></div></div>') + '</div></div>';
  }
  function goalBar(v) {
    var goal = v.cls.classGoal;
    if (!goal) return '';
    var pct = Math.min(100, Math.round(v.classXP / goal * 100));
    return '<div class="card goalbar"><div class="eyebrow"><svg class="i"><use href="#i-target"/></svg> Class Quest Goal</div><div class="xpbar big team"><i style="width:' + pct + '%"></i></div><p><b>' + fmtN(v.classXP) + '</b> / ' + fmtN(goal) + ' XP together' + (pct >= 100 ? ' — <svg class="i"><use href="#i-sparkles"/></svg> GOAL REACHED!' : '') + '</p><p class="muted small">Every XP anyone earns helps the whole class.</p></div>';
  }
  function classBody(v) {
    var ms = v.members.filter(function (m) { return !m.teacher; });
    var lb = v.cls.showLeaderboard;
    ms.sort(lb ? function (a, b) { return b.xp - a.xp; } : function (a, b) { return a.name.localeCompare(b.name); });
    var h = '<p class="muted">' + ms.length + ' adventurers' + (lb ? ' · sorted by XP' : '') + '</p><div class="hall">';
    ms.forEach(function (m, i) {
      h += '<div class="hall-card' + (S.me && m.name === S.me.name ? ' me' : '') + '">' + (lb && i < 3 ? '<span class="medal">' + ['🥇', '🥈', '🥉'][i] + '</span>' : '') + A.svg(m.avatar, 88) +
        '<b>' + esc(m.name) + (m.wiz ? ' <span title="Quest Wizard">🧙</span>' : '') + '</b>' + (A.titleText(m.avatar) ? '<span class="np-title sm">' + esc(A.titleText(m.avatar)) + '</span>' : '') + '<span>Lv ' + m.level + ' · ' + esc(m.rank) + '</span><span class="muted small"><svg class="i"><use href="#i-pin"/></svg> ' + esc(title(m.current)) + '</span><span class="muted small"><svg class="i"><use href="#i-award"/></svg> ' + m.badges + ' · <svg class="i"><use href="#i-check"/></svg> ' + m.done.length + ' quests</span></div>';
    });
    return h + '</div>';
  }

  // ============================================================ TEACHER
  function liveClassIds() { var o = {}; ((S.teacher || {}).classes || []).forEach(function (c) { if (!c.archived) o[c.id] = c; }); return o; }
  function pendingList(all) {
    var out = [];
    if (!S.teacher) return out;
    var live = all ? liveClassIds() : null;
    S.teacher.students.forEach(function (s) {
      if (all ? !live[s.classId] || s.isTeacher : (S.tClass && s.classId !== S.tClass)) return;
      Object.keys(s.state.nodes).forEach(function (id) { if (s.state.nodes[id].status === 'submitted') out.push({ s: s, id: id, ns: s.state.nodes[id] }); });
    });
    return out.sort(function (a, b) { return (a.ns.submittedAt || 0) - (b.ns.submittedAt || 0); });
  }
  // Teacher saves: say "saved" straight away and keep going; the save and a data refresh happen behind.
  // (An error still shows a message, and the refresh puts the page back in line with what was saved.)
  function refreshSoon() {
    return loadTeacher().then(function () {
      var a = document.activeElement;
      if (route()[0] === 't' && route()[1] !== 'screen' && !document.querySelector('.modal-wrap') && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'submit')) { var y = window.scrollY; render(); window.scrollTo(0, y); }
    }).catch(function () { });
  }
  function bgSave(promise, okMsg) {
    if (okMsg) toast(okMsg);
    promise.then(refreshSoon, refreshSoon);
    return Promise.resolve();
  }
  function loadTeacher() {
    return call('teacherData').then(function (d) {
      S.teacher = d;
      revApplyLocal(); // decisions still saving stay decided
      S.boot.settings = d.settings;
      if (!S.tClass || !d.classes.some(function (c) { return c.id === S.tClass; })) {
        var act = d.classes.filter(function (c) { return !c.archived; })[0];
        S.tClass = act ? act.id : null;
      }
    });
  }
  function tc() { return S.teacher && S.teacher.classes.filter(function (c) { return c.id === S.tClass; })[0]; }
  function classPicker() {
    if (!S.teacher.classes.length) return '';
    return '<label class="class-pick">Class: <select data-act="t-class">' + S.teacher.classes.filter(function (c) { return !c.archived || c.id === S.tClass; }).map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === S.tClass ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('') + '</select></label>';
  }
  function renderTeacher(r) {
    if (!S.teacher) {
      $app.innerHTML = header() + '<main><div class="loading"><div class="spinner"></div>Loading classes…</div></main>';
      loadTeacher().then(function () { render(); });
      return;
    }
    var page = r[1] || 'dash', body;
    if (!S.teacher.classes.length && ['lessons', 'lesson', 'classroom', 'standards', 'feedback'].indexOf(page) < 0) body = tWelcome();
    else if (page === 'review') body = tReview();
    else if (page === 'map') body = tMap();
    else if (page === 'lessons') body = tLessons();
    else if (page === 'lesson' && L[r[2]]) body = viewQuest(r[2], true);
    else if (page === 'classes') body = tClasses();
    else if (page === 'standards') body = tStandards();
    else if (page === 'feedback') body = tFeedback();
    else if (page === 'growth') body = tGrowth();
    else if (page === 'classroom') body = tClassroom();
    else if (page === 'student') body = tStudent(decodeURIComponent(r[2] || ''));
    else if (page === 'projector') body = tProjector();
    else if (page === 'screen') body = tScreen();
    else body = tDash();
    if (page === 'screen') { $app.innerHTML = body; document.body.classList.add('cs-on'); csStart(); return; }
    $app.innerHTML = (page === 'projector' ? '' : header()) + '<main class="' + (page === 'projector' ? 'projector' : 'teacher') + '">' + body + '</main>';
    afterRender(r);
  }
  // Where the data lives, backups, and a way to reconnect the right sheet (owner only; not in the demo)
  function tData() {
    if (API.demo) return '';
    if (S.dataInfo === undefined) {
      S.dataInfo = null;
      API.call('dataInfo', {}).then(function (d) { S.dataInfo = d; if (route()[0] === 't') render(); }).catch(function () { S.dataInfo = false; });
    }
    var d = S.dataInfo; if (!d) return '';
    var cur = d.current || {}, better = (d.others || []).filter(function (o) { return o.students > (cur.students || 0); }).sort(function (a, b) { return b.students - a.students; })[0];
    var row = function (o) { return '<a href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.name) + ' <svg class="i"><use href="#i-external"/></svg></a> · ' + o.classes + ' class' + (o.classes === 1 ? '' : 'es') + ', ' + o.students + ' student' + (o.students === 1 ? '' : 's'); };
    var h = '<div class="card data-card"><h2><svg class="i"><use href="#i-save"/></svg> Your data</h2>';
    if (cur.error) h += '<div class="banner ret">The app cannot open its data sheet right now. If this keeps happening, reconnect it below.</div>';
    else h += '<p>Everything is saved in: ' + row(cur) + '</p>';
    if (better) h += '<div class="banner ret"><b>This sheet has fewer students than another one this app has used.</b> ' + row(better) + ' <button class="btn small primary" data-act="data-use" data-id="' + esc(better.id) + '">Use that one</button></div>';
    h += '<p class="small"><b>Backups</b> (a copy is made about once a week): ' + ((d.backups || []).length ? d.backups.slice().reverse().map(function (b) { return '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.day) + '</a> (' + b.students + ')'; }).join(' · ') : 'none yet') + ' <button class="btn tiny ghost" data-act="data-backup">Back up now</button></p>';
    if ((d.others || []).length) h += '<details class="p-more"><summary>Other data sheets this app has used</summary><ul class="small">' + d.others.map(function (o) { return '<li>' + row(o) + ' <button class="btn tiny" data-act="data-use" data-id="' + esc(o.id) + '">Use this one</button></li>'; }).join('') + '</ul></details>';
    var mp = S.mergePreview;
    h += '<details class="p-more" open><summary>Some classes or students missing? Combine with another data sheet (safest)</summary><p class="small">Use this when the app started a new, empty sheet and some students have worked in it since. It brings every class and student from the other sheet into the one you are using now. A student who is in both keeps the best of each quest from either sheet. <b>Nothing is removed, nobody goes back to the beginning,</b> and a backup copy is made first. Open Google Drive, search for <b>Scratch Quest Data</b>, open the other sheet (the one with your missing students in its Students tab), and paste its link.</p>' +
      '<form data-form="data-merge" class="row"><input name="sheet" placeholder="https://docs.google.com/spreadsheets/d/…" required style="flex:1;min-width:16em" value="' + esc(S.mergeSheet || '') + '"><button class="btn">Check what it would add</button></form>' +
      (mp ? '<div class="banner done"><b>From “' + esc(mp.from.name) + '”</b> (' + mp.from.classes + ' classes, ' + mp.from.students + ' students): this would add <b>' + mp.report.added + '</b> student' + (mp.report.added === 1 ? '' : 's') + (mp.report.classes.length ? ' and the class' + (mp.report.classes.length === 1 ? '' : 'es') + ' <b>' + mp.report.classes.map(esc).join(', ') + '</b>' : '') + ', and combine progress for <b>' + mp.report.combined + '</b> student' + (mp.report.combined === 1 ? '' : 's') + ' who ' + (mp.report.combined === 1 ? 'is' : 'are') + ' in both. ' + mp.report.same + ' already match. ' +
        (mp.report.added + mp.report.combined ? '<button class="btn primary" data-act="data-merge-go">Combine now</button>' : 'There is nothing new to bring in.') + '</div>' : '') + '</details>';
    h += '<details class="p-more"><summary>Switch to a different data sheet instead (replaces what students see)</summary><p class="small">Open Google Drive and search for <b>Scratch Quest Data</b>. Open the one that has your students in its Students tab, copy the link from the address bar, and paste it here. Nothing is deleted; this only tells the app which sheet to use. <b>Work saved in the sheet you are using now will not show after switching</b>, so use Combine above if students have worked in it.</p>' +
      '<form data-form="data-reconnect" class="row"><input name="sheet" placeholder="https://docs.google.com/spreadsheets/d/…" required style="flex:1;min-width:16em"><button class="btn primary">Reconnect</button></form></details></div>';
    return h;
  }
  function tWelcome() {
    return '<div class="card narrow"><h1>Welcome, teacher!</h1><h2>Option 1: Import from Google Classroom</h2><p>Bring in a class roster. Students are added automatically and don\'t need a code.</p><a class="btn primary" href="#/t/classroom"><svg class="i"><use href="#i-school"/></svg> Import from Google Classroom</a>' +
      '<h2 style="margin-top:20px">Option 2: Make a class</h2><p>You\'ll get a <b>class code</b> students type in to join.</p>' + createClassForm() + '</div>' + tData();
  }
  function createClassForm() {
    return '<form data-form="create-class" class="row"><input name="name" placeholder="Class name, e.g. Period 3" maxlength="40" required><button class="btn primary">+ Create class</button></form>';
  }
  function classStudents() {
    return S.teacher.students.filter(function (s) { return s.classId === S.tClass && !s.isTeacher; });
  }
  // a Dashboard section that opens and closes, and stays the way the teacher left it
  function dashSec(key, title, sub, inner) {
    var open = (S.dashOpen || {})[key];
    return '<details class="card dash-sec" data-sec="' + key + '"' + (open ? ' open' : '') + '><summary><b>' + title + '</b> <span class="muted small">' + esc(sub) + '</span></summary><div class="dash-in">' + inner + '</div></details>';
  }
  function tDash() {
    var c = tc(), ss = classStudents();
    var pend = pendingList();
    var avgLv = ss.length ? (ss.reduce(function (a, s) { return a + s.profile.level; }, 0) / ss.length).toFixed(1) : '—';
    var totalXP = ss.reduce(function (a, s) { return a + s.profile.xp; }, 0);
    var active = ss.filter(function (s) { return s.updated && Date.now() - s.updated < 7 * 864e5; }).length;
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-chart"/></svg> ' + esc(c.name) + '</h1>' + classPicker() + '</div><div class="t-actions"><a class="btn primary big cs-launch" href="#/t/screen"><svg class="i"><use href="#i-monitor"/></svg> Class Screen</a><div class="code-card"><span>Class code</span><b>' + esc(c.code) + '</b><button class="btn small" data-act="t-projector"><svg class="i"><use href="#i-monitor"/></svg> Projector map</button></div></div></div>';
    h += '<div class="stats"><div class="stat"><b>' + ss.length + '</b><span>students</span></div><div class="stat"><b>' + avgLv + '</b><span>average level</span></div>' +
      '<div class="stat"><b>' + fmtN(totalXP) + '</b><span>class XP' + (c.classGoal ? ' / ' + fmtN(c.classGoal) + ' goal' : '') + '</span></div>' +
      '<div class="stat"><b>' + active + '</b><span>active this week</span></div>' +
      '<a class="stat link" href="#/t/review"><b>' + pend.length + '</b><span>waiting for review <svg class="i"><use href="#i-arrow-right"/></svg></span></a></div>';
    if (c.openThrough < R.MAX_TIER) h += '<div class="banner lock"><svg class="i"><use href="#i-clock"/></svg> Pacing gate: students can work through quest tier <b>' + c.openThrough + '</b> (' + esc(tierName(c.openThrough)) + '). <a href="#/t/classes">Change</a></div>';
    h = h.replace('<div class="stats">', '<div id="t-helpbox"></div><div class="stats">'); setTimeout(tHelpStart, 0);
    h += dashSec('assign', '📝 Assignments & grades', c.courseId ? (c.posted && Object.keys(c.posted).length ? Object.keys(c.posted).length + ' quests posted' : 'nothing posted yet') : 'not linked to Classroom',
      (S.gc && S.gc.msg ? '<div class="banner done small">' + S.gc.msg + '</div>' : '') +
      (c.courseId
        ? '<div class="row between wrap dash-gc"><span class="small">Linked to <b>' + esc(c.courseName || 'Classroom') + '</b>' + (c.syncedAt ? ' · roster synced ' + ago(c.syncedAt) : '') + '</span><button class="btn small" data-act="gc-import" data-course="' + esc(c.courseId) + '" data-style="' + esc(c.nameStyle || 'initial') + '"><svg class="i"><use href="#i-refresh"/></svg> Sync roster</button></div>' + gcAssignHTML(c, true)
        : '<p>This class isn’t linked to Google Classroom yet. <a class="btn small primary" href="#/t/classroom">Link or import it</a></p>'));
    h += dashSec('settings', '⚙️ Class settings', 'pacing, approval, Wizards, arcade and more', classSetHTML(c));
    h += tWizardCard(ss);
    h += tArcadeCard(c); tArcadeLoad(c);
    if (!ss.length) return h + '<div class="card"><h2>No students yet</h2><p>Have students open this web app and enter code <b class="code">' + esc(c.code) + '</b>.</p></div>';
    // progress grid
    h += '<div class="card"><div class="row between"><h2>Progress grid</h2><span class="legend-inline"><span class="cell s-done"></span>done <span class="cell s-submitted"></span>turned in <span class="cell s-returned"></span>sent back <span class="cell s-started"></span>working <span class="cell s-available"></span>ready <span class="cell s-locked"></span>locked</span></div><div class="grid-scroll"><table class="pgrid"><thead><tr><th>Student</th><th>Lv</th><th>XP</th>';
    R.NODES.forEach(function (n) { h += '<th class="gcol" style="--c:' + R.BRANCHES[n.branch].color + '" title="' + esc(title(n.id)) + '"><span>' + n.id.toUpperCase() + '</span></th>'; });
    h += '<th>Last active</th></tr></thead><tbody>';
    ss.sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (s) {
      h += '<tr><td><a class="stu" href="#/t/student/' + encodeURIComponent(s.email) + '">' + A.svg(s.state.avatar, 28) + esc(s.name) + '</a></td><td>' + s.profile.level + '</td><td>' + fmtN(s.profile.xp) + '</td>';
      R.NODES.forEach(function (n) {
        var st = R.nodeStatus(s.state, n.id, c);
        var ns = s.state.nodes[n.id];
        var extra = ns && ns.challenge ? '<svg class="i"><use href="#i-zap"/></svg>' : '';
        h += '<td><span class="cell s-' + st + '" title="' + esc(title(n.id) + ': ' + statusWord(st)) + '">' + extra + '</span></td>';
      });
      h += '<td class="muted small">' + ago(s.updated) + '</td></tr>';
    });
    h += '</tbody></table></div><p class="muted small">Columns follow the tree: T = Sprite Meadow, G/S/A = Games/Stories/Apps, M = Debug Caves, F = Showcase Castle. <svg class="i"><use href="#i-zap"/></svg> = did the bonus challenge. Click a name for details, badges and bonus XP.</p></div>';
    return h;
  }
  function tierName(t) {
    return R.NODES.filter(function (n) { return n.tier === t; }).map(function (n) { return title(n.id); }).join(' / ');
  }
  // ---- Review queue: one student at a time, built for speed.
  // A decision moves straight to the next student (no reload). Decisions wait a moment (so Undo works),
  // then save together in one request in the background. The next student's project is already loading
  // behind the current one.
  function revKey(it) { return it.s.email + '|' + it.id; }
  function revItems() {
    var list = pendingList(revAll()), skip = S.revSkip || [];
    var first = list.filter(function (it) { return skip.indexOf(revKey(it)) < 0; });
    // an undone decision comes back first
    if (S.revFront) first.sort(function (a, b) { return (revKey(b) === S.revFront) - (revKey(a) === S.revFront); });
    var later = list.filter(function (it) { return skip.indexOf(revKey(it)) >= 0; }).sort(function (a, b) { return skip.indexOf(revKey(a)) - skip.indexOf(revKey(b)); });
    return first.concat(later);
  }
  function tReview() {
    var list = revItems();
    var rc = tc(), canGrade = rc && rc.courseId && Object.keys(rc.posted || {}).length;
    var nAll = pendingList(true).length, nOne = pendingList(false).length, linked = gcLinked().length;
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-inbox"/></svg> Review queue</h1>' + (revAll() ? '' : classPicker()) +
      '<div class="chip-tabs rv-scope"><button class="chip-tab' + (revAll() ? '' : ' on') + '" data-act="rv-scope" data-all="0">This class <span class="pill">' + nOne + '</span></button>' +
      '<button class="chip-tab' + (revAll() ? ' on' : '') + '" data-act="rv-scope" data-all="1">All classes <span class="pill">' + nAll + '</span></button></div></div>' +
      '<div class="t-actions">' + (canGrade ? '<a class="btn" href="#/t/classroom"><svg class="i"><use href="#i-send"/></svg> Send this class’s grades</a>' : '') +
      (linked ? '<button class="btn primary" data-act="gc-grades-all"><svg class="i"><use href="#i-send"/></svg> Send grades for all classes</button>' : '') + '</div></div>';
    h += '<div id="rv-status" class="rv-status" role="status"></div>';
    var backs = [];
    (S.teacher ? S.teacher.students : []).forEach(function (st) {
      if (revAll() ? !liveClassIds()[st.classId] : (S.tClass && st.classId !== S.tClass)) return;
      Object.keys(st.state.nodes).forEach(function (id) { var x = st.state.nodes[id]; if (x.status === 'returned' && R.NODE[id]) backs.push({ s: st, id: id, ns: x }); });
    });
    var backHTML = backs.length ? '<details class="card rv-backs"' + (backs.some(function (x) { return !x.ns.ackAt; }) ? ' open' : '') + '><summary><b>↩️ Sent back, not fixed yet: ' + backs.length + '</b> <span class="muted small">' + backs.filter(function (x) { return !x.ns.ackAt; }).length + ' have not seen it yet</span></summary><ul class="wiz-list">' +
      backs.sort(function (a, b) { return (a.ns.ackAt ? 1 : 0) - (b.ns.ackAt ? 1 : 0) || (a.ns.reviewedAt || 0) - (b.ns.reviewedAt || 0); }).map(function (x) {
        return '<li><span><b>' + esc(x.s.name) + '</b> · Quest ' + R.NODE[x.id].tier + ' ' + esc(title(x.id)) + (x.ns.feedback ? '<div class="small muted">“' + esc(x.ns.feedback) + '”</div>' : '') + '</span>' +
          '<span class="chip' + (x.ns.ackAt ? ' gold' : '') + '">' + (x.ns.ackAt ? '✓ saw it ' + ago(x.ns.ackAt) : 'not seen yet · sent ' + ago(x.ns.reviewedAt)) + '</span></li>';
      }).join('') + '</ul><p class="small muted">A student sees a screen they must answer the next time Scratch Quest is open, and a red bar stays on every page until they turn it in again.</p></details>' : '';
    if (!list.length) return h + backHTML + '<div class="card center"><h2>All caught up! <svg class="i"><use href="#i-sparkles"/></svg></h2><p class="muted">Turned-in quests appear here. Approve them to award the quest XP and unlock the next quest.</p></div>';
    h += '<div class="rv-bar"><b id="rv-count">' + revCountText(list.length) + '</b><span class="muted small">Keys: <kbd>A</kbd> approve · <kbd>S</kbd> send back · <kbd>→</kbd> skip</span></div>';
    h += '<div id="rv-stage">' + gradeCard(list[0], false) + (list[1] ? gradeCard(list[1], true) : '') + '</div>';
    h += '<div id="rv-next" class="rv-next">' + revUpNext(list) + '</div>';
    return h + backHTML;
  }
  // a quest's points for the class being reviewed (as posted to Classroom, else the class's lesson or project points)
  function questMaxUI(id, classId) {
    var c = (classId && liveClassIds()[classId]) || tc() || {}, p = (c.posted || {})[R.NODE[id].tier];
    if (p && p.points > 0) return p.points;
    var v = R.isProject(id) ? c.gcPointsProject : c.gcPoints;
    return v > 0 ? +v : (R.isProject(id) ? R.POINTS.project : R.POINTS.lesson);
  }
  function fmtPts(x) { return (Math.round(x * 10) / 10) + (Math.round(x * 10) / 10 === 1 ? ' point' : ' points'); }
  function revCountText(n) { return n + ' to review' + (revAll() ? ' in all classes' : ''); }
  // review every class in one run (remembered between visits)
  function revAll() {
    if (S.revAllOn === undefined) { try { S.revAllOn = localStorage.getItem('sq-rev-all') === '1'; } catch (e) { S.revAllOn = false; } }
    return S.revAllOn && Object.keys(liveClassIds()).length > 1;
  }
  function classNameOf(id) { var c = ((S.teacher || {}).classes || []).filter(function (k) { return k.id === id; })[0]; return c ? c.name : ''; }
  // classes linked to Classroom with at least one posted quest
  function gcLinked() { return ((S.teacher || {}).classes || []).filter(function (c) { return !c.archived && c.courseId && Object.keys(c.posted || {}).length; }); }
  // Send approved grades for every linked class, one class at a time (each is its own request, so a big
  // school never runs into Google's time limit). Progress and results show in a window.
  function gcSendAll() {
    var list = gcLinked(), ret = !!S.gcReturn, rows = [], i = 0;
    if (!list.length) { toast('No class is linked to Classroom with posted quests yet.'); return; }
    var draw = function (done) {
      modal('<h2><svg class="i"><use href="#i-send"/></svg> ' + (done ? 'Grades sent for all classes' : 'Sending grades… ' + Math.min(i + 1, list.length) + ' of ' + list.length) + '</h2>' +
        '<table class="gc-grade-table"><tr><th>Class</th><th>Sent</th><th>Already there</th><th>Waiting for review</th><th>Not finished</th></tr>' + list.map(function (c, k) {
          var r = rows[k];
          if (!r) return '<tr><td><b>' + esc(c.name) + '</b></td><td colspan="4" class="muted">' + (k === i && !done ? '<span class="spinner sm"></span> sending…' : 'waiting') + '</td></tr>';
          if (r.error) return '<tr><td><b>' + esc(c.name) + '</b><div class="small gc-note">' + esc(r.error) + '</div></td><td colspan="4">not sent</td></tr>';
          var sum = function (f) { return r.results.reduce(function (a, x) { return a + (x[f] || 0); }, 0); }, notes = r.results.filter(function (x) { return x.note || x.failed; });
          return '<tr><td><b>' + esc(c.name) + '</b>' + notes.map(function (x) { return '<div class="small gc-note">Quest' + (x.fork ? 's ' + gcSpan(x.fork) : ' ' + x.tier) + ': ' + esc(x.note || (x.failed + ' could not be saved')) + '</div>'; }).join('') + (r.partial ? '<div class="small gc-note">Not finished: send again.</div>' : '') + '</td>' +
            '<td>' + sum('graded') + '</td><td>' + sum('same') + '</td><td>' + sum('waiting') + '</td><td>' + sum('notDone') + '</td></tr>';
        }).join('') + '</table>' + (done ? '<p class="small muted">' + (ret ? 'Grades were returned, so students can see them.' : 'Grades are in Classroom as drafts-with-grades. Return them there (or tick “Also return them”) for students to see.') + '</p><div class="row"><button class="btn primary" data-act="close-modal">OK</button></div>' : '<p class="small muted">Keep this window open. One class at a time.</p>'), 'wide must');
    };
    var next = function () {
      if (i >= list.length) { S.gcAllBusy = false; var m = document.querySelector('.modal.must'); if (m) m.classList.remove('must'); draw(true); document.querySelector('.modal').classList.remove('must'); SQ_SOUND.play('correct'); return; }
      draw(false);
      API.call('classroomGrades', { classId: list[i].id, returnGrades: ret, late50: S.gcLate !== false }).then(function (r) { rows[i] = r; }, function (e) { rows[i] = { error: String(e && e.message || e).slice(0, 200) }; }).then(function () { i++; next(); });
    };
    S.gcAllBusy = true; next();
  }
  function revUpNext(list) {
    var rest = list.slice(1, 9);
    return rest.length ? '<span class="muted small">Up next:</span> ' + rest.map(function (it) { return '<span class="chip">' + esc(it.s.name) + ' · Q' + R.NODE[it.id].tier + (revAll() ? ' · ' + esc(classNameOf(it.s.classId)) : '') + '</span>'; }).join(' ') + (list.length > 9 ? ' <span class="muted small">+' + (list.length - 9) + ' more</span>' : '') : '';
  }
  // one student's card: the project playing on the left, the rubric and decision on the right
  function gradeCard(it, waiting) {
    var s = it.s, ns = it.ns, B = br(it.id), Ls = L[it.id] || {}, tested = !!(ns.test && ns.test.pass);
    var proj = scratchId(ns.link);
    var simp = !!(s.state.accom || {}).simple;
    var crit = (tested && Ls.testOut ? Ls.testOut.spec : simp ? (Ls.checklist || []).slice(0, SIMPLE_MAX) : Ls.checklist) || [];
    var bk = s.state.build, kitR = bk && bk.kind && R.NODE[it.id].branch === 'finale' && K.KITS[bk.kind];
    if (kitR) crit = kitR.must.concat(crit);
    var feats = kitR ? Object.keys(bk.cards || {}).filter(function (cid) { return K.CARD[cid]; }) : [];
    var mx = questMaxUI(it.id, s.classId);
    return '<div class="card review grade" data-key="' + esc(revKey(it)) + '" style="--c:' + B.color + '"' + (waiting ? ' hidden' : '') + '>' +
      '<div class="gr-proj">' + (proj
        ? '<div class="gr-frame"><iframe src="https://scratch.mit.edu/projects/' + proj + '/embed" title="' + esc(s.name) + '’s project" allowfullscreen></iframe></div>' +
          '<p class="small row"><a href="https://scratch.mit.edu/projects/' + proj + '/editor" target="_blank" rel="noopener"><svg class="i"><use href="#i-code"/></svg> See inside (the code)</a><a href="' + esc(ns.link) + '" target="_blank" rel="noopener"><svg class="i"><use href="#i-external"/></svg> Open in a new tab</a></p>'
        : '<div class="gr-none"><svg class="i"><use href="#i-link"/></svg><p>' + (ns.link ? 'This link isn’t a Scratch project, so it can’t play here.<br><a href="' + esc(ns.link) + '" target="_blank" rel="noopener">Open the link</a>' : 'No link. The student will show you their project.') + '</p></div>') + '</div>' +
      '<div class="gr-side"><div class="rv-who">' + A.svg(s.state.avatar, 48) + '<div><b>' + esc(s.name) + '</b>' + (revAll() ? ' <span class="chip">' + esc(classNameOf(s.classId)) + '</span>' : '') + '<div class="muted small">Turned in ' + ago(ns.submittedAt) + '</div></div></div>' +
      '<div class="eyebrow">' + SQ_ICONS.branch(R.NODE[it.id].branch) + ' Quest ' + R.NODE[it.id].tier + '</div><h3>' + esc(title(it.id)) + '</h3>' +
      (kitR ? '<p class="small gr-kit">' + kitR.icon + ' <b>' + esc(kitR.name) + '</b> · features: ' + (feats.length ? feats.map(function (cid) { return '<span class="chip' + (bk.cards[cid] ? ' gold' : '') + '">' + (bk.cards[cid] ? '✓ ' : '') + esc(K.CARD[cid].title) + '</span>'; }).join(' ') : '<span class="muted">none picked</span>') + '</p>' : '') +
      '<p class="gr-chips">' + (simp ? '<span class="chip" title="Core steps only, no quick checks or challenge, shorter checklist">Simple mode</span>' : '') + (tested ? '<span class="chip gold">🎓 tested out: proof project</span>' : '') + (ns.challenge ? '<span class="chip gold"><svg class="i"><use href="#i-zap"/></svg> did the challenge</span>' : '') + '</p>' +
      (ns.reflection ? '<blockquote>' + esc(ns.reflection) + '</blockquote>' : '') +
      '<form class="rv-act" data-form="review" data-email="' + esc(s.email) + '" data-node="' + it.id + '">' +
      (crit.length ? '<div class="gr-rubric"><b class="small">Rubric</b>' + crit.map(function (c, i) {
        return '<div class="gr-row"><span>' + esc(c) + '</span><span class="gr-pick"><label><input type="radio" name="c' + i + '" value="1" data-crit="' + esc(c) + '"><span>Met</span></label><label><input type="radio" name="c' + i + '" value="0" data-crit="' + esc(c) + '"><span>Not yet</span></label></span></div>';
      }).join('') + '</div>' : '') +
      (stdOf(it.id).s.length ? '<details class="gr-std"><summary class="small"><b>Standards</b> ' + stdOf(it.id).s.map(function (x) { return esc(x[0]); }).join(' · ') + '</summary><ul class="small">' +
        stdOf(it.id).s.map(function (x) { return '<li><b>6-8.' + esc(x[0]) + '</b> ' + esc(SQ_DLCS.standards[x[0]]) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<div class="gr-score"><label>Score <input type="number" name="score" min="0" max="' + mx + '" step="0.5" value="' + mx + '" data-max="' + mx + '"> / ' + mx + '</label><span class="small muted gr-score-note">' + (R.isProject(it.id) ? 'Project' : 'Lesson') + ' · ' + (crit.length ? 'each Met is worth ' + fmtPts(mx / crit.length) + '. Tap Met or Not yet, or type a score.' : 'type a score, or approve for full points.') + '</span></div>' +
      '<div class="fb-quick" aria-label="Quick comments">' + QUICK_FB.map(function (q, i) { return '<button type="button" class="fb-chip ' + q[0] + '" data-act="fb-quick" data-i="' + i + '">' + esc(q[1]) + '</button>'; }).join('') + '</div>' +
      '<textarea name="feedback" rows="2" placeholder="Feedback (optional for approve, helpful for send back)"></textarea>' +
      '<div class="row"><button class="btn primary" name="approve" value="1"><svg class="i"><use href="#i-check-circle"/></svg> Approve</button><button class="btn" name="approve" value="0"><svg class="i"><use href="#i-undo"/></svg> Send back</button>' +
      '<button type="button" class="btn ghost" data-act="rv-skip"><svg class="i"><use href="#i-arrow-right"/></svg> Skip</button></div></form></div></div>';
  }
  // show the next card at once (it was already loading), and start loading the one after it
  function revAdvance() {
    var stage = document.getElementById('rv-stage');
    if (!stage) return;
    var list = revItems();
    if (!list.length) { render(); return; }
    var shown = {};
    Array.prototype.slice.call(stage.children).forEach(function (el) { shown[el.getAttribute('data-key')] = el; });
    // keep only the cards still needed, so a project that is already loading is never reloaded
    var keep = [list[0], list[1]].filter(Boolean).map(revKey);
    Object.keys(shown).forEach(function (k) { if (keep.indexOf(k) < 0) { shown[k].remove(); delete shown[k]; } });
    list.slice(0, 2).forEach(function (it, i) {
      var el = shown[revKey(it)];
      if (!el) { var tmp = document.createElement('div'); tmp.innerHTML = gradeCard(it, i > 0); el = tmp.firstChild; }
      el.hidden = i > 0; stage.appendChild(el);
    });
    var c = document.getElementById('rv-count'); if (c) c.textContent = revCountText(list.length);
    var pill = document.querySelector('a[href="#/t/review"] .pill'); if (pill) { if (list.length) pill.textContent = list.length; else pill.remove(); }
    var nx = document.getElementById('rv-next'); if (nx) nx.innerHTML = revUpNext(list);
    var top = document.querySelector('.rv-bar'); if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });
  }
  // ---- decisions: saved together in the background
  // S.revQ: waiting to save · S.revSending: in the request now · S.revLocal: recent decisions, kept so a
  // background refresh of the teacher data never brings a decided student back into the queue
  function revDecide(form, approve) {
    var email = form.getAttribute('data-email'), node = form.getAttribute('data-node'), fb = form.elements.feedback.value.trim();
    var key = email + '|' + node;
    S.revQ = S.revQ || []; S.revLocal = S.revLocal || {};
    var sc = form.elements.score ? form.elements.score.value : '';
    S.revQ.push({ email: email, node: node, approve: approve, feedback: fb, score: approve && sc !== '' ? +sc : undefined });
    S.revLocal[key] = { approve: approve, feedback: fb, at: Date.now(), score: approve && sc !== '' ? +sc : undefined, max: form.elements.score ? +form.elements.score.getAttribute('data-max') : 0 };
    S.revSkip = (S.revSkip || []).filter(function (k) { return k !== key; });
    if (S.revFront === key) S.revFront = null;
    revApplyLocal();
    if (S.cs && S.cs.data && S.cs.data.toReview) S.cs.data.toReview--;
    SQ_SOUND.play(approve ? 'correct' : 'tap');
    revAdvance();
    var who = (S.teacher.students.filter(function (x) { return x.email === email; })[0] || {}).name || '';
    toast((approve ? '<svg class="i"><use href="#i-check-circle"/></svg> Approved ' : '<svg class="i"><use href="#i-undo"/></svg> Sent back ') + esc(who) + ' <button class="btn small" data-act="rv-undo" data-key="' + esc(key) + '">Undo</button>');
    revSchedule();
  }
  function revApplyLocal() {
    if (!S.teacher || !S.revLocal) return;
    var now = Date.now();
    Object.keys(S.revLocal).forEach(function (key) {
      var d = S.revLocal[key];
      if (d.savedAt && now - d.savedAt > 120000) { delete S.revLocal[key]; return; }
      var p = key.split('|'), st = S.teacher.students.filter(function (x) { return x.email === p[0]; })[0];
      var ns = st && st.state.nodes[p[1]];
      if (ns && ns.status === 'submitted') { ns.status = d.approve ? 'done' : 'returned'; ns.feedback = d.feedback; if (d.approve && d.max) ns.grade = { points: d.score === undefined ? d.max : d.score, max: d.max }; }
    });
  }
  function revSchedule() {
    clearTimeout(S.revT);
    // wait a moment so Undo works and several decisions go in one request; never wait long
    S.revT = setTimeout(revFlush, (S.revQ || []).length >= 8 ? 0 : 2500);
    revStatus();
  }
  function revFlush() {
    clearTimeout(S.revT);
    if (S.revSending || !(S.revQ && S.revQ.length)) { revStatus(); return; }
    var batch = S.revSending = S.revQ.splice(0, 25);
    revStatus();
    API.call('reviewMany', { items: batch }).then(function () {
      var t = Date.now();
      batch.forEach(function (x) { var d = S.revLocal[x.email + '|' + x.node]; if (d) d.savedAt = t; });
      S.revSending = null; S.revFails = 0; S.revSavedAt = t;
      if (S.revQ.length) revFlush(); else revStatus();
    }).catch(function () {
      // put them back first in line and try again a little later; nothing is lost
      S.revQ = batch.concat(S.revQ); S.revSending = null; S.revFails = (S.revFails || 0) + 1;
      revStatus();
      if (S.revFails < 4) S.revT = setTimeout(revFlush, 3000 * S.revFails);
    });
  }
  function revStatus() {
    var el = document.getElementById('rv-status');
    if (!el) return;
    var q = (S.revQ || []).length, sending = (S.revSending || []).length;
    if (S.revFails >= 4 && q) el.innerHTML = '<span class="rv-pill bad"><svg class="i"><use href="#i-alert"/></svg> ' + q + ' not saved yet. Your decisions are kept on this page. <button class="btn small" data-act="rv-retry">Try again</button></span>';
    else if (sending) el.innerHTML = '<span class="rv-pill"><span class="spinner sm"></span> Saving ' + (sending + q) + '…</span>';
    else if (q) el.innerHTML = '<span class="rv-pill">' + q + ' ready to save</span>';
    else if (S.revSavedAt) el.innerHTML = '<span class="rv-pill ok"><svg class="i"><use href="#i-check-circle"/></svg> All saved</span>';
    else el.innerHTML = '';
  }
  function revUndo(key) {
    var i = -1;
    (S.revQ || []).forEach(function (x, j) { if (x.email + '|' + x.node === key) i = j; });
    if (i < 0) { toast('That one is already saved. Reopen it from the student’s page to change it.'); return; }
    S.revQ.splice(i, 1); delete S.revLocal[key];
    var p = key.split('|'), st = S.teacher.students.filter(function (x) { return x.email === p[0]; })[0];
    if (st && st.state.nodes[p[1]]) { st.state.nodes[p[1]].status = 'submitted'; st.state.nodes[p[1]].feedback = ''; }
    S.revSkip = (S.revSkip || []).filter(function (k) { return k !== key; }); S.revFront = key;
    if (route()[1] === 'review') { var y = window.scrollY; render(); window.scrollTo(0, y); }
    revStatus(); toast('Undone');
  }
  // leaving or closing the page saves right away; closing with unsaved decisions asks first
  window.addEventListener('beforeunload', function (e) { if ((S.revQ && S.revQ.length) || S.revSending) { revFlush(); e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('hashchange', function () { if (S.revQ && S.revQ.length) revFlush(); });
  document.addEventListener('keydown', function (e) {
    if (route()[0] !== 't' || route()[1] !== 'review' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || document.querySelector('.modal-wrap')) return;
    var card = document.querySelector('#rv-stage .review:not([hidden]) form');
    if (!card) return;
    var k = e.key.toLowerCase();
    if (k === 'a') { e.preventDefault(); revDecide(card, true); }
    else if (k === 's') { e.preventDefault(); revDecide(card, false); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); revSkipNow(card); }
  });
  function revSkipNow(form) {
    var key = form.getAttribute('data-email') + '|' + form.getAttribute('data-node');
    S.revSkip = (S.revSkip || []).filter(function (k) { return k !== key; }).concat([key]);
    revAdvance();
  }

  function tMap() {
    var c = tc();
    return '<div class="t-head"><div><h1><svg class="i"><use href="#i-map"/></svg> Class map</h1>' + classPicker() + '</div><button class="btn" data-act="t-projector"><svg class="i"><use href="#i-monitor"/></svg> Projector mode</button></div>' +
      '<div class="map-layout"><aside class="map-side"><div id="goal-box"></div><div class="card"><p class="small">This is what students see: everyone\'s avatar stands on the quest they\'re working on. Click any quest to preview it.</p><p class="small">Pacing gate: tier ' + c.openThrough + ' of ' + R.MAX_TIER + '.</p></div></aside>' +
      '<section class="map-main"><div id="map-box" class="map-box"><div class="loading"><div class="spinner"></div></div></div></section></div>';
  }
  function tProjector() {
    var c = tc();
    return '<div class="proj-head"><div><h1>' + esc(c.name) + ' — Quest Map</h1><p>Join code: <b class="code">' + esc(c.code) + '</b></p></div><div id="goal-box"></div><a class="btn" href="#/t/map"><svg class="i"><use href="#i-x"/></svg> Exit</a></div><div id="map-box" class="map-box proj"><div class="loading"><div class="spinner"></div></div></div>';
  }
  // ---- MA DLCS standards
  // the project number in a Scratch link, so the project can play inside the grading view
  function scratchId(link) { var m = /^https?:\/\/(?:www\.)?scratch\.mit\.edu\/projects\/(\d{3,12})/i.exec(String(link || '')); return m ? m[1] : ''; }
  function stdOf(id) { return (typeof SQ_DLCS !== 'undefined' && SQ_DLCS.lessons[id]) || { s: [], p: [] }; }
  function stdChips(id) {
    return '<div class="std-chips">' + stdOf(id).s.map(function (x) {
      return '<span class="std-chip" title="6-8.' + esc(x[0]) + ': ' + esc(SQ_DLCS.standards[x[0]]) + '">' + esc(x[0]) + '</span>';
    }).join('') + '</div>';
  }
  function stdFull(id) {
    var a = stdOf(id);
    if (!a.s.length) return '';
    return '<div class="card std-card"><h2><svg class="i"><use href="#i-ruler"/></svg> MA DLCS standards (grades 6–8)</h2><ul class="std-list">' + a.s.map(function (x) {
      return '<li><b class="std-code">6-8.' + esc(x[0]) + '</b> ' + esc(SQ_DLCS.standards[x[0]]) + '<div class="std-how"><svg class="i"><use href="#i-arrow-right"/></svg> ' + esc(x[1]) + '</div></li>';
    }).join('') + '</ul><p class="small"><b>Practices:</b> ' + a.p.map(function (n) { return n + '. ' + SQ_DLCS.practices[n]; }).join(' · ') + '</p></div>';
  }
  function tStandards() {
    var c = tc(), ss = c ? classStudents() : [];
    var byCode = {};
    R.NODES.forEach(function (n) { stdOf(n.id).s.forEach(function (x) { (byCode[x[0]] = byCode[x[0]] || []).push(n.id); }); });
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-ruler"/></svg> Standards</h1>' + (c ? classPicker() : '') + '<p class="muted">' + esc(SQ_DLCS.source) + '. Wording is quoted from the <a href="' + SQ_DLCS.url + '" target="_blank" rel="noopener">official framework</a>.</p></div></div>';
    h += '<div class="card"><p class="small">Each row is a standard this unit addresses. <b>Lessons</b> lists every quest that teaches it (a student\'s path won\'t include all branches). <b>Class</b> shows the share of students who have <i>finished</i> at least one of those quests.</p><div class="grid-scroll"><table class="stdtable"><thead><tr><th>Standard</th><th>Lessons</th>' + (c ? '<th>Class</th>' : '') + '</tr></thead><tbody>';
    var strands = Object.keys(SQ_DLCS.strands);
    Object.keys(SQ_DLCS.standards).sort(function (a, b) {
      var sa = strands.indexOf(a.split('.').slice(0, 2).join('.')), sb = strands.indexOf(b.split('.').slice(0, 2).join('.'));
      return sa - sb || a.localeCompare(b, undefined, { numeric: true });
    }).forEach(function (code) {
      var lessons = byCode[code] || [];
      var strand = SQ_DLCS.strands[code.split('.').slice(0, 2).join('.')];
      var got = ss.filter(function (st) { return lessons.some(function (id) { return st.profile.done[id]; }); }).length;
      var pct = ss.length ? Math.round(got / ss.length * 100) : 0;
      h += '<tr><td><b class="std-code">6-8.' + code + '</b> <span class="muted small">' + esc(strand) + '</span><div class="small">' + esc(SQ_DLCS.standards[code]) + '</div></td>' +
        '<td>' + lessons.map(function (id) { return '<a class="std-lesson" style="--c:' + br(id).color + '" href="#/t/lesson/' + id + '" title="' + esc(title(id)) + '">' + SQ_ICONS.branch(R.NODE[id].branch) + ' ' + esc(title(id)) + '</a>'; }).join('') + '</td>' +
        (c ? '<td class="std-pct"><span class="xpbar"><i style="width:' + pct + '%"></i></span><b>' + pct + '%</b><span class="muted small">' + got + ' of ' + ss.length + '</span></td>' : '') + '</tr>';
    });
    h += '</tbody></table></div></div>';
    h += '<div class="card"><h2>Not covered by this unit</h2><p class="small">A Scratch unit naturally centers on Computational Thinking. These 6–8 strands need other lessons: Computing Devices (except troubleshooting), Networks, Services, Human and Computer Partnerships, Research, Data representation (binary), most of Ethics and Laws (copyright, fair use, licensing), and Interpersonal and Societal Impact.</p></div>';
    return h;
  }
  // one-page printable student checklists: handouts/checklists/<quest id>.pdf, made by handouts/build_checklists.js
  function sheetLink(id, label) {
    return '<a class="btn small ghost" target="_blank" rel="noopener" href="' + SQ_SHEETS_URL + id + '.pdf"><svg class="i"><use href="#i-list"/></svg> ' + label + '</a>';
  }
  function tLessons() {
    var vids = S.boot.settings.videos || {};
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-library"/></svg> Lessons & videos</h1><p class="muted">Every student path is 14 quests (40–45 min each). Paste a YouTube, Google Drive, Vimeo or Loom link for a quest. Most quests start with a suggested video. It plays inside Scratch Quest at the top of the quest, and students get a Video button beside every step. <b>Find a video</b> opens a YouTube search for that quest’s skill: watch it first, then paste its link.</p><p>' + sheetLink('all', 'Print all 22 checklists') + '</p></div></div>';
    var groups = {};
    R.NODES.forEach(function (n) { (groups[n.tier] = groups[n.tier] || []).push(n); });
    h += '<div class="lesson-list">';
    Object.keys(groups).sort(function (a, b) { return a - b; }).forEach(function (t) {
      h += '<div class="tier-row"><div class="tier-num">' + t + '</div><div class="tier-items">';
      groups[t].forEach(function (n) {
        var Ls = L[n.id], B = R.BRANCHES[n.branch];
        h += '<div class="card lesson-item" style="--c:' + B.color + '"><div class="eyebrow">' + SQ_ICONS.branch(n.branch) + ' ' + esc(B.name) + (Ls.project ? ' · ' + esc(Ls.project.name) + ' ' + esc(Ls.project.part) : '') + '</div><h3>' + esc(Ls.title) + '</h3>' +
          '<p class="small">' + esc(Ls.skill) + ' · ' + esc(Ls.minutes) + ' min</p>' + (SQ_UBD.lessons[n.id] ? '<p class="ubd-mini"><b>EQ:</b> ' + esc(SQ_UBD.lessons[n.id].eq) + '</p>' : '') + '<p class="muted small">' + notesHTML(Ls.teacherNotes) + '</p>' +
          '<form class="row" data-form="video" data-node="' + n.id + '"><input name="url" placeholder="Video link (optional)" value="' + esc(vids[n.id] || '') + '"><button class="btn small">Save</button><a class="btn small ghost" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=' + encodeURIComponent('Scratch 3 tutorial for kids ' + Ls.skill) + '">Find a video</a></form>' +
          (S.boot.settings.ytBlocked ? '<p class="muted small">YouTube is blocked for students on this page, so a YouTube video is attached to the quest’s Google Classroom assignment when you post it, and the Video button sends students there. Vimeo, Google Drive and Loom links play right on the quest.</p>' : '') +
          (function () { var dv = (S.boot.settings.videoDefaults || {})[n.id]; return !dv ? '' : vids[n.id] === dv ? '<p class="muted small">▶ Suggested video (same for every class). Paste a different link to replace it, or clear the box and Save to show no video.</p>' : '<p class="muted small"><button class="linklike" data-act="video-default" data-node="' + n.id + '">Use the suggested video</button></p>'; })() +
          (Ls.starter ? '<form class="row" data-form="starter" data-node="' + n.id + '"><input name="url" placeholder="Starter project link (for absent students)" value="' + esc((S.boot.settings.starters || {})[n.id] || '') + '"><button class="btn small">Save</button></form><p class="muted small"><svg class="i"><use href="#i-briefcase"/></svg> Starter should contain: ' + esc(Ls.starter.contains) + '</p>' : '') +
          stdChips(n.id) + '<a class="btn small ghost" href="#/t/lesson/' + n.id + '"><svg class="i"><use href="#i-eye"/></svg> Preview</a> ' + sheetLink(n.id, 'Print checklist') + '</div>';
      });
      h += '</div></div>';
    });
    return h + '</div>';
  }
  // ------------------------------------------------------------ Google Classroom (teacher)
  function gcImport(courseId, classId, style, anyway) {
    return call('classroomImport', { courseId: courseId, classId: classId || '', nameStyle: style || 'initial', removeAnyway: !!anyway }).then(function (r) {
      S.tClass = r.classId;
      var names = function (l) { return l.map(function (x) { return esc(x.name); }).join(', '); };
      S.gc.msg = '<svg class="i"><use href="#i-check-circle"/></svg> Synced ' + r.total + ' students: ' + r.added + ' new' + (r.moved ? ', ' + r.moved + ' moved from another class' : '') + (r.back ? ', ' + r.back + ' back in the class' : '') + (r.kept ? ', ' + r.kept + ' already here' : '') + '.' +
        (r.missingEmails ? ' <svg class="i"><use href="#i-alert"/></svg> ' + r.missingEmails + ' students had no email visible (check Classroom settings).' : '') +
        (r.removed.length ? '<div class="gc-left"><b>Removed ' + r.removed.length + ' who left the Classroom roster:</b> ' + names(r.removed) + '<br><span class="small">Their progress is saved. If they come back to the roster, they return with it. </span>' +
          '<button class="btn small" data-act="gc-undo" data-class="' + esc(r.classId) + '" data-emails="' + esc(r.removed.map(function (x) { return x.email; }).join(',')) + '">Undo</button></div>' : '') +
        (r.held.length ? '<div class="gc-left warn"><b>' + r.held.length + (r.held.length > 1 ? ' students are' : ' student is') + ' not in the Classroom roster:</b> ' + names(r.held) + '<br><span class="small">' + esc(r.holdWhy) + ' Nobody was removed. </span>' +
          '<button class="btn small" data-act="gc-remove-anyway" data-course="' + esc(courseId) + '" data-class="' + esc(r.classId) + '" data-style="' + esc(style || 'initial') + '">Remove them anyway</button></div>' : '');
      return loadTeacher().then(function () { return call('classroomCourses'); }).then(function (c) {
        S.gc.courses = c.courses; render();
        // removals (or a removal that needs a yes) open in a window so they are not missed at the top of the page
        if (r.removed.length || r.held.length) modal('<h2><svg class="i"><use href="#i-refresh"/></svg> Roster synced</h2><div class="gc-result">' + S.gc.msg + '</div><div class="row"><button class="btn primary" data-act="close-modal">OK</button></div>');
      });
    }).catch(function () { render(); });
  }
  // ============================================================ CLASS SCREEN (projector, teacher only)
  // Only positive information: no grades, quiz results, or returned work.
  var CS_QUESTIONS = SQ_UBD.unit.eqs;
  var CS_TEAMS = [['#ef4444', 'Pixels'], ['#3b82f6', 'Rockets'], ['#a855f7', 'Octopi'], ['#f59e0b', 'Sparks'], ['#14b8a6', 'Foxes'], ['#ec4899', 'Rainbows'], ['#84cc16', 'Robots'], ['#f97316', 'Dragons']];
  function teamDot(color) { return '<span class="cs-dot" style="background:' + (/^#[0-9a-f]{6}$/i.test(color || '') ? color : '#94a3b8') + '"></span>'; }
  var CS_AGENDA = 'Keep going on your quest\nTurn it in when every core step is done\nTry the bonus challenge or help a classmate';
  function avatarImgTag(av, cls) { return '<img class="' + (cls || 'cs-av') + '" src="' + avatarURI(av) + '" alt="">'; }
  // due dates come from Google Classroom: late (past due), today, soon (in the next 7 days)
  function dueInfo(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    var p = iso.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]), t = new Date(); t.setHours(0, 0, 0, 0);
    var n = Math.round((d - t) / 864e5), day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate();
    return { n: n, k: n < 0 ? 'late' : n === 0 ? 'today' : n <= 7 ? 'soon' : 'later', t: n < 0 ? 'Past due · ' + day : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : 'Due ' + day,
      s: n < 0 ? 'Past due' : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : 'Due ' + day.split(',')[0] };
  }
  // the student's own due dates: quests posted with a due date that they have not turned in yet
  function myDue() {
    var due = (S.cls && S.cls.due) || {}, nodes = (S.me && S.me.state.nodes) || {};
    return Object.keys(due).map(Number).map(function (t) {
      var di = dueInfo(due[t]), ns = R.NODES.filter(function (n) { return n.tier === t; });
      if (!di || di.n > 14 || ns.some(function (n) { var x = nodes[n.id]; return x && (x.status === 'done' || x.status === 'submitted'); })) return null;
      var mine = ns.filter(function (n) { return nodes[n.id]; })[0] || (ns.length === 1 ? ns[0] : null);
      return { t: t, di: di, id: mine && mine.id };
    }).filter(Boolean).sort(function (a, b) { return a.di.n - b.di.n; });
  }
  function dueCard() {
    var all = myDue(), late = all.filter(function (r) { return r.di.n < 0; }).sort(function (a, b) { return a.t - b.t; }), more = Math.max(0, late.length - 2);
    var rows = late.slice(0, 2).concat(all.filter(function (r) { return r.di.n >= 0; }).slice(0, late.length ? 1 : 2));
    return rows.length ? '<div class="card"><div class="eyebrow"><svg class="i"><use href="#i-clock"/></svg> Due dates</div>' + rows.map(function (r) {
      var open = r.id && !/locked|gated/.test(R.nodeStatus(S.me.state, r.id, S.cls)), nm = 'Quest ' + r.t + (r.id ? ' · ' + esc(title(r.id)) : '');
      return '<div class="cs-duerow due-' + r.di.k + '"><b>' + (open ? '<a href="#/quest/' + r.id + '">' + nm + '</a>' : nm) + '</b><span class="cs-duetag">' + esc(r.di.t) + '</span></div>';
    }).join('') + (more ? '<p class="muted small">Do these first. ' + more + ' more past due after that.</p>' : '') + '</div>' : '';
  }
  function csStop() { if (S.csTimers) { S.csTimers.forEach(clearInterval); S.csTimers = null; } }
  function csNow() { return Date.now() + (S.cs && S.cs.skew || 0); }
  function csClock() {
    var d = new Date(csNow());
    var h = d.getHours(), m = d.getMinutes();
    return { time: ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m, ampm: h < 12 ? 'AM' : 'PM', date: d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) };
  }
  function csLeft() {
    var sc = (S.cs && S.cs.data.cls.screen) || {};
    if (!sc.endAt) return null;
    var ms = sc.endAt - csNow(), total = sc.startAt ? sc.endAt - sc.startAt : null;
    return { ms: ms, pct: total ? Math.max(0, Math.min(100, ms / total * 100)) : null };
  }
  function fmtLeft(ms) {
    var s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function tScreen() {
    return '<div class="cs" id="cs"><div class="cs-loading">Loading the Class Screen…</div></div>';
  }
  function csLoad(first) {
    if (!first && document.hidden) return;
    var c = tc();
    if (!c) return;
    var t0 = Date.now();
    return API.call('classScreen', { classId: c.id }).then(function (d) {
      S.cs = { data: d, skew: d.serverNow - Math.round((t0 + Date.now()) / 2) };
      csPaint(first);
    }).catch(function (e) { if (first) document.getElementById('cs').innerHTML = '<div class="cs-loading">Could not load: ' + esc(e.message) + '</div>'; });
  }
  // Paint panels; only touch the DOM when a panel's content actually changed (no flicker)
  function csSet(id, html) {
    var el = document.getElementById(id);
    if (el && el.__src !== html) { el.innerHTML = html; el.__src = html; }
  }
  function csPaint(first) {
    var root = document.getElementById('cs');
    if (!root || !S.cs) return;
    if (first || !document.getElementById('cs-race')) {
      root.innerHTML =
        '<header class="cs-head"><div class="cs-brand"><span class="cs-logo"><svg class="i"><use href="#i-compass"/></svg></span><div class="cs-brand-t"><div class="cs-class" id="cs-class"></div><div class="cs-today" id="cs-today"></div></div></div>' +
        '<div class="cs-xp" id="cs-xp"></div>' +
        '<div class="cs-ctrl"><button class="cs-btn cs-helpbtn" id="cs-helpbtn" data-act="cs-help-jump" hidden></button>' +
        '<button class="cs-btn" id="cs-arcbtn" data-act="cs-arcade" title="Open or lock the arcade for this class"></button>' +
        '<button class="cs-btn" id="cs-revbtn" data-act="cs-review" title="Approve turned-in quests without leaving this screen" hidden></button>' +
        '<button class="cs-btn" data-act="cs-bell" title="Test the help doorbell (also turns on sound on this computer)" aria-label="Test the doorbell">🔔</button>' +
        '<button class="cs-btn" data-act="cs-setup" title="Set up the screen"><svg class="i"><use href="#i-sliders"/></svg> <span>Set up</span></button><button class="cs-btn" data-act="cs-full" title="Full screen"><svg class="i"><use href="#i-maximize"/></svg> <span>Full screen</span></button><a class="cs-btn" href="#/t/dash" title="Exit"><svg class="i"><use href="#i-x"/></svg> <span>Exit</span></a></div></header>' +
        '<div class="cs-grid"><section class="cs-main">' +
        '<div class="cs-card cs-racebox"><div class="cs-race-h"><h2 id="cs-race-h"></h2><div class="cs-race-meta" id="cs-race-meta"></div><div class="cs-pick" id="cs-quest-pick"></div><div class="cs-views" id="cs-views"></div></div>' +
        '<div id="cs-race" class="cs-race"></div><div id="cs-others" class="cs-others"></div></div>' +
        '<div class="cs-row2"><div class="cs-card cs-mission"><h2><svg class="i"><use href="#i-target"/></svg> What to work on</h2><div id="cs-mission"></div></div>' +
        '<div class="cs-card cs-helpbox" id="cs-helpbox"><h2><svg class="i"><use href="#i-help"/></svg> Who to ask for help</h2><div id="cs-help"></div></div></div>' +
        '</section><section class="cs-side">' +
        '<div class="cs-card cs-needhelp" id="cs-needhelp" hidden><h2><span class="hand">✋</span> Needs help</h2><div id="cs-needlist"></div></div>' +
        '<div class="cs-card cs-timecard" id="cs-timecard"><div class="cs-tl" id="cs-tl"></div><div class="cs-clock"><span id="cs-clock"></span><small id="cs-ampm"></small></div><div class="cs-date" id="cs-date"></div><div class="cs-left" id="cs-left"></div></div>' +
        '<div class="cs-card cs-duecard" id="cs-duecard" hidden><h2><svg class="i"><use href="#i-clock"/></svg> Due dates</h2><div id="cs-duelist"></div></div>' +
        '<div class="cs-card cs-think"><h2><svg class="i"><use href="#i-message"/></svg> Essential question</h2><div id="cs-question"></div></div>' +
        '<div class="cs-card" id="cs-teamcard" hidden><h2><svg class="i"><use href="#i-users"/></svg> Team leaderboard</h2><div id="cs-teamlist"></div></div>' +
        '<div class="cs-card cs-winsbox" id="cs-winsbox"><h2><svg class="i"><use href="#i-sparkles"/></svg> Recent wins</h2><div id="cs-wins"></div></div>' +
        '</section></div>';
    }
    var d = S.cs.data, sc = d.cls.screen || {}, race = d.race;
    var csNeeds = {}, hl = (S.csHelp && S.csHelp.list) || [];
    hl.forEach(function (x) { csNeeds[x.who] = 1; });
    var hb = document.getElementById('cs-helpbtn');
    if (hb) { hb.hidden = !hl.length; csSet('cs-helpbtn', '✋ <span>' + hl.length + ' need' + (hl.length === 1 ? 's' : '') + ' help</span>'); }
    var nh = document.getElementById('cs-needhelp');
    if (nh) { nh.hidden = !hl.length; csSet('cs-needlist', hl.length ? helpListHTML(hl, d.cls.id, S.csHelp.serverNow) : ''); }
    var rb = document.getElementById('cs-revbtn');
    if (S.csPendN !== d.toReview) { S.csPendN = d.toReview; if (d.toReview) csPendingLoad(); else S.csPending = null; }
    if (rb) { rb.hidden = !d.toReview; csSet('cs-revbtn', '<svg class="i"><use href="#i-inbox"/></svg> <span>' + (d.toReview || 0) + ' to review</span>'); }
    var tcl = tc(), arcOn = tcl && tcl.arcade && tcl.arcade.mode !== 'off';
    csSet('cs-arcbtn', '<svg class="i"><use href="#i-gamepad"/></svg> <span>' + (arcOn ? 'Arcade open · Lock' : 'Open arcade') + '</span>');
    var ab = document.getElementById('cs-arcbtn'); if (ab) ab.classList.toggle('on', !!arcOn);
    root.classList.toggle('dark', !!sc.dark); document.body.classList.toggle('cs-dark', !!sc.dark);
    // due dates from Google Classroom colour the columns and fill the Due dates card
    var dueOf = function (tier) { var pp = sc.showDue !== false && tcl && (tcl.posted || {})[tier]; return dueInfo(pp && pp.due); };
    var dueCls = function (di) { return di && di.k !== 'later' ? ' due-' + di.k : ''; };
    var gcDue = race ? dueOf(race.tier) : null;
    var turnedIn = function (m, tier) { return (m.done || []).concat(m.sub || []).some(function (id) { return R.NODE[id] && R.NODE[id].tier === tier; }); };
    var dueRows = Object.keys((tcl && tcl.posted) || {}).map(Number).map(function (t) {
      var di = dueOf(t); if (!di || di.n > 14) return null;
      var left = d.members.filter(function (m) { return !turnedIn(m, t); }).length;
      if (di.n < 0 && !left) return null;
      var ns = R.NODES.filter(function (n) { return n.tier === t; });
      return { t: t, di: di, left: left, name: ns.length === 1 ? ' · ' + title(ns[0].id) : '' };
    }).filter(Boolean).sort(function (a, b) { return a.di.n - b.di.n; });
    var late = dueRows.filter(function (r) { return r.di.n < 0; }), rest = dueRows.filter(function (r) { return r.di.n >= 0; });
    dueRows = late.slice(-2).concat(rest).slice(0, 5);
    var dc = document.getElementById('cs-duecard');
    if (dc) {
      dc.hidden = !dueRows.length;
      csSet('cs-duelist', dueRows.map(function (r) {
        return '<div class="cs-duerow due-' + r.di.k + '"><b>Quest ' + r.t + esc(r.name) + '</b><span class="cs-dueleft">' + (r.left ? r.left + ' to turn in' : '✓ all in') + '</span><span class="cs-duetag">' + esc(r.di.t) + '</span></div>';
      }).join(''));
    }
    var teams = d.cls.teams || [];
    // the focus quests the teacher picked, in quest order
    // team leaderboard: the score is the team's average XP, so a bigger team has no head start
    var tRank = teams.map(function (t) { return { t: t, score: (d.teamScore || {})[t.id] || 0 }; }).sort(function (a, b) { return b.score - a.score; });
    var tcd = document.getElementById('cs-teamcard');
    if (tcd) {
      tcd.hidden = !teams.length;
      csSet('cs-teamlist', tRank.map(function (r, i) {
        return '<div class="cs-trow"><span class="cs-tpos">' + (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + '</span>' + teamDot(r.t.color) + '<b>' + esc(r.t.name) + '</b><span class="cs-tscore">' + fmtN(r.score) + '</span>' +
          '<i class="cs-tbar"><i style="width:' + (tRank[0].score ? Math.round(r.score / tRank[0].score * 100) : 0) + '%;background:' + esc(r.t.color) + '"></i></i></div>';
      }).join('') + '<p class="cs-tnote">Score = average XP of the team</p>');
    }
    var focusIds = (sc.focus || []).filter(function (id) { return R.NODE[id]; }).sort(function (a, b) { return R.NODE[a].tier - R.NODE[b].tier; });
    var view = sc.view === 'map' ? 'map' : sc.view === 'focus' && focusIds.length ? 'focus' : (sc.view === 'teams' && teams.length ? 'teams' : sc.view === 'crews' ? 'crews' : 'quest');
    // on a timer, the screen flips between the focus quests (or today's quest) and the team leaderboard
    if (sc.cycle) view = csPhase(sc) ? 'crews' : (focusIds.length ? 'focus' : 'quest');
    S.csPhase = csPhase(sc);
    csSet('cs-class', esc(d.cls.name));
    csSet('cs-today', race ? 'Today: Quest ' + race.tier + ' · ' + esc(race.title) + (gcDue ? ' · <span class="cs-due due-' + gcDue.k + '">' + esc(gcDue.t) + '</span>' : '') : 'Scratch Quest');
    csSet('cs-xp', '<svg class="i"><use href="#i-zap"/></svg> <b>' + fmtN(d.classXP) + '</b> class XP' + (d.cls.classGoal ? '<div class="cs-bar sm"><i style="width:' + Math.min(100, Math.round(d.classXP / d.cls.classGoal * 100)) + '%"></i></div>' : ''));
    csSet('cs-views', [['quest', 'Today\'s quest']].concat(focusIds.length ? [['focus', 'Focus quests']] : []).concat([['map', 'Whole map']]).concat(teams.length ? [['teams', 'Teams']] : []).concat([['crews', 'Team leaderboard']]).map(function (v) {
      return '<button class="cs-chip' + (v[0] === view ? ' on' : '') + '" data-act="cs-view" data-v="' + v[0] + '">' + v[1] + '</button>';
    }).join(''));
    csSet('cs-quest-pick', view !== 'teams' && view !== 'crews' ? '<label>Today\'s quest <select data-act="cs-quest" aria-label="Quest shown on the track"><option value="">Auto (where most students are)</option>' + R.NODES.map(function (n) {
      return '<option value="' + n.id + '"' + (sc.raceQuest === n.id ? ' selected' : '') + '>Quest ' + n.tier + ': ' + esc(title(n.id)) + '</option>'; }).join('') + '</select></label>' : '');
    // ---- the track ("race to the finish") ----
    var stations, groups = {};
    if (view === 'quest' && race) {
      stations = race.stations.map(function (st, i) {
        var icon = st.key === 'start' ? SQ_ICONS.ic('pin') : st.key === 'check' ? SQ_ICONS.ic('help') : st.key === 'turnin' ? SQ_ICONS.ic('send') : st.key === 'finish' ? SQ_ICONS.ic('flag') : '<b>' + i + '</b>';
        return { key: st.key, label: st.label, icon: icon, color: br(race.quest).color, finish: st.key === 'finish', due: st.key === 'finish' || st.key === 'turnin' ? null : gcDue, quiet: true };
      });
      d.members.forEach(function (m) { if (m.stage) (groups[m.stage] = groups[m.stage] || []).push(m); });
      var fin = (groups.finish || []).length, working = d.members.filter(function (m) { return m.stage && m.stage !== 'finish'; }).length;
      csSet('cs-race-h', '<svg class="i"><use href="#i-flag"/></svg> Race to the finish: ' + esc(race.title));
      csSet('cs-race-meta', working + ' on their way · ' + fin + ' finished');
      csSet('cs-others', race.others.length ? '<b>On other quests:</b> ' + race.others.sort(function (a, b) { return a.tier - b.tier || a.name.localeCompare(b.name); }).map(function (o) {
        return '<span class="cs-other' + (csNeeds[o.hid] ? ' needs-help' : '') + dueCls(dueOf(o.tier)) + '">' + avatarImgTag(o.avatar, 'cs-av sm') + (csNeeds[o.hid] ? '✋ ' : '') + esc(o.name) + ' · ' + o.tier + '</span>';
      }).join('') : '');
    } else if (view === 'focus') {
      // a map of only the focus quests: one stop for each, plus a finish line for students who did them all
      stations = focusIds.map(function (id) {
        return { key: 'f_' + id, label: title(id), icon: '<b>' + R.NODE[id].tier + '</b>', color: br(id).color, finish: false, due: dueOf(R.NODE[id].tier) };
      });
      stations.push({ key: 'f_done', label: 'All done!', icon: SQ_ICONS.ic('flag'), color: '#22a559', finish: true });
      var elsewhere = [];
      d.members.forEach(function (m) {
        if (focusIds.indexOf(m.current) >= 0 && m.done.indexOf(m.current) < 0) (groups['f_' + m.current] = groups['f_' + m.current] || []).push(m);
        else if (focusIds.every(function (id) { return m.done.indexOf(id) >= 0; })) (groups.f_done = groups.f_done || []).push(m);
        else elsewhere.push(m);
      });
      csSet('cs-race-h', '<svg class="i"><use href="#i-target"/></svg> Focus quests');
      csSet('cs-race-meta', (groups.f_done || []).length + ' finished all ' + focusIds.length + ' · ' + (d.members.length - elsewhere.length - (groups.f_done || []).length) + ' working on them');
      csSet('cs-others', elsewhere.length ? '<b>On other quests:</b> ' + elsewhere.sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (o) {
        var on = R.NODE[o.current];
        return '<span class="cs-other' + (csNeeds[o.hid] ? ' needs-help' : '') + '">' + avatarImgTag(o.avatar, 'cs-av sm') + (csNeeds[o.hid] ? '✋ ' : '') + esc(o.name) + (on ? ' · ' + on.tier : '') + '</span>';
      }).join('') : '');
    } else if (view === 'map') {
      stations = [];
      for (var t = 1; t <= R.MAX_TIER; t++) {
        var ns = R.NODES.filter(function (n) { return n.tier === t; });
        stations.push({ key: 'tier' + t, label: ns.length > 1 ? 'Pick a path' : title(ns[0].id), icon: '<b>' + t + '</b>', color: ns.length > 1 ? '#64748b' : R.BRANCHES[ns[0].branch].color, finish: t === R.MAX_TIER, due: dueOf(t) });
      }
      d.members.forEach(function (m) { var n = R.NODE[m.current]; if (n) (groups['tier' + n.tier] = groups['tier' + n.tier] || []).push(m); });
      csSet('cs-race-h', '<svg class="i"><use href="#i-map"/></svg> The whole quest map');
      csSet('cs-race-meta', d.members.length + ' adventurers');
      csSet('cs-others', '');
    }
    if (stations) {
      var max = 0; stations.forEach(function (s) { max = Math.max(max, (groups[s.key] || []).length); });
      // busy stations get wider columns so more characters (with names) fit side by side
      // with a small group, steps that have students get double width, so names and title cards have room
      var few = d.members.length <= 14;
      var wts = stations.map(function (s) { var n = (groups[s.key] || []).length; return n > 6 ? Math.min(3, 1 + Math.ceil((n - 6) / 6)) : (n && few ? 2 : 1); });
      var tot = wts.reduce(function (a, b) { return a + b; }, 0);
      var cols = wts.map(function (w) { return 'minmax(0,' + w + 'fr)'; }).join(' ');
      var edgeL = (wts[0] / tot * 50).toFixed(2) + '%', edgeR = (wts[wts.length - 1] / tot * 50).toFixed(2) + '%';
      csSet('cs-race', '<div class="cs-track" style="--n:' + stations.length + ';grid-template-columns:' + cols + ';--edge-l:' + edgeL + ';--edge-r:' + edgeR + '">' + stations.map(function (s) {
        var kids = (groups[s.key] || []).sort(function (a, b) { return a.name.localeCompare(b.name); });
        return '<div class="cs-st' + (s.finish ? ' finish' : '') + (kids.length ? ' has-kids' : '') + (s.quiet && !kids.length ? '' : dueCls(s.due)) + '"><div class="cs-st-dot" style="--c:' + s.color + '">' + s.icon + '</div><div class="cs-st-l">' + esc(s.label) + '</div>' +
          (s.due && !s.quiet && s.due.k !== 'later' ? '<div class="cs-st-due" title="' + esc(s.due.t) + '">' + esc(s.due.s) + '</div>' : '') +
          '<div class="cs-st-kids' + (kids.length ? ' has' : '') + '">' + kids.map(function (m) {
            // name + title card; csFit() then picks the layout that shows the most without cutting anything off
            var cd = m.card, em = cd ? cd.t.split(' ')[0] : '';
            return '<div class="cs-kid' + (csNeeds[m.hid] ? ' needs-help' : '') + '"><span class="cs-kid-pic">' + avatarImgTag(m.avatar, 'cs-kid-av') +
              (cd ? '<i class="cs-badge k-' + cd.k + '" title="' + esc(cd.t) + '">' + esc(em) + '</i>' : '') + (csNeeds[m.hid] ? '<i class="cs-hand">✋</i>' : '') + '</span>' +
              '<span class="cs-kid-txt"><span class="cs-kid-name"><span class="n-first">' + esc(m.name.split(' ')[0]) + '</span><span class="n-full">' + esc(m.name) + '</span></span>' +
              (cd ? '<span class="cs-tcard k-' + cd.k + '" title="' + esc(cd.t) + '">' + esc(cd.t) + '</span>' : '') + '</span></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div>');
    } else if (view === 'crews') {
      // student teams, ranked by the XP earned in their quest
      var kw = d.crews || [], who = {};
      d.members.forEach(function (m) { who[m.hid] = m; });
      csSet('cs-race-h', '<svg class="i"><use href="#i-users"/></svg> Team leaderboard');
      csSet('cs-race-meta', kw.length + ' team' + (kw.length === 1 ? '' : 's') + ' · XP earned in the team\'s quest');
      csSet('cs-others', '');
      csSet('cs-race', kw.length ? '<ol class="cs-crews">' + kw.map(function (k, i) {
        return '<li><span class="cs-tpos">' + (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + '</span>' + crewBan(k) + '<span class="cs-crew-m">' + k.members.map(function (h) { var m = who[h]; return m ? avatarImgTag(m.avatar, 'cs-av sm') + esc(m.name.split(' ')[0]) : ''; }).join(' ') + '</span>' +
          '<span class="cs-mq">Quest ' + R.NODE[k.quest].tier + '</span><b class="cs-tscore">' + fmtN(k.xp) + ' XP</b><button class="cs-crew-x" data-act="cs-crew-x" data-id="' + k.id + '" title="Remove this team">×</button></li>';
      }).join('') + '</ol>' : '<p class="cs-empty">No teams yet. Students can make a team from the side of any quest page: they pick a name and a banner, then invite one or two classmates on the same quest.</p>');
    } else {
      // teams view
      var tg = tRank.map(function (r) { var t = r.t; return { icon: teamDot(t.color), name: t.name, score: r.score, members: d.members.filter(function (m) { return m.team === t.id; }) }; });
      var loose = d.members.filter(function (m) { return !teams.some(function (t) { return t.id === m.team; }); });
      if (loose.length) tg.push({ icon: teamDot('#94a3b8'), name: 'Free agents', members: loose });
      csSet('cs-race-h', '<svg class="i"><use href="#i-users"/></svg> Where every team is');
      csSet('cs-race-meta', teams.length + ' teams');
      csSet('cs-others', '');
      csSet('cs-race', '<div class="cs-teams">' + tg.map(function (g) {
        var together = g.members.reduce(function (a, m) { return a + m.doneCount; }, 0);
        return '<div class="cs-team"><div class="cs-team-h"><span class="cs-team-ico">' + g.icon + '</span><b>' + esc(g.name) + '</b>' +
          (together ? '<span class="cs-together">' + (g.score != null ? '<b class="cs-tscore">' + fmtN(g.score) + '</b> · ' : '') + together + ' quests done</span>' : '') + '</div>' +
          '<ul class="cs-members">' + g.members.sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (m) {
            var cur = R.NODE[m.current];
            return '<li>' + avatarImgTag(m.avatar) + '<span class="cs-mname">' + esc(m.name) + '</span>' +
              (cur ? '<span class="cs-mq" style="--c:' + br(m.current).color + '">' + SQ_ICONS.branch(cur.branch) + ' ' + esc(title(m.current)) + '</span>' : '') + '</li>';
          }).join('') + '</ul></div>';
      }).join('') + '</div>');
    }
    // ---- what to work on (+ standards for today's quest) ----
    var agenda = (sc.agenda || CS_AGENDA).split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    var std = race ? stdOf(race.quest).s : [];
    csSet('cs-mission', '<ol class="cs-agenda">' + agenda.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      (std.length ? '<div class="cs-std"><span class="cs-std-l">Standards:</span>' + std.map(function (x) { return '<span class="cs-stdc" title="' + esc(SQ_DLCS.standards[x[0]]) + '">6-8.' + esc(x[0]) + '</span>'; }).join('') + '</div>' : ''));
    // Understanding by Design: the quest's essential question, with its enduring understanding ("big idea")
    var ubd = race && SQ_UBD.lessons[race.quest];
    var q = sc.question || (ubd && ubd.eq) || CS_QUESTIONS[new Date().getDate() % CS_QUESTIONS.length];
    var eu = ubd ? ubd.eu : SQ_UBD.unit.eus[new Date().getDate() % SQ_UBD.unit.eus.length];
    csSet('cs-question', '<p class="cs-q' + (q.length > 130 ? ' long' : '') + '">' + esc(q) + '</p><p class="cs-eu"><b>Big idea:</b> ' + esc(eu) + '</p>');
    // ---- wins ----
    var wb = document.getElementById('cs-winsbox'); if (wb) wb.hidden = sc.showWins === false;
    csSet('cs-wins', d.wins.length ? '<ul class="cs-wins">' + d.wins.slice(0, 6).map(function (w) {
      return '<li><span class="cs-wico">' + (w.kind === 'badge' ? w.icon : SQ_ICONS.ic(w.kind === 'level' ? 'star' : 'check-circle')) + '</span><span class="cs-wtext"><b>' + esc(w.name) + '</b> ' + esc(w.text) + '</span><small>' + ago(w.t) + '</small></li>';
    }).join('') + '</ul>' : '<p class="cs-empty">Wins will show up here as quests get finished.</p>');
    // ---- helpers ----
    var hb = document.getElementById('cs-helpbox'); if (hb) hb.hidden = sc.showHelpers === false;
    csSet('cs-help', d.helpers.length ? '<ul class="cs-help">' + d.helpers.map(function (h) {
      return '<li><div class="cs-hq" style="--c:' + br(h.quest).color + '">Stuck on <b>' + esc(h.title) + '</b>? Ask</div><div class="cs-hwho">' +
        h.helpers.map(function (p) { return '<span class="cs-hp">' + avatarImgTag(p.avatar, 'cs-av sm') + esc(p.name) + (p.wiz ? ' 🧙' : '') + '</span>'; }).join(' ') + '</div></li>';
    }).join('') + '</ul><p class="cs-tip">Try 3 before me: the hint, a classmate, then the teacher.</p>' : '<p class="cs-empty">Try 3 before me: the hint, a classmate, then the teacher.</p>');
    csFit();
    csTick();
  }
  // Projector screens can't scroll: shrink the characters, and drop whole list items that don't fit.
  // Students on the track: three layouts, tried best-first, each time starting again from the top
  // so the board can move back up when the track empties out.
  //   1. stacked: big avatar, full name, whole title card under it
  //   2. rows: one student per row, avatar on the left, name and card beside it
  //   3. badge: the compact grid; the card becomes an emoji badge on the avatar's corner
  // A layout is used only if it fits, the avatars stay big enough, and no card is cut off.
  function csFitTrack(rc, tr) {
    var fs = parseFloat(getComputedStyle(rc).fontSize) || 16, unit = fs / 18.4; // thresholds are written for an 18.4px board
    // fits = the track is not too tall, and no student tile spills out of its own step's column
    var fits = function () {
      return rc.scrollHeight <= rc.clientHeight + 2 && tr.scrollWidth <= tr.clientWidth + 2 &&
        ![].some.call(tr.querySelectorAll('.cs-st-kids'), function (k) { return k.scrollWidth > k.clientWidth + 1; });
    };
    var cut = function () { return [].some.call(tr.querySelectorAll('.cs-tcard'), function (c) { return c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1; }); };
    var avPx = function () { var a = tr.querySelector('.cs-kid-av'); return a ? a.getBoundingClientRect().width : 999; };
    var set = function (mode, av) { tr.classList.remove('m-stack', 'm-rows', 'm-badge', 'tight', 'tiny'); tr.classList.add(mode); tr.style.setProperty('--av', av + 'em'); };
    var plans = [['m-stack', [4.6, 4.1, 3.6, 3.2], 56], ['m-rows', [2.8, 2.5, 2.2, 1.9], 34]], done = false;
    if (tr.querySelector('.cs-kid')) plans.forEach(function (p) {
      if (done) return;
      for (var i = 0; i < p[1].length && !done; i++) {
        set(p[0], p[1][i]);
        // avatars must stay big enough on small projectors too (never under 48px stacked, 32px in rows)
        if (fits() && avPx() >= Math.max(p[2] * unit, p[0] === 'm-stack' ? 48 : 32) - 0.5 && !cut()) done = true;
      }
    });
    if (!done) {
      // badge layout: biggest avatars that fit, then the older tighter grids as a last resort
      var sizes = [2.9, 2.5, 2.1];
      for (var j = 0; j < sizes.length && !done; j++) { set('m-badge', sizes[j]); if (fits()) done = true; }
      if (!done) { tr.classList.add('tight'); tr.style.setProperty('--av', '1.6em'); if (!fits()) { tr.classList.add('tiny'); tr.style.setProperty('--av', '1.3em'); } }
    }
    // names are never cut with "…": shrink a name that is too wide, a little at a time
    [].forEach.call(tr.querySelectorAll('.cs-kid-name'), function (n) {
      n.style.fontSize = '';
      var size = 1;
      while (n.scrollWidth > n.clientWidth && size > 0.42) { size -= 0.06; n.style.fontSize = size + 'em'; }
    });
  }
  function csFit() {
    if (window.innerWidth <= 1100) return;
    var rc = document.getElementById('cs-race');
    if (rc) {
      var tr = rc.firstElementChild;
      if (tr && tr.classList.contains('cs-teams')) {
        tr.classList.remove('tight', 'tiny', 'compact');
        var cls = ['compact', 'tiny'];
        for (var k = 0; k < cls.length && rc.scrollHeight > rc.clientHeight + 2; k++) tr.classList.add(cls[k]);
      } else if (tr) csFitTrack(rc, tr);
    }
    [['cs-winsbox', '#cs-wins li'], ['cs-helpbox', '.cs-tip, #cs-help li']].forEach(function (x) {
      var card = document.getElementById(x[0]);
      if (!card || card.hidden) return;
      var items = card.querySelectorAll(x[1]);
      for (var i = items.length - 1; i >= 1 && card.scrollHeight > card.clientHeight + 2; i--) items[i].remove();
    });
  }
  window.addEventListener('resize', function () {
    if (!document.body.classList.contains('cs-on')) return;
    clearTimeout(S.csResize); S.csResize = setTimeout(function () {
      ['cs-wins', 'cs-help', 'cs-race'].forEach(function (id) { var el = document.getElementById(id); if (el) el.__src = null; });
      csPaint(false);
    }, 200);
  });
  // Long countdowns show hours (1:12:05); short ones show minutes and seconds (12:05)
  function csFmt(ms) {
    var sec = Math.max(0, Math.round(ms / 1000)), h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), r = sec % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }
  function csHM(t) { var d = new Date(t), h = d.getHours(), m = d.getMinutes(); return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM'); }
  // The clock card. With an end time set, the big number is the time left in class (one clock, not two):
  // orange in the last 5 minutes, red at the bell. Without one, it shows the time and asks when class ends.
  function csPhase(sc) { return sc.cycle ? Math.floor(csNow() / 1000 / sc.cycle) % 2 : 0; }
  function csTick() {
    var card = document.getElementById('cs-timecard');
    if (!card) return;
    var c = csClock(), sc = (S.cs && S.cs.data.cls.screen) || {}, left = csLeft();
    if (sc.cycle && csPhase(sc) !== S.csPhase && !document.querySelector('.modal-wrap')) { var rr = document.getElementById('cs-race'); if (rr) rr.__src = null; csPaint(false); }
    if (left && left.ms < -3 * 3600e3) left = null; // an end time from an earlier class: ignore it
    card.classList.toggle('counting', !!left);
    card.classList.toggle('warn', !!left && left.ms > 0 && left.ms <= 5 * 60e3);
    card.classList.toggle('over', !!left && left.ms <= 0);
    if (!left) {
      csSet('cs-tl', ''); csSet('cs-clock', c.time); csSet('cs-ampm', c.ampm); csSet('cs-date', esc(c.date));
      csSet('cs-left', '<form data-form="cs-end" class="cs-endform"><label>Class ends at <input type="time" name="at" required aria-label="Class ends at"></label><button class="cs-chip on">Count down</button></form>' +
        '<div class="cs-quick sm">or in ' + [10, 15, 20, 30, 40].map(function (n) { return '<button class="cs-chip" data-act="cs-timer" data-min="' + n + '">' + n + ' min</button>'; }).join('') + '</div>');
      return;
    }
    csSet('cs-tl', left.ms <= 0 ? 'Class is over' : 'Time left in class');
    csSet('cs-clock', csFmt(left.ms)); csSet('cs-ampm', '');
    csSet('cs-date', left.ms <= 0 ? 'Time to save and share!' : 'Now ' + esc(c.time + ' ' + c.ampm) + ' · Class ends ' + csHM(sc.endAt - (S.cs.skew || 0)));
    csSet('cs-left', (left.pct != null && left.ms > 0 ? '<div class="cs-bar sm"><i style="width:' + left.pct.toFixed(1) + '%"></i></div>' : '') +
      '<div class="cs-quick sm"><button class="cs-chip" data-act="cs-timer" data-min="+5">+5 min</button><button class="cs-chip" data-act="cs-timer" data-min="0">' + (left.ms <= 0 ? 'Clear' : 'Change') + '</button></div>');
  }
  // Help requests are checked every 5 seconds (separately from the 20-second refresh), with a doorbell for new ones.
  function csHelpLoad() {
    if (document.hidden) return;
    var c = tc(); if (!c) return;
    API.call('helpList', { classId: c.id }).then(function (res) {
      var seen = S.csHelpSeen || (S.csHelpSeen = {}), fresh = res.list.filter(function (h) { return !seen[h.who + h.at]; });
      if (S.csHelpLoaded && fresh.length) SQ_SOUND.play('doorbell');
      res.list.forEach(function (h) { seen[h.who + h.at] = 1; }); S.csHelpLoaded = true;
      res.list = helpKeep(res.list);
      S.csHelp = res; csHelpPaint();
    }).catch(function () { });
  }
  // Quick review from the projector. It shows only names, quest titles and project links.
  // Approve and Send back take effect on screen at once; the save happens in the background.
  // one-tap comments for the grading view: [kind, the button, the words added to the feedback]
  var QUICK_FB = [
    ['good', '🎉 Great work', 'Great work!'], ['good', '💡 Creative', 'Really creative idea!'], ['good', '🧹 Clean code', 'Your scripts are neat and easy to follow.'],
    ['good', '⭐ Beyond', 'You went beyond the checklist. Awesome!'],
    ['fix', '🚩 Green flag reset', 'Start your green flag script with a go to block, so it resets every time.'],
    ['fix', '🔗 Share it', 'Your project isn’t shared yet. Click Share, then turn in the link again.'],
    ['fix', '🧪 Test it', 'Something isn’t working yet. Test it, fix it, and turn it in again.'],
    ['fix', '📋 Checklist', 'Check the checklist: a part is missing.'],
    ['fix', '🙋 See me', 'Come and see me about this one.']];
  var SEND_BACK = ['Add your Scratch project link, then turn it in again.', 'Finish every step, then turn it in again.', 'Something is not working yet. Test it, fix it, and turn it in again.', 'Come and see me about this one.'];
  // The list of turned-in work: the small list fetched in the background if we have it,
  // otherwise whatever the teacher pages already loaded.
  function csPendingList() {
    var c = tc();
    if (S.csPending && c && S.csPending.classId === c.id) return S.csPending.list;
    return pendingList().map(function (x) { return { email: x.s.email, name: x.s.name, avatar: x.s.state.avatar, id: x.id, link: x.ns.link || '' }; });
  }
  function csPendingLoad() {
    var c = tc(); if (!c) return Promise.resolve();
    return API.call('pendingReviews', { classId: c.id }).then(function (res) {
      var g = S.revGone || {}, n = Date.now();
      // leave out anything the teacher approved or sent back a moment ago (its save may still be on the way)
      S.csPending = { classId: c.id, list: res.list.filter(function (x) { var k = x.email + '|' + x.id; return !(g[k] && n - g[k] < 30000); }) };
      // if the panel is open and nobody is in the middle of a send-back, show the fresh list
      var ul = document.querySelector('.rev-list'), panel = document.querySelector('.rev-panel');
      var shown = ul ? [].map.call(ul.children, function (li) { return li.getAttribute('data-email') + '|' + li.getAttribute('data-node'); }).join(',') : '';
      var fresh = S.csPending.list.map(function (x) { return x.email + '|' + x.id; }).join(',');
      if (panel && shown !== fresh && !(ul && ul.querySelector('.rev-back:not([hidden])'))) csReviewPanel(); // only redraw when something changed
    }).catch(function () { });
  }
  function csReviewPanel() {
    var list = csPendingList();
    modal('<h2 class="rev-panel"><svg class="i"><use href="#i-inbox"/></svg> Turned in, waiting for you</h2>' +
      (list.length ? '<ul class="help-list rev-list">' + list.map(function (x) {
        return '<li data-email="' + esc(x.email) + '" data-node="' + x.id + '">' + avatarImgTag(x.avatar, 'hl-av') + '<div class="grow"><b>' + esc(x.name) + '</b>' + (x.tested ? ' <span class="chip gold">🎓 tested out</span>' : '') + '<div class="small">' + esc(title(x.id)) + (x.link ? ' · <a href="' + esc(x.link) + '" target="_blank" rel="noopener">open project <svg class="i"><use href="#i-external"/></svg></a>' : ' · no link (shown in person)') + '</div>' +
          '<form class="rev-back" data-form="cs-back" hidden><select name="why" aria-label="Reason">' + SEND_BACK.map(function (r, i) { return '<option value="' + i + '">' + esc(r) + '</option>'; }).join('') + '</select><button class="btn small">Send</button><button type="button" class="btn small ghost" data-act="cs-back-cancel">Cancel</button></form></div>' +
          '<span class="rev-acts"><button class="btn small primary" data-act="cs-approve"><svg class="i"><use href="#i-check"/></svg> Approve</button><button class="btn small" data-act="cs-back"><svg class="i"><use href="#i-undo"/></svg> Send back</button></span></li>';
      }).join('') + '</ul><div class="row between"><span class="muted small">Only names and project links show here. A sent-back student sees the reason on their own screen; the class does not.</span>' +
        (list.length > 1 ? '<button class="btn small" data-act="cs-approve-all">Approve all ' + list.length + '</button>' : '') + '</div>'
        : '<p class="muted">Nothing is waiting. Nice!</p>') +
      '<div class="row"><button class="btn" data-act="close-modal">Close</button></div>', 'wide');
  }
  // Mark a review on screen straight away, then save it. If the save fails, reload so nothing is lost.
  function reviewNow(email, node, approve, feedback) {
    var st = S.teacher && S.teacher.students.filter(function (x) { return x.email === email; })[0];
    if (st && st.state.nodes[node]) { st.state.nodes[node].status = approve ? 'done' : 'returned'; st.state.nodes[node].feedback = feedback || ''; }
    if (S.cs && S.cs.data && S.cs.data.toReview) S.cs.data.toReview--;
    S.revGone = S.revGone || {}; S.revGone[email + '|' + node] = Date.now();
    if (S.csPending) S.csPending.list = S.csPending.list.filter(function (x) { return !(x.email === email && x.id === node); });
    return call('review', { email: email, node: node, approve: approve, feedback: feedback || '' }).catch(function () { return loadTeacher().then(function () { render(); }); });
  }
  function csReviewRowDone(li) {
    var ul = li.parentNode; li.remove();
    var all = document.querySelector('[data-act="cs-approve-all"]');
    if (all) { if (ul.children.length > 1) all.textContent = 'Approve all ' + ul.children.length; else all.remove(); }
    if (!ul.children.length) closeModal();
    csPaint(false);
  }
  function csHelpPaint() { if (S.cs) csPaint(false); }
  function csStart() {
    csStop();
    try { document.fonts.ready.then(function () { if (document.getElementById('cs-race')) csFit(); }); } catch (e) { }
    setTimeout(function () { if (document.getElementById('cs-race')) csFit(); }, 600);
    S.csHelpLoaded = false;
    csLoad(true);
    csHelpLoad();
    S.csTimers = [setInterval(csTick, 1000), setInterval(function () { csLoad(false); }, 20000), setInterval(csHelpLoad, 8000)];
  }
  function csSave(screen, teams) {
    var c = tc(), args = { classId: c.id, screen: screen };
    if (teams) { args.teams = teams.teams; args.teamOf = teams.teamOf; }
    return call('saveScreen', args).then(function (d) { S.cs.data = d; csPaint(false); return d; });
  }
  function csSetup() {
    var d = S.cs.data, sc = d.cls.screen || {}, teams = d.cls.teams || [];
    var focus = sc.focus || [];
    var studs = S.teacher.students.filter(function (s) { return s.classId === d.cls.id && !s.isTeacher; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var teamOf = {}; d.members.forEach(function (m) { teamOf[m.key] = m.team; });
    S.csDraft = { teams: teams.map(function (t) { return { name: t.name, color: t.color, id: t.id }; }), teamOf: teamOf };
    var h = '<h2><svg class="i"><use href="#i-sliders"/></svg> Class Screen setup</h2><form data-form="cs-setup" class="cs-setup">' +
      '<h3><svg class="i"><use href="#i-target"/></svg> What to work on</h3><label>Steps for today (one per line)<textarea name="agenda" rows="3">' + esc(sc.agenda || CS_AGENDA) + '</textarea></label>' +
      '<div class="small"><b>Focus quests</b> (up to 6). The board shows them as their own map, with each student on the quest they are doing.</div><div class="cs-pick">' + R.NODES.map(function (n) {
        return '<label class="cs-pickq"><input type="checkbox" name="f_' + n.id + '"' + (focus.indexOf(n.id) >= 0 ? ' checked' : '') + '> ' + SQ_ICONS.branch(R.NODE[n.id].branch) + ' ' + esc(title(n.id)) + '</label>';
      }).join('') + '</div>' +
      '<h3><svg class="i"><use href="#i-message"/></svg> Essential question</h3><p class="small muted">Leave this empty to show the quest’s essential question and big idea (recommended). Or type your own.</p><textarea name="question" rows="2" id="cs-qbox" placeholder="Leave empty to use the quest’s essential question">' + esc(sc.question || '') + '</textarea>' +
      '<div class="row"><button type="button" class="btn small" data-act="cs-q-random"><svg class="i"><use href="#i-dice"/></svg> A unit essential question</button><button type="button" class="btn small ghost" data-act="cs-q-clear">Use the quest’s essential question</button></div>' +
      '<h3>Show</h3><label class="switch"><input type="checkbox" name="showWins"' + (sc.showWins !== false ? ' checked' : '') + '> <svg class="i"><use href="#i-sparkles"/></svg> Recent wins</label>' +
      '<label class="switch"><input type="checkbox" name="showHelpers"' + (sc.showHelpers !== false ? ' checked' : '') + '> <svg class="i"><use href="#i-help"/></svg> Who to ask for help</label>' +
      '<label>Switch between Focus quests and the Team leaderboard by itself <select name="cycle">' + [[0, 'Off'], [15, 'Every 15 seconds'], [30, 'Every 30 seconds'], [60, 'Every minute'], [120, 'Every 2 minutes']].map(function (o) { return '<option value="' + o[0] + '"' + ((sc.cycle || 0) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="switch"><input type="checkbox" name="showDue"' + (sc.showDue !== false ? ' checked' : '') + '> <svg class="i"><use href="#i-clock"/></svg> Due date colors and the Due dates card (from Google Classroom)</label>' +
      '<label class="switch"><input type="checkbox" name="dark"' + (sc.dark ? ' checked' : '') + '> Dark screen (try it if the room is bright or the projector is dim)</label>' +
      '<h3><svg class="i"><use href="#i-users"/></svg> Teams</h3><div class="row"><select id="cs-nteams">' + [0, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<option value="' + n + '"' + (n === teams.length ? ' selected' : '') + '>' + (n ? n + ' teams' : 'No teams') + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn small" data-act="cs-shuffle"><svg class="i"><use href="#i-split"/></svg> Shuffle students into teams</button></div><div id="cs-teamedit"></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn primary">Save</button></div></form>';
    modal(h, 'wide');
    csTeamEditor(studs);
    document.getElementById('cs-nteams').addEventListener('change', function (e) {
      var n = +e.target.value, cur = S.csDraft.teams;
      S.csDraft.teams = []; for (var i = 0; i < n; i++) S.csDraft.teams.push(cur[i] || { name: CS_TEAMS[i][1], color: CS_TEAMS[i][0] });
      csTeamEditor(studs);
    });
  }
  function csTeamEditor(studs) {
    var box = document.getElementById('cs-teamedit');
    if (!box) return;
    var T = S.csDraft.teams;
    if (!T.length) { box.innerHTML = '<p class="small muted">Without teams, the screen groups students by the area of the map they are in.</p>'; return; }
    box.innerHTML = '<div class="cs-tnames">' + T.map(function (t, i) { return '<label class="cs-tname">' + teamDot(t.color) + ' <input data-tname="' + i + '" value="' + esc(t.name) + '" maxlength="24"></label>'; }).join('') + '</div>' +
      '<div class="cs-assign">' + studs.map(function (s) {
        var cur = S.csDraft.teamOf[s.email];
        var idx = T.findIndex ? T.findIndex(function (t) { return t.id === cur; }) : -1;
        if (typeof cur === 'number') idx = cur;
        return '<label class="cs-arow"><img class="cs-av sm" src="' + avatarURI(s.state.avatar) + '" alt=""> ' + esc(s.name) + ' <select data-temail="' + esc(s.email) + '"><option value="">—</option>' +
          T.map(function (t, i) { return '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select></label>';
      }).join('') + '</div>';
  }
  // Posting quests to Classroom and sending grades, for one class (Classroom page and Dashboard)
  function gcAssignHTML(c, onDash) {
    var h = '';
    // step 2: post quests
    h += '<div class="card"><h2>2. Post quests to Classroom</h2>';
    if (!c) h += '<p class="muted">Create or import a class first.</p>';
    else {
      if (!onDash) h += classPicker();
      if (!c.courseId) h += '<p class="muted">This class isn\'t linked to Google Classroom yet. Import or link it above.</p>';
      else {
        var posted = c.posted || {};
        h += '<p class="small">Linked to <a href="' + esc(c.courseLink || 'https://classroom.google.com/') + '" target="_blank" rel="noopener">' + esc(c.courseName || 'Classroom class') + ' <svg class="i"><use href="#i-external"/></svg></a>. Each quest becomes an assignment under the topic you choose, with a link that opens that quest. Students still turn quests in inside Scratch Quest.</p>' +
          '<form data-form="gc-post" data-class="' + c.id + '"><div class="row gc-name"><label>Topic (unit title) <input name="topic" maxlength="80" value="' + esc(c.gcTopic || 'Scratch Quest') + '" data-act="gc-name"></label>' +
          '<label>Unit number <input name="unit" maxlength="6" placeholder="e.g. 2" value="' + esc(c.gcUnit || '') + '" class="tiny-input" data-act="gc-name"></label>' +
          '<label>Label <input name="word" maxlength="20" placeholder="Lesson" value="' + esc(c.gcWord === undefined ? 'Quest' : c.gcWord) + '" class="tiny-input wide" data-act="gc-name"></label></div>' +
          '<p class="small gc-preview">Assignments will be titled like: <b id="gc-preview">' + esc(gcLabel(c.gcWord === undefined ? 'Quest' : c.gcWord, c.gcUnit || '', 3) + ': ' + title('t3')) + '</b></p><div class="gc-tiers">';
        for (var t = 1; t <= R.MAX_TIER; t++) {
          var p = posted[t], fkT = gcFork(t);
          // a fork counts as one assignment when it is posted that way, or will be (switch on, nothing posted one by one)
          if (fkT && !(p ? p.fork : c.gcForks !== false && !fkT.some(function (m) { return posted[m] && !posted[m].fork; }))) fkT = null;
          // each quest has its own due date box (shown once the quest is ticked)
          h += '<div class="gc-tier' + (p ? ' posted' : '') + '"><label class="gc-pick"' + (p ? ' title="Already posted. Tick it to post it again if you deleted it in Classroom (it won’t make a copy if it is still there)."' : '') + '><input type="checkbox" name="t' + t + '"' + (p ? ' data-posted="1"' : '') + (fkT ? ' data-fork="' + fkT.join(',') + '"' : '') + '><span class="gc-num">' + (c.gcUnit ? esc(c.gcUnit) + '.' : '') + t + '</span><span class="gc-t">' + tierTitleUI(t) + (fkT ? ' <span class="gc-fork">one grade for Quests ' + gcSpan(fkT) + ': <b class="gc-ftot" data-fork="' + fkT.join(',') + '">' + (p && p.total ? p.total : fkT.reduce(function (n, m) { return n + (+(R.tierIsProject(m) ? c.gcPointsProject : c.gcPoints) || 0); }, 0)) + '</b> pts in all</span>' : '') + '</span><span class="gc-pts' + (R.tierIsProject(t) ? ' proj' : '') + '" data-proj="' + (R.tierIsProject(t) ? 1 : 0) + '">' + (p && p.points ? p.points : R.tierIsProject(t) ? c.gcPointsProject : c.gcPoints) + ' pts</span></label>' +
            (p ? '<span class="gc-done"><span class="row gc-made"><a class="small" href="' + esc(p.link || '#') + '" target="_blank" rel="noopener">' + (p.state === 'PUBLISHED' ? '<svg class="i"><use href="#i-check-circle"/></svg> Posted' + (p.vid ? ' + video' : '') : '<svg class="i"><use href="#i-pencil"/></svg> Draft') + ' <svg class="i"><use href="#i-external"/></svg></a><button type="button" class="linklike small" data-act="gc-replace" data-class="' + c.id + '" data-tier="' + t + '" title="Delete this assignment in Classroom and post a fresh one with the settings above">Replace</button></span>' + '<label class="gc-due-posted small"><span>Due</span><input type="date" data-act="gc-due-set" data-class="' + c.id + '" data-tier="' + t + '" value="' + esc(p.due || '') + '" aria-label="Due date for quest ' + t + ' in Classroom"></label></span>'
              : '<label class="gc-due"><span>Due</span><input type="date" name="d' + t + '" aria-label="Due date for quest ' + t + '"></label>') + '</div>';
        }
        var noVid = Object.keys(posted).map(Number).filter(function (m) { return !posted[m].vid && R.NODES.some(function (n) { return n.tier === m && (S.boot.settings.videoDefaults || {})[n.id]; }); });
        h += '</div>' + (S.boot.settings.ytBlocked && noVid.length ? '<p class="small gc-note">Quest' + (noVid.length > 1 ? 's ' : ' ') + noVid.join(', ') + ': posted without the quest video. Google does not let Scratch Quest add a video to an assignment that already exists. Either add the YouTube video to the assignment in Classroom yourself (the links are on the Lessons page) and press Check Classroom, or use Replace (that deletes grades already sent to it). Until then those quests show no Video button.</p>' : '') + (c.gcForks !== false ? GC_FORKS.filter(function (fk) { return fk.some(function (m) { return posted[m] && !posted[m].fork; }); }).map(function (fk) {
          return '<p class="small gc-note">Quests ' + gcSpan(fk) + ' are posted one quest at a time, so each student gets a grade for every quest on their path. <button type="button" class="linklike small" data-act="gc-replace" data-merge="1" data-class="' + c.id + '" data-tier="' + fk.filter(function (m) { return posted[m]; })[0] + '">Make them one assignment</button></p>';
        }).join('') : '') + '<div class="gc-cal"></div>' + (Object.keys(posted).length ? '<p class="small muted gc-check-row">Deleted an assignment in Classroom? Tick it and post again, or <button type="button" class="btn small" data-act="gc-check" data-class="' + c.id + '"><svg class="i"><use href="#i-refresh"/></svg> Check Classroom</button> to unlock deleted ones and pick up changes made there.</p>' : '') +
          '<div class="row gc-opts"><button type="button" class="btn small ghost" data-act="gc-select" data-n="5">Select the next 5</button>' +
          '<label class="switch"><input type="checkbox" name="publish" data-act="gc-pref"' + (c.gcPublish ? ' checked' : '') + '> Publish now (otherwise saved as drafts for you to review)</label>' +
          '<label class="switch" title="Whichever path a student takes, the whole class has the same assignment and one grade for it"><input type="checkbox" name="forks" data-act="gc-pref"' + (c.gcForks !== false ? ' checked' : '') + '> One assignment for each fork (Quests ' + GC_FORKS.map(gcSpan).join(' and ') + ')</label>' +
          '<label title="Points for each lesson quest">Lesson points <input type="number" name="lessonPoints" min="0" max="1000" class="tiny-input" data-act="gc-pref" value="' + esc(c.gcPoints) + '"></label>' +
          '<label title="Points for a quest that finishes a project (Part 2 of a project, Capstone, Showcase)">Project points <input type="number" name="projectPoints" min="0" max="1000" class="tiny-input" data-act="gc-pref" value="' + esc(c.gcPointsProject) + '"></label>' +
          '<label title="Fills the due date of every ticked quest that has none yet">Same due date for all <input type="date" name="due" class="tiny-input" data-act="gc-due-all"></label></div>' +
          '<p class="small muted gc-saved">Topic, unit number, label, points and publish are remembered for this class.</p>' +
          '<div class="row"><button class="btn primary"><svg class="i"><use href="#i-upload"/></svg> Post selected quests</button>' +
          (Object.keys(posted).length ? '<button type="button" class="btn" data-act="gc-update" data-class="' + c.id + '"><svg class="i"><use href="#i-pencil"/></svg> Update posted quests…</button>' : '') + '<button type="button" class="btn small ghost danger" data-act="gc-unlink" data-class="' + c.id + '">Unlink from Classroom</button></div></form>';
      }
    }
    h += '</div>';
    if (c && c.courseId && Object.keys(c.posted || {}).length) h += '<div class="card" id="gc-grades"><h2>3. Send grades to Classroom</h2>' + gcGradesBox(c) + '</div>';
    if (gcLinked().length) h += '<div class="card" id="gc-cats"><h2>4. Grade categories (for the PowerSchool export)</h2>' + catBox() + '</div>';
    if (c) h += '<div class="card" id="ml-card"><h2><svg class="i"><use href="#i-send"/></svg> Email students with past-due quests</h2><p class="small">Each student who has a quest past its Classroom due date and not turned in gets their own email, from your school account, listing only their own quests and a link back here. You see who is on the list before anything is sent. Nothing is ever sent on a timer.</p>' +
      '<label class="small">Add a note (optional) <input id="ml-note" maxlength="500" placeholder="e.g. Come see me during WIN block"></label>' +
      '<div class="row"><button class="btn primary" data-act="ml-go" data-class="' + c.id + '">Email ' + esc(c.name) + '…</button>' + (Object.keys(liveClassIds()).length > 1 ? '<button class="btn" data-act="ml-go">Email all classes…</button>' : '') + '</div>' +
      (c.mailAt ? '<p class="small muted">Last sent to this class ' + new Date(c.mailAt).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '.</p>' : '') + '</div>';
    if (c) h += '<div class="card" id="lg-card"><h2><svg class="i"><use href="#i-lock"/></svg> Letter grades <span class="muted small">only you see this</span></h2>' + letterBox(c) + '</div>';
    return h;
  }
  function tClassroom() {
    S.gc = S.gc || {};
    var c = tc();
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-school"/></svg> Google Classroom</h1><p class="muted">Bring in your Classroom rosters and post quests as Classroom assignments.</p></div></div>';
    h += '<div class="card privacy"><h2><svg class="i"><use href="#i-lock"/></svg> What Scratch Quest uses from Classroom</h2><ul class="small">' +
      '<li><b>Reads</b> the class lists of the Classroom classes <i>you choose to import</i>: each student\'s school email and name.</li>' +
      '<li><b>Stores</b> only the school email and the first name + last initial (like "Maya L."), in your own Google Sheet. No photos, no full names.</li>' +
      '<li><b>Creates</b> assignments only when you click Post. It never changes your rosters, grades, or other assignments.</li>' +
      '<li>Only teacher accounts can use this page. Students never get Classroom access through Scratch Quest.</li></ul></div>';
    // step 1: courses
    h += '<div class="card"><h2>1. Import a class</h2>';
    if (!S.gc.courses) {
      h += '<p>Load the Classroom classes you teach. Then import one to add its students automatically. They won\'t need a class code.</p><button class="btn primary" data-act="gc-load"><svg class="i"><use href="#i-inbox"/></svg> Load my Classroom classes</button>';
    } else if (!S.gc.courses.length) {
      h += '<p>No active Classroom classes found where you are a teacher.</p><button class="btn" data-act="gc-load">Try again</button>';
    } else {
      h += '<div class="gc-list">' + S.gc.courses.map(function (co) {
        var linked = co.linkedClassId && S.teacher.classes.filter(function (k) { return k.id === co.linkedClassId; })[0];
        return '<div class="gc-course"><div class="gc-name"><b>' + esc(co.name) + '</b>' + (co.section ? ' <span class="muted">· ' + esc(co.section) + '</span>' : '') +
          (linked ? '<div class="small gc-linked"><svg class="i"><use href="#i-check-circle"/></svg> Linked to <b>' + esc(linked.name) + '</b>' + (linked.syncedAt ? ' · synced ' + ago(linked.syncedAt) : '') + '</div>' : '') + '</div>' +
          (linked
            ? '<button class="btn small" data-act="gc-import" data-course="' + esc(co.id) + '" data-style="' + esc(linked.nameStyle || 'initial') + '"><svg class="i"><use href="#i-refresh"/></svg> Sync roster</button>'
            : '<form class="gc-import" data-form="gc-import" data-course="' + esc(co.id) + '"><select name="classId"><option value=""><svg class="i"><use href="#i-plus"/></svg> New Scratch Quest class</option>' +
              S.teacher.classes.filter(function (k) { return !k.courseId && !k.archived; }).map(function (k) { return '<option value="' + k.id + '">Link to: ' + esc(k.name) + '</option>'; }).join('') +
              '</select><select name="nameStyle"><option value="initial">Show names as: Maya L.</option><option value="first">Show names as: Maya</option></select><button class="btn small primary">Import</button></form>') + '</div>';
      }).join('') + '</div>';
    }
    if (S.gc.msg) h += '<div class="banner done small">' + S.gc.msg + '</div>';
    h += '</div>';
    h += gcAssignHTML(c, false);
    return h;
  }
  // ---- Grade categories: Google's API can read an assignment's category but not set it, so this finds the
  // assignments that need one and links to each; the "try" button settles whether Google will take it from here.
  function catNote(r) {
    var k = r && r.cat; if (!k || !(k.set + k.ignored)) { if (k && !k.found) S.catNote = 'This Classroom class has no grade category called “' + k.want + '”, so none was asked for.'; return; }
    S.catNote = k.ignored ? 'Just posted: Google ignored the grade category on ' + k.ignored + ' assignment' + (k.ignored === 1 ? '' : 's') + (k.set ? ' and set it on ' + k.set : '') + '. Set it in Classroom (Check all classes lists them).' : 'Just posted: Google put ' + k.set + ' assignment' + (k.set === 1 ? '' : 's') + ' in ' + k.want + '.';
  }
  function catWant() { var w = ''; try { w = localStorage.getItem('sq-cat') || ''; } catch (e) { } return w || 'Classwork'; }
  function catBox() {
    var k = S.cat || {}, h = '<p class="small">Classroom’s export to PowerSchool fails with “No matching Grade Category was found” unless each assignment has a grade category that matches one in PowerSchool. <b>Google only lets the teacher set it</b>, on the assignment’s own Edit page; an app can read it but not change it. This finds the assignments that still need it.</p>' +
      '<div class="row gc-opts"><label>Category name <input id="cat-want" class="tiny-input wide" maxlength="60" value="' + esc(catWant()) + '"></label><button class="btn primary" data-act="cat-check"' + (k.busy ? ' disabled' : '') + '>' + (k.busy ? '<span class="spinner sm"></span> Checking…' : 'Check all classes') + '</button></div>';
    if (S.catNote) h += '<p class="small gc-note">' + esc(S.catNote) + '</p>';
    if (k.rows && k.rows.length) {
      var links = 0;
      h += k.rows.map(function (r) {
        if (r.error) return '<div class="cat-cls"><b>' + esc(r.name) + '</b> <span class="gc-note small">' + esc(r.error) + '</span></div>';
        if (!r.total) return '<div class="cat-cls"><b>' + esc(r.name) + '</b> <span class="muted small">none of its posted quests were found in Classroom (press Check Classroom on that class)</span></div>';
        if (!r.off.length) return '<div class="cat-cls"><b>' + esc(r.name) + '</b> <span class="cat-ok">all ' + r.total + ' are in ' + esc(k.want) + ' ✓</span></div>';
        links += r.off.length;
        return '<div class="cat-cls"><b>' + esc(r.name) + '</b> <span class="muted small">' + r.off.length + ' of ' + r.total + ' to fix</span><ul class="small">' + r.off.map(function (o) {
          return '<li><a href="' + esc(o.link) + '" target="_blank" rel="noopener">' + esc(o.title) + ' <svg class="i"><use href="#i-external"/></svg></a> <span class="muted">' + (o.now ? 'now in “' + esc(o.now) + '”' : 'no category') + '</span></li>'; }).join('') + '</ul></div>';
      }).join('');
      if (links) h += '<p class="small">Open each one, press <b>Edit</b>, pick <b>' + esc(k.want) + '</b> under Grade category, then <b>Save</b>.</p><div class="row"><button class="btn small" data-act="cat-copy"><svg class="i"><use href="#i-clipboard"/></svg> Copy the links</button><button class="btn small ghost" data-act="cat-try"' + (k.busy ? ' disabled' : '') + '>Try to set them from here</button></div>';
      if (k.tried) h += '<p class="small gc-note">' + esc(k.tried) + '</p>';
    }
    return h + '<details class="small"><summary>Other things the export needs</summary><ul><li>Only <b>returned</b> grades export (tick “return” when you send grades), or work Classroom marks Missing or Excused.</li><li>An assignment’s due date must fall inside the current PowerSchool grading period.</li><li>New quests are posted asking for this category; the box above says whether Google took it.</li></ul></details>';
  }
  // one class after another, never in parallel
  function catRun(action, each) {
    var el = document.getElementById('cat-want'), want = (el && el.value.trim()) || 'Classwork', list = gcLinked(), i = 0;
    try { localStorage.setItem('sq-cat', want); } catch (e) { }
    S.cat = { want: want, rows: action === 'classroomCats' ? [] : (S.cat || {}).rows, busy: true };
    var paint = function () { var b = document.getElementById('gc-cats'); if (b) b.innerHTML = '<h2>4. Grade categories (for the PowerSchool export)</h2>' + catBox(); };
    var next = function () {
      if (i >= list.length) { S.cat.busy = false; paint(); return Promise.resolve(); }
      var c = list[i++];
      return API.call(action, { classId: c.id, want: want }).then(function (r) { return each(c, r); }, function (e) { return each(c, { error: String(e && e.message || e) }); }).then(function (stop) { paint(); if (stop) { S.cat.busy = false; paint(); return; } return next(); });
    };
    paint();
    return next();
  }
  // ---- Letter grades, for the teacher only (never on the Class Screen, never sent to students)
  function letterOf(p) { var sc = [[97, 'A+'], [93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [67, 'D+'], [63, 'D'], [60, 'D-']], i; for (i = 0; i < sc.length; i++) if (p >= sc[i][0]) return sc[i][1]; return 'F'; }
  function gradeCalc(c, st, term, inTerm) {
    var e = 0, p = 0, wait = 0, late = 0, today = isoDay(new Date()), mode = (term && term.late) || 'half', t;
    for (t = 1; t <= R.MAX_TIER; t++) {
      // on a fork, the quest of the path this student is on
      var best = null, bs = -1;
      R.NODES.forEach(function (n) { if (n.tier !== t) return; var x = st.state.nodes[n.id], k = !x ? 0 : x.status === 'done' ? 3 : x.status === 'submitted' ? 2 : 1; if (k > bs) { bs = k; best = n; } });
      var ns = st.state.nodes[best.id] || {}, mx = questMaxUI(best.id, c.id), due = ((c.posted || {})[t] || {}).due || '';
      if (inTerm) { var day = due || (ns.submittedAt ? isoDay(new Date(ns.submittedAt)) : ''); if (!day || day < term.start || day > term.end) continue; }
      if (ns.status === 'done') { e += ns.grade && ns.grade.max > 0 ? ns.grade.points / ns.grade.max * mx : mx; p += mx; }
      else if (ns.status === 'submitted') wait++;
      else if (due && due < today) { late++; if (mode === 'half') { e += mx / 2; p += mx; } else if (mode === 'zero') p += mx; }
    }
    var pct = p ? Math.round(e / p * 100) : null;
    return { pct: pct, letter: pct === null ? '–' : letterOf(pct), wait: wait, late: late };
  }
  function letterBox(c) {
    var term = S.teacher.term || { start: '', end: '', late: 'half' }, has = !!(term.start && term.end);
    var h = '<p class="small muted">For your eyes only: not on the Class Screen, not shown to students, and it changes no XP, rank or badge. Open it when your screen is not being projected.</p>' +
      '<form class="row gc-opts" data-form="term"><label>Term starts <input type="date" name="start" class="tiny-input" value="' + esc(term.start) + '"></label><label>ends <input type="date" name="end" class="tiny-input" value="' + esc(term.end) + '"></label>' +
      '<label>Past due, not turned in <select name="late">' + [['half', 'counts as half credit'], ['zero', 'counts as zero'], ['out', 'is left out']].map(function (o) { return '<option value="' + o[0] + '"' + (term.late === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label><button class="btn small">Save for all classes</button></form>';
    if (!S.lgOpen) return h + '<button class="btn" data-act="lg-toggle"><svg class="i"><use href="#i-eye"/></svg> Show letter grades for ' + esc(c.name) + '</button>';
    var rows = (S.teacher.students || []).filter(function (s) { return s.classId === c.id && !s.isTeacher; }).map(function (s) {
      var u = gradeCalc(c, s, term, false), tm = has ? gradeCalc(c, s, term, true) : null, k = tm || u;
      return { name: s.name, u: u, t: tm, flag: (k.pct !== null && k.pct < 70) || k.late >= 2, pct: k.pct };
    }).sort(function (a, b) { return (b.flag - a.flag) || ((a.pct === null ? 999 : a.pct) - (b.pct === null ? 999 : b.pct)) || (a.name < b.name ? -1 : 1); });
    var cell = function (g) { return g ? '<b>' + g.letter + '</b>' + (g.pct === null ? '' : ' <span class="muted">' + g.pct + '%</span>') : '<span class="muted">set the term dates</span>'; };
    return h + '<button class="btn small ghost" data-act="lg-toggle">Hide</button><table class="gc-grade-table lg-table"><tr><th>Student</th><th>Whole unit</th><th>This term</th><th>Waiting for review</th><th>Past due</th></tr>' +
      rows.map(function (r) { var k = r.t || r.u; return '<tr' + (r.flag ? ' class="lg-flag"' : '') + '><td>' + (r.flag ? '<span class="lg-dot" title="Check in">●</span> ' : '') + esc(r.name) + '</td><td>' + cell(r.u) + '</td><td>' + cell(r.t) + '</td><td>' + (k.wait || '') + '</td><td>' + (k.late || '') + '</td></tr>'; }).join('') + '</table>' +
      '<p class="small muted"><b>How it is worked out:</b> the score you gave on each approved quest, added up, divided by the points those quests are worth, then rounded (A 93, B 83, C 73, D 63, with + and −). Work waiting for your review is not counted either way; past-due work that was not turned in counts the way you chose above. A dash means nothing is graded yet. <span class="lg-dot">●</span> = check in: under 70%, or two or more quests past due. “This term” takes quests whose due date (or, with none, the day they were turned in) is inside the term.</p>';
  }
  // Send grades: one button, results listed per quest
  function gcGradesBox(c) {
    var r = S.gcGrades && S.gcGrades.classId === c.id ? S.gcGrades : null;
    var h = '<p class="small">Every student whose quest you <b>approved</b> gets the assignment’s full points, on their own submission of the assignment Scratch Quest posted. Students who haven’t finished, or are still waiting for your review, are left blank, so grades you typed in Classroom yourself are never changed. Run it again any time: only new grades are sent.</p>' +
      '<div class="row gc-opts"><button class="btn primary" data-act="gc-grades" data-class="' + c.id + '"><svg class="i"><use href="#i-send"/></svg> Send grades to Classroom</button>' +
      (gcLinked().length > 1 ? '<button class="btn" data-act="gc-grades-all"><svg class="i"><use href="#i-send"/></svg> Send grades for all classes</button>' : '') +
      '<label class="switch"><input type="checkbox" id="gc-return"' + (S.gcReturn ? ' checked' : '') + '> Also return them, so students see their grades</label>' +
      '<label class="switch"><input type="checkbox" id="gc-late"' + (S.gcLate !== false ? ' checked' : '') + '> Past due and not turned in: give 50% until it is turned in and approved</label></div>';
    if (r) {
      h += '<p class="small muted">Sent ' + new Date(r.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + (r.partial ? ' · <b>not finished: click Send again</b>' : '') + '</p><table class="gc-grade-table"><tr><th>Quest</th><th>Points</th><th>Sent</th><th>Already there</th><th>Waiting for review</th><th>Not finished</th></tr>' +
        r.results.map(function (x) {
          return '<tr><td><b>' + gcLabel(c.gcWord === undefined ? 'Quest' : c.gcWord, c.gcUnit || '', x.fork ? gcSpan(x.fork) : x.tier) + '</b> ' + esc(x.title) + (x.note ? '<div class="small gc-note">' + esc(x.note) + '</div>' : '') + (x.failed ? '<div class="small gc-note">' + x.failed + ' could not be saved. Click Send again.</div>' : '') + '</td>' +
            '<td>' + (x.points || '–') + '</td><td>' + x.graded + (x.returned ? ' <span class="muted">(' + x.returned + ' returned)</span>' : '') + '</td><td>' + x.same + '</td><td>' + (x.waiting ? '<a href="#/t/review">' + x.waiting + '</a>' : 0) + '</td><td>' + x.notDone + (x.late ? ' <span class="muted">(' + x.late + ' given 50%)</span>' : '') + '</td></tr>';
        }).join('') + '</table>';
    }
    return h;
  }
  function gcSendGrades(classId, btn) {
    var ret = document.getElementById('gc-return');
    S.gcReturn = !!(ret && ret.checked);
    var lt = document.getElementById('gc-late'); S.gcLate = !lt || lt.checked;
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner sm"></span> Sending grades… (this can take a minute)'; }
    return call('classroomGrades', { classId: classId, returnGrades: S.gcReturn, late50: S.gcLate }).then(function (r) {
      r.classId = classId; r.at = Date.now(); S.gcGrades = r;
      var n = r.results.reduce(function (a, x) { return a + x.graded; }, 0);
      SQ_SOUND.play('correct');
      toast('<svg class="i"><use href="#i-check-circle"/></svg> ' + (n ? 'Sent ' + n + ' grade' + (n === 1 ? '' : 's') + ' to Classroom.' : 'Classroom is already up to date.'));
      render(); var g = document.getElementById('gc-grades'); if (g) g.scrollIntoView({ block: 'nearest' });
    }).catch(function () { render(); });
  }
  // ---- Due date calendar (like Pixel Trail's): press a quest, then press a day; or spread quests over school days.
  // It works on the posting form's own boxes: a planned quest gets its date box filled and is ticked;
  // a quest already in Classroom has its due date changed there.
  function isoDay(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayOfText(x) { var p = String(x || '').split('-').map(Number); return p[0] && p[1] && p[2] ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function isWeekend(d) { return d.getDay() === 0 || d.getDay() === 6; }
  function gcCalRows(f) {
    return Array.prototype.map.call(f.querySelectorAll('.gc-tier'), function (row) {
      var cb = row.querySelector('input[type=checkbox]'), t = +cb.name.slice(1), made = row.querySelector('[data-act="gc-due-set"]'), plan = row.querySelector('input[name="d' + t + '"]');
      return { t: t, cb: cb, made: made, plan: plan, due: (made || plan || {}).value || '', title: (row.querySelector('.gc-t') || {}).textContent || '' };
    });
  }
  function gcCalSet(f, t, date) {
    var r = gcCalRows(f).filter(function (x) { return x.t === t; })[0];
    if (!r) return;
    if (r.made) { if (r.made.value !== date) { r.made.value = date; r.made.dispatchEvent(new Event('change', { bubbles: true })); } }
    else if (r.plan) { r.plan.value = date; r.cb.checked = true; }
  }
  function gcCalDraw() {
    var f = document.querySelector('form[data-form="gc-post"]'), box = f && f.querySelector('.gc-cal');
    if (!box) return;
    var C = S.gcCal = S.gcCal || {}, rows = gcCalRows(f), today = isoDay(new Date());
    if (!C.month) {
      // open on the month of the first planned or posted date, else this month
      var firstDue = rows.map(function (r) { return r.due; }).filter(Boolean).sort()[0];
      C.month = (firstDue && firstDue >= today ? firstDue : today).slice(0, 7);
    }
    var ym = C.month.split('-').map(Number), year = ym[0], mon = ym[1] - 1;
    var lead = (new Date(year, mon, 1).getDay() + 6) % 7, days = new Date(year, mon + 1, 0).getDate();
    var byDay = {};
    rows.forEach(function (r) { if (r.due) (byDay[r.due] = byDay[r.due] || []).push(r); });
    var chip = function (r) {
      return '<button type="button" class="cal-chip ' + (r.made ? 'made' : 'planned') + (C.moving === r.t ? ' moving' : '') + (R.tierIsProject(r.t) ? ' proj' : '') + '" draggable="true" data-act="cal-chip" data-tier="' + r.t + '" aria-pressed="' + (C.moving === r.t) + '" title="Press, then press a day (or drag it to a day)"><b>' + r.t + '</b> ' + esc(r.title.replace(/^Choose a path:\s*/, '').slice(0, 26)) + '</button>';
    };
    var waiting = rows.filter(function (r) { return !r.due; });
    var mv = C.moving ? rows.filter(function (r) { return r.t === C.moving; })[0] : null;
    var h = '<div class="cal-plan"><b><svg class="i"><use href="#i-clock"/></svg> Plan the due dates</b><span class="row cal-spread"><label>First due date <input type="date" id="cal-start" value="' + esc(C.start || today) + '"></label>' +
      '<label>School days between <input type="number" id="cal-gap" min="1" max="10" value="' + (C.gap || 1) + '" class="tiny-input"></label><button type="button" class="btn small" data-act="cal-spread">Spread the ticked quests</button></span></div>' +
      '<div class="row between cal-nav"><button type="button" class="btn small" data-act="cal-month" data-d="-1" aria-label="Earlier month">◀</button><b class="notr">' + new Date(year, mon, 1).toLocaleDateString([], { month: 'long', year: 'numeric' }) + '</b><button type="button" class="btn small" data-act="cal-month" data-d="1" aria-label="Later month">▶</button></div>' +
      '<p class="small cal-hint' + (mv ? ' on' : ' muted') + '">' + (mv ? 'Now press the day Quest ' + mv.t + ' is due.' : 'Press a quest, then press a day (or drag it). Solid ones are already in Classroom; outlined ones are planned and get posted when you click Post.') + '</p>' +
      (waiting.length ? '<div class="cal-wait"><span class="small muted">No date yet:</span> ' + waiting.map(chip).join('') + '</div>' : '') +
      '<div class="cal-grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return '<div class="cal-head">' + d + '</div>'; }).join('');
    for (var i = 0; i < lead; i++) h += '<div class="cal-day blank"></div>';
    for (var n = 1; n <= days; n++) {
      var date = new Date(year, mon, n), key = isoDay(date);
      h += '<div class="cal-day' + (isWeekend(date) ? ' weekend' : '') + (key === today ? ' today' : '') + (mv ? ' target' : '') + '" data-act="cal-day" data-date="' + key + '"' + (mv ? ' role="button" tabindex="0"' : '') +
        ' aria-label="' + esc(date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })) + '"><span class="cal-num">' + n + '</span>' + (byDay[key] || []).map(chip).join('') + '</div>';
    }
    box.innerHTML = h + '</div>';
  }
  function gcCalSpread() {
    var f = document.querySelector('form[data-form="gc-post"]'); if (!f) return;
    var C = S.gcCal = S.gcCal || {}, first = dayOfText(document.getElementById('cal-start').value);
    if (!first) { toast('Choose the first due date.'); return; }
    C.start = isoDay(first); C.gap = Math.max(1, Math.min(10, Math.round(+document.getElementById('cal-gap').value) || 1));
    var rows = gcCalRows(f).filter(function (r) { return !r.made; });
    // with nothing ticked, every quest not yet in Classroom is spread
    if (!rows.some(function (r) { return r.cb.checked; })) rows.forEach(function (r) { r.cb.checked = true; });
    var list = rows.filter(function (r) { return r.cb.checked; }).sort(function (a, b) { return a.t - b.t; }), d = new Date(first);
    list.forEach(function (r) {
      while (isWeekend(d)) d.setDate(d.getDate() + 1);
      r.plan.value = isoDay(d);
      for (var k = 0; k < C.gap; k++) { d.setDate(d.getDate() + 1); while (isWeekend(d)) d.setDate(d.getDate() + 1); }
    });
    C.month = C.start.slice(0, 7); C.moving = null;
    gcCalDraw();
    toast('<svg class="i"><use href="#i-clock"/></svg> <div>' + list.length + ' quest' + (list.length === 1 ? '' : 's') + ' spread from ' + esc(fmtDue(C.start)) + ', skipping weekends. Check the calendar, then post.</div>');
  }
  function gcCalPlace(date) {
    var f = document.querySelector('form[data-form="gc-post"]'), C = S.gcCal || {};
    if (!f || !C.moving) return;
    var t = C.moving; C.moving = null;
    gcCalSet(f, t, date); gcCalDraw();
  }
  document.addEventListener('dragstart', function (e) { var c = e.target.closest && e.target.closest('.cal-chip'); if (c) { (S.gcCal = S.gcCal || {}).moving = +c.getAttribute('data-tier'); try { e.dataTransfer.setData('text/plain', c.getAttribute('data-tier')); e.dataTransfer.effectAllowed = 'move'; } catch (x) { } } });
  document.addEventListener('dragover', function (e) { var d = e.target.closest && e.target.closest('.cal-day:not(.blank)'); if (d && S.gcCal && S.gcCal.moving) { e.preventDefault(); d.classList.add('over'); } });
  document.addEventListener('dragleave', function (e) { var d = e.target.closest && e.target.closest('.cal-day'); if (d) d.classList.remove('over'); });
  document.addEventListener('drop', function (e) { var d = e.target.closest && e.target.closest('.cal-day:not(.blank)'); if (d && S.gcCal && S.gcCal.moving) { e.preventDefault(); gcCalPlace(d.getAttribute('data-date')); } });
  document.addEventListener('dragend', function () { if (S.gcCal && S.gcCal.moving && !document.querySelector('.cal-chip.moving')) { S.gcCal.moving = null; gcCalDraw(); } });
  // Change quests that are already posted: name and unit number, topic, points, due dates
  function gcUpdateModal(cid) {
    var c = (S.teacher.classes || []).filter(function (k) { return k.id === cid; })[0], f = document.querySelector('form[data-form="gc-post"]');
    if (!c || !f) return;
    var e = f.elements, posted = c.posted || {}, ts = Object.keys(posted).map(Number).sort(function (a, b) { return a - b; });
    var ticked = ts.filter(function (t) { var cb = f.querySelector('input[name="t' + t + '"]'); return cb && cb.checked; });
    var sample = gcLabel(e.word.value, e.unit.value, ts[0] || 1) + ': ' + title(R.NODES.filter(function (n) { return n.tier === (ts[0] || 1); })[0].id);
    modal('<h2><svg class="i"><use href="#i-pencil"/></svg> Update posted quests in Classroom</h2>' +
      '<p class="small muted">Uses the settings on the form: topic, unit number, label, points, and each quest’s Due box. Grades and student work are not touched.</p>' +
      '<label class="switch"><input type="checkbox" name="rename" checked> Rename with the label and unit number (like <b>' + esc(sample) + '</b>)</label>' +
      '<label class="switch"><input type="checkbox" name="moveTopic" checked> Put them under the topic <b>' + esc(e.topic.value || 'Scratch Quest') + '</b></label>' +
      '<label class="switch"><input type="checkbox" name="setPoints"> Set points (lessons ' + esc(e.lessonPoints.value) + ', projects ' + esc(e.projectPoints.value) + ')</label>' +
      '<label class="switch"><input type="checkbox" name="setDues"> Set due dates from each quest’s Due box</label>' +
      '<div class="small"><b>Which quests</b> <button type="button" class="linklike small" data-act="gc-upd-all">all</button> · <button type="button" class="linklike small" data-act="gc-upd-none">none</button></div>' +
      '<div class="gc-upd-list">' + ts.map(function (t) {
        return '<label class="check small-check"><input type="checkbox" name="u' + t + '"' + (!ticked.length || ticked.indexOf(t) >= 0 ? ' checked' : '') + '><span class="box"></span><span><b>' + gcLabel(e.word.value, e.unit.value, t) + '</b> ' + esc(title(R.NODES.filter(function (n) { return n.tier === t; })[0].id)) + (posted[t].state === 'PUBLISHED' ? '' : ' <span class="muted">(draft)</span>') + '</span></label>';
      }).join('') + '</div>' +
      '<div class="row"><button class="btn primary" data-act="gc-update-go" data-class="' + cid + '">Update in Classroom</button><button class="btn ghost" data-act="close-modal">Cancel</button></div>', 'wide');
  }
  function fmtDue(x) { var d = String(x).split('-').map(Number); return new Date(d[0], d[1] - 1, d[2]).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); }
  // save this class's posting choices shortly after the teacher changes one
  function gcPrefSave(f) {
    clearTimeout(S.gcPrefT);
    S.gcPrefT = setTimeout(function () {
      var el = f.elements, cid = f.getAttribute('data-class');
      var prefs = { classId: cid, topic: el.topic.value, unit: el.unit.value, word: el.word.value, lessonPoints: el.lessonPoints.value, projectPoints: el.projectPoints.value, publish: el.publish.checked, forks: el.forks.checked };
      call('classroomPrefs', prefs).then(function () {
        var c = (S.teacher.classes || []).filter(function (k) { return k.id === cid; })[0];
        if (c) { c.gcTopic = prefs.topic || c.gcTopic; c.gcUnit = prefs.unit; c.gcWord = prefs.word; c.gcPoints = +prefs.lessonPoints || 0; c.gcPointsProject = +prefs.projectPoints || 0; c.gcPublish = prefs.publish; if ((c.gcForks !== false) !== prefs.forks) { c.gcForks = prefs.forks; var y0 = window.scrollY; render(); window.scrollTo(0, y0); return; } }
        var n = f.querySelector('.gc-saved'); if (n) { n.textContent = '✓ Saved for this class. Topic, unit number, label, points and publish are remembered.'; }
      }).catch(function () { });
    }, 700);
  }
  // forks: the runs of quests where students pick a road
  var GC_FORKS = (function () { var o = [], run = null, t; for (t = 1; t <= R.MAX_TIER + 1; t++) { if (R.NODES.filter(function (n) { return n.tier === t; }).length > 1) { if (!run) o.push(run = []); run.push(t); } else run = null; } return o; })();
  function gcFork(t) { return GC_FORKS.filter(function (f) { return f.indexOf(+t) >= 0; })[0] || null; }
  function gcSpan(f) { return f[0] + '–' + f[f.length - 1]; }
  function gcLabel(word, unit, t) { word = String(word || '').trim(); unit = String(unit || '').trim(); return (word ? word + ' ' : '') + (unit ? unit + '.' : '') + t; }
  function tierTitleUI(t) {
    var nodes = R.NODES.filter(function (n) { return n.tier === t; });
    if (nodes.length === 1) return esc(title(nodes[0].id));
    return 'Choose a path: ' + nodes.map(function (n) { return SQ_ICONS.branch(R.NODE[n.id].branch) + ' ' + esc(title(n.id)); }).join(' / ');
  }
  function tClasses() {
    var h = '<div class="t-head"><div><h1><svg class="i"><use href="#i-sliders"/></svg> Classes</h1></div></div><div class="card">' + createClassForm() + '</div>' + tData();
    S.teacher.classes.forEach(function (c) { h += classSetHTML(c); });
    return h;
  }
  function classSetHTML(c) {
      var n = S.teacher.students.filter(function (s) { return s.classId === c.id && !s.isTeacher; }).length, h = '';
      h += '<div class="card class-set' + (c.archived ? ' archived' : '') + '"><form data-form="class-set" data-id="' + c.id + '">' +
        '<div class="row between"><input name="name" value="' + esc(c.name) + '" class="h-input" maxlength="40"><div class="code-card small"><span>Code</span><b>' + esc(c.code) + '</b><button type="button" class="btn small ghost" data-act="new-code" data-id="' + c.id + '">New code</button></div></div>' +
        '<p class="muted small">' + n + ' students</p>' +
        '<label>Pacing gate — students can work up to quest tier <b class="gate-val">' + c.openThrough + '</b> <span class="muted gate-name">(' + esc(tierName(c.openThrough)) + ')</span>' +
        '<input type="range" name="openThrough" min="1" max="' + R.MAX_TIER + '" value="' + c.openThrough + '" data-act="gate"></label>' +
        '<label class="switch"><input type="checkbox" name="requireApproval"' + (c.requireApproval ? ' checked' : '') + '> Teacher approves each quest before it counts (recommended)</label>' +
        '<label class="switch"><input type="checkbox" name="moveOn"' + (c.moveOn !== false ? ' checked' : '') + '> Students can start the next quest while their work waits for your review (XP and badges still wait for approval)</label>' +
        '<label class="switch"><input type="checkbox" name="requireLink"' + (c.requireLink ? ' checked' : '') + '> Require a Scratch project link to turn in</label>' +
        '<label class="switch"><input type="checkbox" name="testOut"' + (c.testOut !== false ? ' checked' : '') + '> Students can test out of the five starter quests (a harder 5-question test, then a proof project you review)</label>' +
        '<label class="switch"><input type="checkbox" name="wizards"' + (c.wizards !== false ? ' checked' : '') + '> Quest Wizards: students who finished a quest can sign up to help classmates who are stuck on it</label>' +
        '<label class="switch"><input type="checkbox" name="sounds"' + (c.sounds !== false ? ' checked' : '') + '> Sound effects for students (they can still mute themselves)</label>' +
        '<label class="switch"><input type="checkbox" name="shop"' + (c.shop !== false ? ' checked' : '') + '> Coin shop in the Character Studio</label>' +
        '<label class="switch"><input type="checkbox" name="showLeaderboard"' + (c.showLeaderboard ? ' checked' : '') + '> Show an XP leaderboard to students (off = alphabetical hall)</label>' +
        '<label>Class XP goal (shared team goal; 0 = hide) <input type="number" name="classGoal" min="0" step="500" value="' + c.classGoal + '"></label>' +
        '<fieldset class="pace-set"><legend>Pacing and nudges</legend>' +
        '<label>Shortest time on a step before “I did it!” works <select name="stepSec">' + [0, 10, 20, 30, 45, 60, 90].map(function (n) { return '<option value="' + n + '"' + (n === c.stepSec ? ' selected' : '') + '>' + (n ? n + ' seconds' : 'Off') + '</option>'; }).join('') + '</select></label>' +
        '<label class="switch"><input type="checkbox" name="stepCheck"' + (c.stepCheck ? ' checked' : '') + '> Students must tick “I did this step in Scratch, and it works” before “I did it!” works</label>' +
        '<label>Wait after a wrong quick-check answer <select name="quizWait">' + [0, 5, 8, 15, 30].map(function (n) { return '<option value="' + n + '"' + (n === c.quizWait ? ' selected' : '') + '>' + (n ? n + ' seconds' : 'Off') + '</option>'; }).join('') + '</select></label>' +
        '<label class="switch"><input type="checkbox" name="inOrder"' + (c.inOrder !== false ? ' checked' : '') + '> Cards must be done in order (students can’t jump ahead to cards they haven’t reached)</label>' +
        '<label>Nudge a student who hasn’t clicked or typed for <select name="nudgeSec">' + [0, 30, 45, 60, 90, 120].map(function (n) { return '<option value="' + n + '"' + (n === c.nudgeSec ? ' selected' : '') + '>' + (n ? n + ' seconds' : 'Off') + '</option>'; }).join('') + '</select></label>' +
        '<p class="muted small">A nudge makes the next button pulse, with a short tip. On a build step it waits 4 times longer (at least 2 minutes), because students are working in Scratch; after twice that it points to the hint and “I’m stuck”.</p></fieldset>' +
        '<label class="switch"><input type="checkbox" name="archived"' + (c.archived ? ' checked' : '') + '> Archived (hidden, code stops working)</label>' +
        '<button class="btn primary">Save changes</button></form>' +
        '<details class="p-more danger-zone"><summary><svg class="i"><use href="#i-trash"/></svg> Delete this class and all its student data</summary><form data-form="delete-class" data-id="' + c.id + '" class="row"><p class="small">Use this at the end of the year. It removes the class and every student record in it from your Sheet. It cannot be undone. Type the class code <b>' + esc(c.code) + '</b> to confirm.</p><input name="confirm" placeholder="Class code" maxlength="8" class="tiny-input"><button class="btn danger small">Delete forever</button></form></details></div>';
    return h;
  }
  function tStudent(email) {
    var s = S.teacher.students.filter(function (x) { return x.email === email; })[0];
    if (!s) return '<div class="card">Student not found. <a href="#/t/dash">Back</a></div>';
    var p = s.profile, c = tc() || { openThrough: R.MAX_TIER };
    var h = '<a class="back" href="#/t/dash"><svg class="i"><use href="#i-arrow-left"/></svg> Dashboard</a><div class="card stu-head">' + A.svg(s.state.avatar, 110) + '<div class="grow"><h1>' + esc(s.name) + '</h1><p class="muted">' + esc(s.email) + '</p>' +
      '<p><b>Level ' + p.level + '</b> ' + esc(p.rank) + ' · ' + fmtN(p.xp) + ' XP · ' + p.doneCount + ' quests · ' + p.challenges + ' challenges · ' + p.badges.length + ' badges</p>' +
      '<div class="chips">' + p.badges.map(function (b) { return '<span class="chip" title="' + esc(R.BADGE[b].desc) + '">' + R.BADGE[b].icon + ' ' + esc(R.BADGE[b].name) + '</span>'; }).join('') + '</div></div></div>';
    h += '<div class="two-col"><div class="card"><h2><svg class="i"><use href="#i-award"/></svg> Give a badge (+' + R.XP.award + ' XP)</h2><form data-form="award" data-email="' + esc(email) + '"><div class="award-pick">' +
      R.TEACHER_BADGES.map(function (b, i) { var has = p.badges.indexOf(b.id) >= 0; return '<label class="award' + (has ? ' has' : '') + '"><input type="radio" name="badge" value="' + b.id + '"' + (has ? ' disabled' : (i === 0 ? '' : '')) + '><span>' + b.icon + '</span><b>' + esc(b.name) + '</b><small>' + (has ? 'Already earned' : esc(b.desc)) + '</small></label>'; }).join('') +
      '</div><input name="note" placeholder="Why? (the student sees this)" maxlength="200"><button class="btn primary">Give badge</button></form></div>';
    var szw = s.state.wizard || {};
    h += '<div class="card"><h2>🧙 Quest Wizard</h2><p class="small">' + (szw.on ? 'A Quest Wizard. ' : 'Not a Wizard. ') + (szw.helped ? szw.helped + ' help' + (szw.helped > 1 ? 's' : '') + ' awarded.' : '') + '</p><div class="row">' +
      '<button class="btn small' + (szw.on ? '' : ' primary') + '" data-act="wiz-set" data-email="' + esc(email) + '" data-on="' + (szw.on ? 0 : 1) + '">' + (szw.on ? 'Remove Wizard' : 'Make Quest Wizard') + '</button>' +
      '<button class="btn small" data-act="wiz-credit" data-email="' + esc(email) + '" data-award="1">Award a help (+' + R.XP.wizard + ' XP)</button></div></div>';
    h += '<div class="card"><h2><svg class="i"><use href="#i-star"/></svg> Bonus XP</h2><form data-form="bonus" data-email="' + esc(email) + '" class="stack"><input type="number" name="amount" placeholder="e.g. 25" min="-1000" max="1000" required><input name="note" placeholder="Reason" maxlength="200"><button class="btn">Add XP</button></form>' +
      ((s.state.bonus || []).length ? '<ul class="small">' + s.state.bonus.map(function (b) { return '<li>' + (b.amount > 0 ? '+' : '') + b.amount + ' XP — ' + esc(b.note || '') + '</li>'; }).join('') + '</ul>' : '') +
      '<h2><svg class="i"><use href="#i-pencil"/></svg> Student</h2><form data-form="stu-edit" data-email="' + esc(email) + '" class="stack"><input name="name" value="' + esc(s.name) + '" maxlength="24"><select name="classId">' +
      S.teacher.classes.map(function (k) { return '<option value="' + k.id + '"' + (k.id === s.classId ? ' selected' : '') + '>' + esc(k.name) + '</option>'; }).join('') + '</select><button class="btn">Save</button></form>' +
      '<h2><svg class="i"><use href="#i-blocks"/></svg> Accommodations</h2><form data-form="accom" data-email="' + esc(email) + '" class="stack accom-form">' +
      '<label class="switch"><input type="checkbox" name="simple"' + ((s.state.accom || {}).simple ? ' checked' : '') + '> <span><b>Simple mode</b> (ultra-simple version): core steps only with the whole script always shown, no quick checks, puzzles, challenge or timers, a ' + SIMPLE_MAX + '-line checklist, bigger text, and only Quest Map, My Avatar and Badges in the menu. Same points. Classmates cannot see it.</span></label>' +
      '<label class="switch"><input type="checkbox" name="coreOnly"' + ((s.state.accom || {}).coreOnly ? ' checked' : '') + '> Core steps only (hide stretch steps and the expert challenge)</label>' +
      '<label class="switch"><input type="checkbox" name="autoRead"' + ((s.state.accom || {}).autoRead ? ' checked' : '') + '> Read each card aloud automatically</label>' +
      '<input name="note" maxlength="300" placeholder="Private note (e.g. IEP: extended time, chunked tasks)" value="' + esc(s.accomNote || '') + '">' +
      '<button class="btn">Save accommodations</button></form>' +
      '<h2><svg class="i"><use href="#i-eye"/></svg> Display</h2><form data-form="stu-display" data-email="' + esc(email) + '" class="stack accom-form">' + displayFields(s.state.display) + '<button class="btn">Save display settings</button></form>' +
      '<button class="btn danger small" data-act="remove-stu" data-email="' + esc(email) + '">Remove student</button></div></div>';
    h += '<div class="card"><h2><svg class="i"><use href="#i-map"/></svg> Quests</h2><table class="qtable"><thead><tr><th>Quest</th><th>Status</th><th>Steps</th><th>Quick check</th><th><svg class="i"><use href="#i-zap"/></svg></th><th>Project / reflection</th><th></th></tr></thead><tbody>';
    R.NODES.forEach(function (n) {
      var ns = s.state.nodes[n.id], st = R.nodeStatus(s.state, n.id, c), Ls = L[n.id];
      if (!ns && (st === 'locked' || st === 'gated')) return;
      ns = ns || { steps: [], quiz: {} };
      var sd = Ls.steps.filter(function (_, i) { return ns.steps[i]; }).length;
      var qd = Object.keys(ns.quiz).filter(function (k) { return ns.quiz[k].correct; }).length;
      h += '<tr><td>' + SQ_ICONS.branch(n.branch) + ' ' + esc(Ls.title) + '</td><td><span class="cell s-' + st + '"></span> ' + statusWord(st) + '</td><td>' + sd + '/' + Ls.steps.length + '</td><td>' + qd + '/' + Ls.quiz.length + '</td><td>' + (ns.challenge ? '<svg class="i"><use href="#i-zap"/></svg>' : '') + '</td>' +
        '<td class="small">' + (ns.link ? '<a href="' + esc(ns.link) + '" target="_blank" rel="noopener">project <svg class="i"><use href="#i-external"/></svg></a> ' : '') + esc(ns.reflection || '') + (ns.feedback ? '<div class="muted">Feedback: ' + esc(ns.feedback) + '</div>' : '') + '</td>' +
        '<td>' + (ns.status === 'done' || ns.status === 'submitted' || ns.status === 'returned' ? '<button class="btn tiny ghost" data-act="reopen" data-email="' + esc(email) + '" data-node="' + n.id + '" title="Let the student edit and turn in again">Reopen</button>' : '') +
        (ns.status === 'submitted' ? ' <a class="btn tiny" href="#/t/review">Review</a>' : '') + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  }

  // ------------------------------------------------------------ events
  document.addEventListener('click', function (e) {
    var lk = e.target.closest('[aria-disabled="true"]');
    if (lk) { e.preventDefault(); e.stopPropagation(); lockedClick(lk); return; }
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'close-modal') { closeModal(); return; }
    if (act === 'locked') { e.preventDefault(); toast('<svg class="i"><use href="#i-lock"/></svg> ' + esc(lockedReason(t.getAttribute('data-node')))); return; }
    if (act === 'demo-role') { API.setRole(t.getAttribute('data-role')); S = { boot: null, avatarTab: 'hair' }; location.hash = ''; boot(); return; }
    if (act === 'demo-reset') { ask('Reset the demo? All demo progress in this browser will be erased.', 'Reset demo', true).then(function (ok) { if (ok) { API.reset(); S = { boot: null, avatarTab: 'hair' }; location.hash = ''; boot(); } }); return; }
    if (act === 'quiz') {
      var node = t.getAttribute('data-node'), q = +t.getAttribute('data-q'), c = +t.getAttribute('data-c');
      call('answerQuiz', { node: node, q: q, choice: c }).then(function (res) {
        if (res.correct) { SQ_SOUND.play('correct'); SQ_FX.burst(t, { colors: ['#22c55e', '#facc15', '#fff'], n: 16, spread: 90 }); updateMe(res, t); S.keepScroll = true; render(); }
        else {
          SQ_SOUND.play('wrong'); t.classList.add('wrong'); t.disabled = true;
          var box = t.closest('.quiz').querySelector('.explain');
          box.hidden = false; box.innerHTML = '<svg class="i"><use href="#i-x"/></svg> Not quite. Reread the steps above and try again!'; box.classList.add('nope');
          var qw = paced() ? (S.cls.quizWait || 0) : 0, qz = t.closest('.quiz');
          if (qw) {
            var until = Date.now() + qw * 1000, cool = document.createElement('span'); cool.className = 'cool'; box.appendChild(cool);
            qz.classList.add('cooling');
            var iv = setInterval(function () {
              var left = Math.ceil((until - Date.now()) / 1000);
              if (!qz.isConnected || left <= 0) { clearInterval(iv); qz.classList.remove('cooling'); cool.textContent = ''; return; }
              cool.textContent = ' You can answer again in ' + left + 's.';
            }, 250);
          }
          S.me = res.student;
        }
      }).catch(function () { });
      return;
    }
    if (act === 'card') { S.card = S.card || {}; S.card[t.getAttribute('data-node')] = +t.getAttribute('data-to'); render(); return; }
    if (act === 'speak') { speakCard(t); return; }
    if (act === 'opt') { S.opt = S.opt || {}; S.opt[t.getAttribute('data-key')] = +t.getAttribute('data-j'); S.optLabel = S.optLabel || {}; S.optLabel[t.getAttribute('data-lesson')] = t.getAttribute('data-label'); S.keepScroll = true; var yy = window.scrollY; render(); window.scrollTo(0, yy); return; }
    if (act === 'copy-frame') {
      var ft = t.closest('.frame').querySelector('.frame-text').textContent;
      var done2 = function () { toast('<svg class="i"><use href="#i-clipboard"/></svg> Copied! Paste it into your notes or Scratch.'); };
      try { navigator.clipboard.writeText(ft).then(done2, function () { selectText(t.closest('.frame').querySelector('.frame-text')); }); } catch (e) { selectText(t.closest('.frame').querySelector('.frame-text')); }
      return;
    }
    if (act === 'zoom-shot') { var k2 = t.getAttribute('data-shot'); modal('<figure class="shot-big"><img src="' + SQ_SHOTS[k2] + '" alt="' + esc(SQ_SHOT_INFO[k2] || '') + '"><figcaption>' + esc(SQ_SHOT_INFO[k2] || '') + '</figcaption></figure>', 'wide'); return; }
    if (act === 'video-default') { bgSave(call('setVideo', { node: t.getAttribute('data-node'), useDefault: true }).then(function (res) { S.boot.settings = res.settings; render(); }), 'Suggested video is back.'); return; }
    if (act === 'words') { wordsModal(t.getAttribute('data-node')); return; }
    if (act === 'share-video') { modal('<h2>How to share and turn in</h2>' + videoEmbed(SHARE_VIDEO) + '<p class="small muted">Video not playing? <a href="' + SHARE_VIDEO + '" target="_blank" rel="noopener">Open it in a new tab</a>.</p>' + '<div class="row"><button class="btn primary" data-act="close-modal">Close</button></div>', 'wide'); return; }
    if (act === 'quest-video') { modal('<h2>' + esc(title(t.getAttribute('data-node'))) + '</h2>' + videoEmbed((S.boot.settings.videos || {})[t.getAttribute('data-node')]) + '<div class="row"><button class="btn primary" data-act="close-modal">Close</button></div>', 'wide'); return; }
    if (act === 'split-help') { splitHelp(); return; }
    if (act === 'did-step' || act === 'undo-step' || act === 'did-chal' || act === 'undo-chal') {
      var nd = t.getAttribute('data-node'), isStep = act.indexOf('step') > 0, did = act.indexOf('did') === 0;
      var a2 = { node: nd, value: did };
      if (isStep) { a2.idx = +t.getAttribute('data-idx'); var cz = t.closest('.lockzone'), cb = cz && cz.querySelector('input[type=checkbox]'); a2.confirmed = !!(cb && cb.checked); }
      if (did) { SQ_SOUND.play(isStep ? 'step' : 'badge'); SQ_FX.burst(t, isStep ? { colors: ['#22c55e', '#86efac', '#facc15'], n: 12, spread: 60 } : { colors: ['#facc15', '#f97316', '#a855f7', '#fff'], n: 22, spread: 110 }); }
      // show it straight away (the page knows the rules), then save; if the save fails, put it back
      var keep = JSON.stringify(S.me.state), before = prof(), nsx = R.nodeState(S.me.state, nd), cardWas = (S.card || {})[nd];
      if (isStep) nsx.steps[a2.idx] = did; else nsx.challenge = did;
      nsx.touched = Date.now();
      S.me.profile = R.profile(S.me.state);
      if (did && isStep) S.lastStepAt = Date.now();
      if (did) { S.card = S.card || {}; S.card[nd] = (S.card[nd] || 0) + 1; }
      celebrate(before, S.me.profile, t);
      render();
      // Save it. A "slow down" or "busy" answer is tried again by itself (the tick stays on screen); only a
      // real refusal puts the step back. While another tick is still saving, the answer is not copied over
      // the page's copy, so a slow save can never un-tick a newer step.
      S.saving = (S.saving || 0) + 1;
      var saveTick = function (tries) {
        API.call(isStep ? 'toggleStep' : 'setChallenge', a2).then(function (res) {
          if (--S.saving <= 0) { S.saving = 0; S.me = res.student; } // already celebrated; no second redraw needed
        }).catch(function (e) {
          var m = String(e && e.message || e), sec = /in (\d+) seconds/.exec(m);
          if (tries < 4 && /Slow down|busy|BUSY|try again|timed? ?out/i.test(m)) { setTimeout(function () { saveTick(tries + 1); }, ((sec ? +sec[1] : 2) + 1) * 1000); return; }
          S.saving = Math.max(0, S.saving - 1);
          toast('<svg class="i"><use href="#i-alert"/></svg> ' + esc(m), 'warn');
          S.me.state = JSON.parse(keep); S.me.profile = R.profile(S.me.state); S.card[nd] = cardWas; S.lastStepAt = 0;
          if (route()[0] === 'quest') render();
        });
      };
      saveTick(0);
      return;
    }
    if (act.indexOf('av-') === 0 && !S.avatarDraft && S.me) S.avatarDraft = JSON.parse(JSON.stringify(Object.assign({}, A.DEFAULT, S.me.state.avatar || {})));
    if (act === 'av-tab') { S.avatarTab = t.getAttribute('data-tab'); S.keepScroll = true; render(); return; }
    if (act === 'av-pick' || act === 'av-color') {
      if (t.classList.contains('locked')) { SQ_SOUND.play('locked'); toast('<svg class="i"><use href="#i-lock"/></svg> ' + esc(t.getAttribute('title'))); return; }
      SQ_SOUND.play(t.classList.contains('sale') ? 'tap' : 'pop');
      if (act === 'av-pick') S.avatarDraft[t.getAttribute('data-cat')] = t.getAttribute('data-id');
      else S.avatarDraft[t.getAttribute('data-key')] = t.getAttribute('data-c');
      var y = window.scrollY; render(); window.scrollTo(0, y); return;
    }
    if (act === 'av-buy') {
      var bc = t.getAttribute('data-cat'), bid = t.getAttribute('data-id');
      t.disabled = true;
      call('buyItem', { cat: bc, id: bid }).then(function (res) {
        var pill = document.querySelector('.coin-pill') || document.querySelector('.me-card');
        if (pill) SQ_FX.coinFly(pill, t, 6);
        S.me = res.student; saveSeen(prof());
        // the student may have left the studio while the purchase was being saved
        if (!S.avatarDraft) S.avatarDraft = JSON.parse(JSON.stringify(Object.assign({}, A.DEFAULT, S.me.state.avatar || {})));
        S.avatarDraft[bc] = bid; S.studioBurst = true;
        var it = A.itemOf(bc, bid), prevAv = Object.assign({}, S.avatarDraft);
        setTimeout(function () {
          SQ_FX.item({ name: it.name, rarity: it.rarity, rarityName: A.RARITY[it.rarity].name, color: A.RARITY[it.rarity].color,
            art: bc === 'title' ? '<span class="title-prev">' + esc(it.name) + '</span>' : A.svg(prevAv, 180),
            sub: 'It is yours to keep. Wear it now, or save it for later.', ok: 'Later', okClass: 'ghost',
            extra: '<button class="btn primary big" data-fx-close data-act="av-save">Wear it now</button>' });
          if (it.rarity === 'legendary') setTimeout(confetti, 500);
        }, SQ_FX.reduced() ? 0 : 650);
        var y3 = window.scrollY; render(); window.scrollTo(0, y3);
        setTimeout(function () { S.studioBurst = false; var pd = document.querySelector('.pedestal'); if (pd) pd.classList.remove('burst'); }, 1200);
      }).catch(function () { t.disabled = false; });
      return;
    }
    if (act === 'av-goal') {
      call('setGoal', { key: t.getAttribute('data-key') }).then(function (res) { S.me = res.student; SQ_SOUND.play('equip'); toast('<svg class="i"><use href="#i-target"/></svg> Saving up! Your goal shows on the map.'); var y4 = window.scrollY; render(); window.scrollTo(0, y4); }).catch(function () { });
      return;
    }
    if (act === 'av-undo-try') {
      var pp = prof();
      unpaid(S.avatarDraft, pp).forEach(function (x) { S.avatarDraft[x.cat] = (S.me.state.avatar || A.DEFAULT)[x.cat] || A.DEFAULT[x.cat]; });
      var y5 = window.scrollY; render(); window.scrollTo(0, y5); return;
    }
    if (act === 'sound-toggle') { var on = SQ_SOUND.toggle(); if (on) SQ_SOUND.play('pop'); toast(on ? 'Sound on' : 'Sound off'); var y6 = window.scrollY; render(); window.scrollTo(0, y6); return; }
    if (act === 'av-random') {
      var p = prof(), rnd = A.randomAvatar();
      // random from unlocked items only
      Object.keys(A.CATALOG).forEach(function (cat) {
        var ok = A.CATALOG[cat].filter(function (i) { return A.isUnlocked(i.unlock, p); });
        if (!ok.length) return;
        rnd[cat] = ok[Math.floor(Math.random() * ok.length)].id;
      });
      rnd.skin = A.COLORS.skin[Math.floor(Math.random() * A.COLORS.skin.length)];
      S.avatarDraft = rnd; var y2 = window.scrollY; render(); window.scrollTo(0, y2); return;
    }
    if (act === 'av-save') {
      var owe2 = unpaid(S.avatarDraft, prof());
      if (owe2.length) { SQ_SOUND.play('locked'); toast('You are trying on ' + owe2.map(function (x) { return esc(x.item.name); }).join(', ') + '. Buy ' + (owe2.length > 1 ? 'them' : 'it') + ' first, or take ' + (owe2.length > 1 ? 'them' : 'it') + ' off.'); return; }
      var first = !S.me.state.avatarSet;
      call('saveAvatar', { avatar: S.avatarDraft }).then(function (res) {
        updateMe(res, t); S.avatarDraft = null; SQ_SOUND.play('equip');
        toast('<svg class="i"><use href="#i-save"/></svg> Avatar saved!');
        if (first) { var pq = S.pendingQuest; S.pendingQuest = null; go(pq && L[pq] ? '#/quest/' + pq : '#/map'); } else render();
      }).catch(function () { });
      return;
    }
    if (act === 'cs-setup') { if (S.cs) csSetup(); return; }
    if (act === 'cs-review') { csReviewPanel(); csPendingLoad(); return; } // open at once, then freshen in the background
    if (act === 'cs-approve') {
      var rli = t.closest('li'); SQ_SOUND.play('correct');
      reviewNow(rli.getAttribute('data-email'), rli.getAttribute('data-node'), true, '');
      csReviewRowDone(rli);
      return;
    }
    if (act === 'cs-back') { var bl = t.closest('li'); bl.querySelector('.rev-back').hidden = false; bl.querySelector('.rev-acts').hidden = true; return; }
    if (act === 'cs-back-cancel') { var cl = t.closest('li'); cl.querySelector('.rev-back').hidden = true; cl.querySelector('.rev-acts').hidden = false; return; }
    if (act === 'cs-approve-all') {
      var list = csPendingList().map(function (x) { return { s: { email: x.email }, id: x.id }; });
      ask('Approve all ' + list.length + ' turned-in quests? Each student gets their XP and can see their celebration.', 'Approve all').then(function (ok) {
        if (!ok) return;
        list.forEach(function (x) { reviewNow(x.s.email, x.id, true, ''); });
        SQ_SOUND.play('correct'); closeModal(); csPaint(false); toast('Approved ' + list.length + '.');
      });
      return;
    }
    if (act === 'rv-fresh') { render(); return; }
    if (act === 'crew-new') {
      var ck = S.crew || {};
      modal('<h2>Make a team</h2><p class="muted">Pick a name and a banner. Then invite one or two classmates who are on this quest.</p><form data-form="crew-new" class="stack"><label>Team name<input name="name" maxlength="22" required placeholder="The Code Cats"></label>' +
        '<div class="crew-opts">' + (ck.colors || []).map(function (c, i) { return '<label><input type="radio" name="color" value="' + c + '"' + (i ? '' : ' checked') + '><span class="crew-sw" style="background:' + c + '"></span></label>'; }).join('') + '</div>' +
        '<div class="crew-opts">' + (ck.icons || []).map(function (c, i) { return '<label><input type="radio" name="icon" value="' + c + '"' + (i ? '' : ' checked') + '><span class="crew-sw">' + c + '</span></label>'; }).join('') + '</div>' +
        '<div class="row"><button class="btn primary">Make my team</button><button type="button" class="btn" data-act="close-modal">Cancel</button></div></form>');
      return;
    }
    if (act === 'crew-invite') { call('crewInfo').then(function (d) { crewSet(d); crewInviteModal(); }); return; }
    if (act === 'crew-ask') { t.disabled = true; crewDo('crewInvite', { who: t.getAttribute('data-who') }).then(function () { t.textContent = 'Invited ✓'; }, function () { t.disabled = false; }); return; }
    if (act === 'crew-yes' || act === 'crew-no') { closeModal(); crewDo('crewAnswer', { id: t.getAttribute('data-id'), yes: act === 'crew-yes' }).then(function () { if (act === 'crew-yes') toast('🎉 You joined the team!'); }); return; }
    if (act === 'crew-leave') { if (confirm('Leave your team?')) crewDo('crewLeave'); return; }
    if (act === 'cs-crew-x') { if (confirm('Remove this team? The students keep all their work.')) call('crewRemove', { classId: S.cs.data.cls.id, id: t.getAttribute('data-id') }).then(function () { csLoad(); }); return; }
    if (act === 'cs-bell') { SQ_SOUND.play('doorbell'); toast('🔔 That is the sound when a student asks for help.'); return; }
    if (act === 'cs-help-jump') { var nb = document.getElementById('cs-needhelp'); if (nb) { nb.classList.remove('flash-red'); void nb.offsetWidth; nb.classList.add('flash-red'); } return; }
    if (act === 'cs-arcade') {
      var cc = tc(), on = cc.arcade && cc.arcade.mode !== 'off';
      toast(on ? 'Arcade locked' : 'Arcade open for ' + (S.arcMin || 45) + ' minutes (students use tickets)');
      call('setArcade', { classId: cc.id, mode: on ? 'off' : 'earned', minutes: S.arcMin || 45 }).then(function () { return loadTeacher(); }).then(function () { csPaint(false); }).catch(function () { });
      return;
    }
    if (act === 'cs-view') {
      var vv = t.getAttribute('data-v');
      S.cs.data.cls.screen = Object.assign({}, S.cs.data.cls.screen || {}, { view: vv });
      var rc = document.getElementById('cs-race'); if (rc) rc.__src = null;
      csPaint(false); csSave({ view: vv }).catch(function () { });
      return;
    }
    if (act === 'cs-full') {
      var el = document.documentElement;
      try { (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen()).catch(function () { toast('Press F11 (or the full-screen key on a Chromebook) to fill the screen.'); }); }
      catch (e) { toast('Press F11 (or the full-screen key on a Chromebook) to fill the screen.'); }
      return;
    }
    if (act === 'cs-timer') {
      var mv = t.getAttribute('data-min'), sc0 = (S.cs.data.cls.screen || {}), nowT = csNow();
      var upd = mv === '0' ? { endAt: null, startAt: null }
        : mv === '+5' ? { endAt: Math.max(sc0.endAt || nowT, nowT) + 300000, startAt: sc0.startAt || nowT }
        : (sc0.endAt && sc0.endAt <= nowT && mv === '5') ? { endAt: nowT + 300000, startAt: nowT }
        : { endAt: nowT + (+mv) * 60000, startAt: nowT };
      S.cs.data.cls.screen = Object.assign({}, sc0, upd); csTick();
      csSave(upd).catch(function () { });
      return;
    }
    if (act === 'cs-q-random') { var qb = document.getElementById('cs-qbox'); qb.value = CS_QUESTIONS[Math.floor(Math.random() * CS_QUESTIONS.length)]; return; }
    if (act === 'cs-q-clear') { document.getElementById('cs-qbox').value = ''; return; }
    if (act === 'cs-shuffle') {
      var T = S.csDraft.teams; if (!T.length) { toast('Pick how many teams first.'); return; }
      var studs2 = S.teacher.students.filter(function (x) { return x.classId === S.cs.data.cls.id && !x.isTeacher; });
      studs2 = studs2.map(function (x) { return [Math.random(), x]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
      studs2.forEach(function (x, i) { S.csDraft.teamOf[x.email] = i % T.length; });
      csTeamEditor(S.teacher.students.filter(function (x) { return x.classId === S.cs.data.cls.id && !x.isTeacher; }).sort(function (a, b) { return a.name.localeCompare(b.name); }));
      return;
    }
    if (act === 'gc-load') {
      t.disabled = true; t.textContent = 'Loading…';
      call('classroomCourses').then(function (r) { S.gc = { courses: r.courses }; render(); }).catch(function () { t.disabled = false; t.textContent = 'Try again'; });
      return;
    }
    if (act === 'rev-fix') {
      // the feedback has been seen: open the project to fix (if there is a link) and go to the quest's turn-in card
      var fid = t.getAttribute('data-node'), fns = S.me.state.nodes[fid] || {};
      fns.ackAt = Date.now();
      API.call('ackReview', { node: fid }).catch(function () { });
      if (fns.link) { try { window.open(fns.link, 'scratchwin'); } catch (x) { } }
      S.card = S.card || {}; delete S.card[fid];
      closeModal();
      if (location.hash === '#/quest/' + fid) render(); else go('#/quest/' + fid);
      setTimeout(revNoticeCheck, 600);
      return;
    }
    if (act === 'card-open') { cardModal(t.getAttribute('data-id')); return; }
    if (act === 'kit-pick') { var kk = t.getAttribute('data-kind'); SQ_SOUND.play('sparkle'); buildSave(function (b) { b.kind = kk; b.must = []; }); return; }
    if (act === 'kit-change') { ask('Pick a different kind of project? Your must-have ticks for this one are cleared. Your feature cards stay.', 'Change it').then(function (ok) { if (ok) buildSave(function (b) { b.kind = ''; b.must = []; }); }); return; }
    if (act === 'kit-must') { var mi = +t.getAttribute('data-i'), mv = t.checked; if (mv) SQ_SOUND.play('step'); buildSave(function (b) { b.must[mi] = mv; }); return; }
    if (act === 'card-add') { var ca = t.getAttribute('data-id'); closeModal(); SQ_SOUND.play('pop'); toast('🃏 <div>Added <b>' + esc(K.CARD[ca].title) + '</b> to your build</div>'); buildSave(function (b) { b.cards[ca] = 0; }); return; }
    if (act === 'card-done') { var cd = t.getAttribute('data-id'); closeModal(); buildSave(function (b) { b.cards[cd] = b.cards[cd] ? 0 : 1; if (b.cards[cd]) { SQ_SOUND.play('correct'); toast('✓ <div>Nice! <b>' + esc(K.CARD[cd].title) + '</b> is built.</div>'); } }); return; }
    if (act === 'card-remove') { var cr = t.getAttribute('data-id'); buildSave(function (b) { delete b.cards[cr]; }); return; }
    if (act === 'gr-scope') { S.grAll = t.getAttribute('data-all') === '1'; render(); return; }
    if (act === 'gr-open') {
      var gw = t.getAttribute('data-w'), gc2 = tc();
      if (gc2) gc2.assess = gw;
      render();
      bgSave(call('updateClass', { id: t.getAttribute('data-class'), patch: { assess: gw } }), gw === 'off' ? 'Check-in closed.' : (gw === 'pre' ? 'Pre-check' : 'Post-check') + ' is open. Students see a Start bar on every page.');
      return;
    }
    if (act === 'gr-copy') { if (t.getAttribute('data-what') === 'csv') copyText(growthCSV(), 'Copied. Paste it into a spreadsheet.'); else copyText(growthMarkdown(), 'Copied the SLG summary (no student names).'); return; }
    if (act === 'gr-reset') {
      var ge = t.getAttribute('data-email'), gwh = t.getAttribute('data-w');
      ask('Let this student take the ' + gwh + '-check again? Their answers for it are erased.', 'Yes, erase it', true).then(function (ok) {
        if (!ok) return;
        var gs = S.teacher.students.filter(function (x) { return x.email === ge; })[0];
        if (gs && gs.state.assess) delete gs.state.assess[gwh];
        render(); bgSave(call('assessReset', { email: ge, which: gwh }), 'They can take it again.');
      });
      return;
    }
    if (act === 'rv-scope') { S.revAllOn = t.getAttribute('data-all') === '1'; try { localStorage.setItem('sq-rev-all', S.revAllOn ? '1' : '0'); } catch (x) { } S.revSkip = []; render(); return; }
    if (act === 'gc-grades-all') {
      var ra2 = document.getElementById('gc-return'); if (ra2) S.gcReturn = ra2.checked;
      var rl2 = document.getElementById('gc-late'); if (rl2) S.gcLate = rl2.checked;
      var nl = gcLinked().length;
      ask('Send approved grades to Classroom for ' + nl + ' class' + (nl === 1 ? '' : 'es') + '? Only approved work is sent, to the assignments Scratch Quest posted. ' + (S.gcReturn ? 'Grades will be returned, so students see them.' : 'Students won’t see them until the work is returned.'), 'Send them').then(function (ok) { if (ok) gcSendAll(); });
      return;
    }
    if (act === 'rv-skip') { revSkipNow(t.closest('form')); return; }
    if (act === 'rv-undo') { t.closest('.toast') && t.closest('.toast').remove(); revUndo(t.getAttribute('data-key')); return; }
    if (act === 'rv-retry') { S.revFails = 0; revFlush(); return; }
    if (act === 'fb-quick') {
      // add the comment to the feedback box (tap again to take it out)
      var qf = t.closest('form').elements.feedback, qt = QUICK_FB[+t.getAttribute('data-i')][2];
      if (qf.value.indexOf(qt) >= 0) { qf.value = qf.value.replace(qt, '').replace(/\s{2,}/g, ' ').trim(); t.classList.remove('on'); }
      else { qf.value = (qf.value.trim() ? qf.value.trim() + ' ' : '') + qt; t.classList.add('on'); }
      qf.removeAttribute('data-auto'); SQ_SOUND.play('tap');
      return;
    }
    if (act === 'cal-chip') { var cc = S.gcCal = S.gcCal || {}, ct = +t.getAttribute('data-tier'); cc.moving = cc.moving === ct ? null : ct; gcCalDraw(); return; }
    if (act === 'cal-day') { gcCalPlace(t.getAttribute('data-date')); return; }
    if (act === 'cal-month') { var cm = S.gcCal = S.gcCal || {}, pm = cm.month.split('-').map(Number), nd = new Date(pm[0], pm[1] - 1 + (+t.getAttribute('data-d')), 1); cm.month = isoDay(nd).slice(0, 7); gcCalDraw(); return; }
    if (act === 'cal-spread') { gcCalSpread(); return; }
    if (act === 'gc-retry' && S.gcRetry) {
      var gr = S.gcRetry, ga = Object.assign({ classId: gr.classId, tiers: gr.tiers }, gr.args);
      t.disabled = true; t.innerHTML = '<span class="spinner sm"></span> Trying again…';
      call('classroomPost', ga).then(function (r) {
        var bad2 = r.results.filter(function (x) { return x.failed; }), ok2 = r.results.filter(function (x) { return x.posted; }).length;
        closeModal();
        if (bad2.length) { S.gcRetry.tiers = bad2.map(function (x) { return x.tier; }); modal('<h2><svg class="i"><use href="#i-alert"/></svg> Still not posted</h2><ul class="gc-fails">' + bad2.map(function (x) { return '<li>' + esc(x.error) + '</li>'; }).join('') + '</ul>' + (ok2 ? '<p class="small muted">' + ok2 + ' posted this time.</p>' : '') + '<div class="row"><button class="btn primary" data-act="gc-retry">Try again</button><button class="btn" data-act="close-modal">Close</button></div>'); }
        else toast('<svg class="i"><use href="#i-upload"/></svg> Posted ' + ok2 + ' quest' + (ok2 === 1 ? '' : 's') + ' to Classroom.');
        return loadTeacher();
      }).then(function () { if (!document.querySelector('.modal-wrap')) { var y = window.scrollY; render(); window.scrollTo(0, y); } }).catch(function () { t.disabled = false; t.textContent = 'Try again'; });
      return;
    }
    if (act === 'gc-update') { gcUpdateModal(t.getAttribute('data-class')); return; }
    if (act === 'gc-replace') {
      var rf = document.querySelector('form[data-form="gc-post"]'), rcid = t.getAttribute('data-class'), rt2 = +t.getAttribute('data-tier');
      var rmg = t.getAttribute('data-merge'), rcl = (S.teacher.classes || []).filter(function (k) { return k.id === rcid; })[0], rpf = rcl && rcl.posted && rcl.posted[rt2] && rcl.posted[rt2].fork;
      var rQ = rmg ? 'Quests ' + gcSpan(gcFork(rt2)) : rpf ? 'Quests ' + gcSpan(rpf) : 'Quest ' + rt2;
      ask((rmg ? 'Make ' + rQ + ' one assignment in Classroom? The assignments posted for each quest are deleted' : 'Replace ' + rQ + ' in Classroom? The old assignment is deleted') + ' (with anything students turned in on it in Classroom, and grades sent to it) and a fresh one is posted with the name, unit, points and due date set above.' + (rmg ? ' Send grades again afterwards.' : ' Use this when Google won’t let you change the old one.'), rmg ? 'Make one assignment' : 'Replace it', true).then(function (ok) {
        if (!ok) return;
        var ev = rf ? rf.elements : {}, rowDue = document.querySelector('[data-act="gc-due-set"][data-tier="' + rt2 + '"]'), dd = {};
        if (rowDue && rowDue.value) dd[rt2] = rowDue.value;
        call('classroomReplace', { classId: rcid, tier: rt2, cat: catWant(), merge: !!rmg, forks: ev.forks ? ev.forks.checked : undefined, publish: ev.publish && ev.publish.checked, topic: ev.topic && ev.topic.value, unit: ev.unit && ev.unit.value, word: ev.word && ev.word.value, lessonPoints: ev.lessonPoints && ev.lessonPoints.value, projectPoints: ev.projectPoints && ev.projectPoints.value, dues: dd }).then(function (r) {
          catNote(r);
          var f = r.results.filter(function (x) { return x.failed; })[0];
          toast(f ? '<svg class="i"><use href="#i-alert"/></svg> ' + esc(f.error) : '<svg class="i"><use href="#i-refresh"/></svg> ' + rQ + (rmg ? ' are now one assignment in Classroom.' : ' replaced in Classroom.'), f ? 'warn' : '');
          return loadTeacher();
        }).then(function () { var y = window.scrollY; render(); window.scrollTo(0, y); }).catch(function () { loadTeacher().then(render); });
      });
      return;
    }
    if (act === 'gc-update-go') {
      var um = t.closest('.modal'), ucid = t.getAttribute('data-class'), uf = document.querySelector('form[data-form="gc-post"]');
      var tiers = Array.prototype.filter.call(um.querySelectorAll('input[name^="u"]'), function (x) { return x.checked; }).map(function (x) { return +x.name.slice(1); });
      if (!tiers.length) { toast('Tick at least one posted quest.'); return; }
      var ue = uf.elements, ua = { classId: ucid, tiers: tiers, topic: ue.topic.value, unit: ue.unit.value, word: ue.word.value, rename: um.querySelector('[name="rename"]').checked, moveTopic: um.querySelector('[name="moveTopic"]').checked };
      if (um.querySelector('[name="setPoints"]').checked) { ua.points = {}; tiers.forEach(function (x) { ua.points[x] = R.tierIsProject(x) ? ue.projectPoints.value : ue.lessonPoints.value; }); }
      if (um.querySelector('[name="setDues"]').checked) { ua.dues = {}; tiers.forEach(function (x) { var b2 = document.querySelector('[data-act="gc-due-set"][data-tier="' + x + '"]'); if (b2) ua.dues[x] = b2.value; }); }
      t.disabled = true; t.innerHTML = '<span class="spinner sm"></span> Updating in Classroom…';
      call('classroomUpdate', ua).then(function (r) {
        closeModal();
        if (r.failed.length) modal('<h2>' + (r.updated.length ? 'Updated ' + r.updated.length + ', but not all' : 'Nothing was changed') + '</h2><ul class="gc-fails">' + r.failed.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><div class="row"><button class="btn primary" data-act="close-modal">OK</button></div>');
        else toast('<svg class="i"><use href="#i-check-circle"/></svg> Updated ' + r.updated.length + ' quest' + (r.updated.length === 1 ? '' : 's') + ' in Classroom.');
        return loadTeacher();
      }).then(function () { if (!document.querySelector('.modal-wrap')) { var y = window.scrollY; render(); window.scrollTo(0, y); } }).catch(function () { t.disabled = false; t.textContent = 'Update in Classroom'; });
      return;
    }
    if (act === 'gc-check') {
      t.disabled = true; t.innerHTML = '<span class="spinner sm"></span> Checking…';
      call('classroomCheck', { classId: t.getAttribute('data-class') }).then(function (r) {
        toast(r.gone.length ? '<svg class="i"><use href="#i-refresh"/></svg> <div>' + r.gone.length + ' deleted in Classroom: ' + r.gone.map(function (x) { return 'Quest ' + x; }).join(', ') + '. Tick them and post again.</div>' : '<svg class="i"><use href="#i-check-circle"/></svg> Everything posted is still in Classroom' + (r.changed ? ' (' + r.changed + ' updated from Classroom)' : '') + '.');
        return loadTeacher();
      }).then(function () { var y = window.scrollY; render(); window.scrollTo(0, y); }).catch(function () { render(); });
      return;
    }
    if (act === 'gc-upd-all' || act === 'gc-upd-none') { t.closest('.modal').querySelectorAll('input[name^="u"]').forEach(function (x) { x.checked = act === 'gc-upd-all'; }); return; }
    if (act === 'gc-grades') { gcSendGrades(t.getAttribute('data-class'), t); return; }
    if (act === 'gc-undo') {
      t.disabled = true;
      call('classroomRestore', { classId: t.getAttribute('data-class'), emails: t.getAttribute('data-emails').split(',') }).then(function (r) {
        S.gc.msg = '<svg class="i"><use href="#i-undo"/></svg> Put ' + r.restored + (r.restored === 1 ? ' student' : ' students') + ' back in the class.'; return loadTeacher();
      }).then(function () { render(); }).catch(function () { t.disabled = false; });
      return;
    }
    if (act === 'gc-remove-anyway') {
      var ra = t; ask('Take these students out of the class? Their progress is kept, and Undo puts them back.', 'Remove them').then(function (ok) {
        if (ok) { ra.disabled = true; gcImport(ra.getAttribute('data-course'), ra.getAttribute('data-class'), ra.getAttribute('data-style'), true); }
      });
      return;
    }
    if (act === 'gc-import') {
      t.disabled = true;
      gcImport(t.getAttribute('data-course'), '', t.getAttribute('data-style'));
      return;
    }
    if (act === 'ml-go' || act === 'ml-send') {
      // one class after another: first a preview (nothing sent), then the same list is sent
      var mSend = act === 'ml-send', mIds = mSend ? S.ml.ids : (t.getAttribute('data-class') ? [t.getAttribute('data-class')] : Object.keys(liveClassIds())), mOut = [], mi = 0;
      var mNote = mSend ? S.ml.note : ((document.getElementById('ml-note') || {}).value || '');
      t.disabled = true; t.innerHTML = '<span class="spinner sm"></span> ' + (mSend ? 'Sending…' : 'Checking…');
      var mNext = function () {
        if (mi >= mIds.length) return Promise.resolve();
        return API.call('classroomMail', { classId: mIds[mi++], preview: !mSend, note: mNote }).then(function (r) { mOut.push(r); }, function (e) { mOut.push({ name: '', students: [], sent: 0, failed: 0, note: String(e && e.message || e) }); }).then(mNext);
      };
      mNext().then(function () {
        var tot = mOut.reduce(function (n, r) { return n + (mSend ? r.sent : r.students.length); }, 0), day = new Date().toDateString();
        var rows = mOut.map(function (r) {
          return '<div class="cat-cls"><b>' + esc(r.name) + '</b> ' + (mSend ? r.sent + ' sent' + (r.failed ? ', ' + r.failed + ' failed' : '') : r.students.length ? '<span class="small">' + r.students.map(function (x) { return esc(x.name) + ' (' + x.n + ')'; }).join(', ') + '</span>' : '<span class="muted small">nobody is past due</span>') +
            (!mSend && r.lastAt && new Date(r.lastAt).toDateString() === day ? ' <span class="gc-note small">already emailed today</span>' : '') + (r.note ? '<div class="small gc-note">' + esc(r.note) + '</div>' : '') + '</div>';
        }).join('');
        closeModal();
        if (mSend) { modal('<h2>' + tot + ' email' + (tot === 1 ? '' : 's') + ' sent</h2>' + rows + '<div class="row"><button class="btn primary" data-act="close-modal">OK</button></div>'); loadTeacher(); return; }
        S.ml = { ids: mIds, note: mNote };
        modal('<h2>Email ' + tot + ' student' + (tot === 1 ? '' : 's') + '?</h2><p class="small muted">The number is how many quests are past due. Close this if your screen is being projected.</p>' + rows + (mNote ? '<p class="small"><b>Your note:</b> ' + esc(mNote) + '</p>' : '') +
          '<div class="row">' + (tot ? '<button class="btn primary" data-act="ml-send">Send ' + tot + ' email' + (tot === 1 ? '' : 's') + '</button>' : '') + '<button class="btn ghost" data-act="close-modal">Cancel</button></div>', 'wide');
        t.disabled = false; t.textContent = t.getAttribute('data-class') ? 'Email this class…' : 'Email all classes…';
      });
      return;
    }
    if (act === 'lg-toggle') { S.lgOpen = !S.lgOpen; var yl = window.scrollY; render(); window.scrollTo(0, yl); return; }
    if (act === 'cat-check') { S.catNote = ''; catRun('classroomCats', function (c, r) { r.name = c.name; S.cat.rows.push(r); }); return; }
    if (act === 'cat-copy') { copyText(S.cat.rows.map(function (r) { return (r.off || []).map(function (o) { return r.name + ' · ' + o.title + '\n' + o.link; }).join('\n'); }).filter(Boolean).join('\n\n'), 'Links copied.'); return; }
    if (act === 'cat-try') {
      var nSet = 0, why = '';
      catRun('classroomCatTry', function (c, r) { nSet += r.set || 0; if (r.error) { why = r.error; return true; } }).then(function () {
        S.cat.tried = why ? 'Google would not set them from here' + (nSet ? ' (after ' + nSet + ')' : '') + ': ' + why + ' Set them in Classroom with the links above.' : 'Google set the category on ' + nSet + ' assignment' + (nSet === 1 ? '' : 's') + '.';
        var kt = S.cat.tried; if (nSet) catRun('classroomCats', function (c, r) { r.name = c.name; S.cat.rows.push(r); }).then(function () { S.cat.tried = kt; render(); }); else render();
      });
      return;
    }
    if (act === 'gc-select') {
      var boxes = Array.prototype.filter.call(t.closest('form').querySelectorAll('.gc-tier input[type=checkbox]'), function (x) { return !x.disabled && !x.hasAttribute('data-posted'); });
      boxes.forEach(function (x, i) { x.checked = i < +t.getAttribute('data-n'); });
      boxes.forEach(function (x) { if (x.checked && x.getAttribute('data-fork')) x.getAttribute('data-fork').split(',').forEach(function (m) { var o = x.form.elements['t' + m]; if (o && !o.hasAttribute('data-posted')) o.checked = true; }); });
      return;
    }
    if (act === 'gc-unlink') {
      var gid = t.getAttribute('data-class');
      ask('Unlink this class from Google Classroom? Nothing in Classroom is deleted, and your students stay in Scratch Quest.', 'Unlink').then(function (ok) {
        if (ok) call('classroomUnlink', { classId: gid }).then(loadTeacher).then(function () { S.gc = {}; toast('Unlinked.'); render(); }).catch(function () { });
      });
      return;
    }
    if (act === 't-projector') { go('#/t/projector'); return; }
    if (act === 'data-use') {
      var did = t.getAttribute('data-id');
      ask('Use this data sheet from now on? Students will see the classes and progress saved in it. Nothing is deleted.', 'Use this sheet').then(function (ok) {
        if (ok) call('dataReconnect', { sheet: did }).then(function () { toast('Reconnected. Reloading…'); S = { boot: null, avatarTab: 'hair' }; boot(); }).catch(function () { });
      });
      return;
    }
    if (act === 'data-merge-go') {
      ask('Combine now? Every class and student from the other sheet is added to the one you are using. Nothing is removed, and a backup copy is made first. It is best to do this between classes; it can take up to a minute.', 'Combine now').then(function (ok) {
        if (!ok) return;
        t.disabled = true; toast('Combining… this can take up to a minute.');
        call('dataMerge', { sheet: S.mergeSheet, apply: true }).then(function (res) {
          S.mergePreview = null; S.mergeSheet = ''; S.dataInfo = res.info;
          toast('<b>Done.</b> Added ' + res.report.added + ' students, combined ' + res.report.combined + '. Reloading…');
          var keep = S.dataInfo; S = { boot: null, avatarTab: 'hair' }; S.dataInfo = keep; boot();
        }).catch(function () { t.disabled = false; });
      });
      return;
    }
    if (act === 'data-backup') { t.disabled = true; call('dataBackupNow', {}).then(function (d) { S.dataInfo = d; toast('Backup saved to your Google Drive'); render(); }).catch(function () { t.disabled = false; }); return; }
    if (act === 'display') {
      modal('<h2><svg class="i"><use href="#i-sliders"/></svg> Display</h2><p class="muted">Make Scratch Quest easier for you to read. Changes show right away so you can try them. Tap Save to keep them.</p><form data-form="display" class="stack accom-form">' + displayFields(disp()) +
        '<div class="row"><button class="btn primary big">Save</button><button type="button" class="btn" data-act="display-reset">Back to normal</button></div></form>', 'wide');
      return;
    }
    if (act === 'bug') {
      modal('<h2><svg class="i"><use href="#i-bug"/></svg> Report a bug</h2><p class="muted">Something not working? Tell us what happened.</p><form data-form="bug" class="stack">' +
        '<label>What went wrong? What did you click just before? <textarea name="text" rows="4" maxlength="600" required placeholder="e.g. I clicked I did it! and nothing happened"></textarea></label>' +
        '<p class="small muted">We also send the page you are on (' + esc(bugWhere()) + '), your screen size, and the kind of computer, so the bug can be fixed.</p><button class="btn primary big">Send report</button></form>');
      return;
    }
    if (act === 'bug-copy') { copyText(bugsMarkdown()); return; }
    if (act === 'bug-status' || act === 'bug-del') {
      var bargs = { id: t.getAttribute('data-id') }; if (act === 'bug-del') bargs.remove = true; else bargs.status = t.getAttribute('data-status');
      call('bugUpdate', bargs).then(function (res) { S.bugs = res.bugs; S.teacher.newBugs = res.bugs.filter(function (b) { return b.status === 'new'; }).length; render(); }).catch(function () { });
      return;
    }
    if (act === 'ask-help') {
      var hs = t.getAttribute('data-step');
      modal('<h2><span class="hand">✋</span> Ask for help</h2><p class="muted">Your teacher will see where you are. Keep trying while you wait!</p><form data-form="ask-help" data-node="' + t.getAttribute('data-node') + '" data-step="' + esc(hs) + '" class="stack">' +
        '<label>What are you stuck on? <span class="muted">(optional)</span><input name="note" maxlength="140" placeholder="e.g. my sprite won’t move"></label><button class="btn primary big">Ask for help</button></form>');
      return;
    }
    if (act === 'display-reset') {
      var df = t.closest('form'); df.querySelectorAll('select').forEach(function (s) { if (s.name !== 'lang') s.value = s.name === 'size' ? 'm' : s.name === 'speak' ? 'normal' : s.options[0].value; });
      df.querySelectorAll('input[type=checkbox]').forEach(function (c) { c.checked = false; }); applyLook({}); return;
    }
    if (act === 'test-out') { testOutModal(t.getAttribute('data-node')); return; }
    if (act === 'wizard') {
      var won = t.getAttribute('data-on') === '1', zz = S.me.state.wizard = S.me.state.wizard || { helped: 0, log: [] }, was = JSON.stringify(zz);
      if (won) zz.asked = Date.now(); else { zz.asked = 0; zz.on = false; }
      SQ_SOUND.play(won ? 'sparkle' : 'equip');
      toast(won ? '🧙 <div><b>Asked!</b><br>Your teacher will decide who the Quest Wizards are.</div>' : 'Request cancelled.');
      S.keepScroll = true; var yw2 = window.scrollY; render(); window.scrollTo(0, yw2);
      call('setWizard', { on: won }).then(function (res) { S.me = res.student; }).catch(function () { S.me.state.wizard = JSON.parse(was); render(); });
      return;
    }
    if (act === 'wiz-set' || act === 'wiz-credit') {
      // teacher: the change shows at once, the save follows
      var we = t.getAttribute('data-email'), wst = S.teacher.students.filter(function (x) { return x.email === we; })[0];
      var wz = wst && (wst.state.wizard = wst.state.wizard || { helped: 0, log: [] });
      var args = { email: we };
      if (act === 'wiz-set') { args.on = t.getAttribute('data-on') === '1'; if (wz) { wz.on = args.on; wz.asked = 0; } toast(args.on ? '🧙 ' + esc(wst ? wst.name : '') + ' is a Quest Wizard' : 'Done'); }
      else {
        args.id = t.getAttribute('data-id') || ''; args.award = t.getAttribute('data-award') !== '0';
        if (wz) { if (args.id) wz.pending = (wz.pending || []).filter(function (x) { return x.id !== args.id; }); if (args.award) wz.helped = (wz.helped || 0) + 1; }
        toast(args.award ? '🧙 +' + R.XP.wizard + ' XP for ' + esc(wst ? wst.name : '') : 'Dismissed');
      }
      SQ_SOUND.play('tap'); var yw3 = window.scrollY; render(); window.scrollTo(0, yw3);
      call(act === 'wiz-set' ? 'wizardSet' : 'wizardCredit', args).then(function () { loadTeacher().then(function () { if (route()[0] === 't' && !document.querySelector('.modal-wrap')) { var y4 = window.scrollY; render(); window.scrollTo(0, y4); } }); }).catch(function () { loadTeacher().then(render); });
      return;
    }
    if (act === 'wizard-sw') {
      var won = t.checked;
      call('setWizard', { on: won }).then(function (res) { updateMe(res, t); S.view = null; SQ_SOUND.play(won ? 'sparkle' : 'equip'); toast(won ? '🧙 <div><b>You are a Quest Wizard!</b><br>Classmates who are stuck may ask you for help.</div>' : 'You are no longer on the Wizard list.'); S.keepScroll = true; var yw = window.scrollY; render(); window.scrollTo(0, yw); }).catch(function () { if (act === 'wizard-sw') t.checked = !won; });
      return;
    }
    if (act === 'thank-wizard') {
      call('thankWizard', { who: t.getAttribute('data-who') }).then(function (res) { S.help = res.help; updateMe(res, t); SQ_SOUND.play('sparkle'); toast('🧙 <div><b>Thanks sent' + (res.thanked ? ' to <span class="notr">' + esc(res.thanked) + '</span>' : '') + '!</b><br>Your teacher will see that you were helped.</div>'); S.keepScroll = true; var yz = window.scrollY; render(); window.scrollTo(0, yz); }).catch(function () { });
      return;
    }
    if (act === 'cancel-help') { call('cancelHelp', {}).then(function (res) { S.help = res.help; SQ_SOUND.play('equip'); toast('👍 Nice work figuring it out!'); S.keepScroll = true; var y8 = window.scrollY; render(); window.scrollTo(0, y8); }).catch(function () { }); return; }
    if (act === 'confusing') {
      var cf = (fbFor(t.getAttribute('data-node')).flags || {})[t.getAttribute('data-kind') + ':' + t.getAttribute('data-idx')] || {};
      modal('<h2>🤔 What was confusing?</h2><form data-form="confusing" data-node="' + t.getAttribute('data-node') + '" data-kind="' + t.getAttribute('data-kind') + '" data-idx="' + t.getAttribute('data-idx') + '" class="stack"><div class="reasons">' +
        FB_REASONS.map(function (x) { return '<label class="reason"><input type="radio" name="reason" value="' + x[0] + '"' + (cf.reason === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span> ' + esc(x[2]) + '</label>'; }).join('') +
        '</div><label>Tell us more <span class="muted">(optional)</span><input name="note" maxlength="200" value="' + esc(cf.note || '') + '"></label><button class="btn primary">Send</button></form>');
      return;
    }
    if (act === 'help-done') {
      // take the request off the screen at once; tell the server in the background
      var hc = t.getAttribute('data-class'), who = t.getAttribute('data-who'); SQ_SOUND.play('equip');
      S.helpGone = S.helpGone || {}; S.helpGone[who] = Date.now();
      if (route()[1] === 'screen') { if (S.csHelp) S.csHelp.list = S.csHelp.list.filter(function (h) { return h.who !== who; }); csHelpPaint(); }
      else if (S.tHelpLast) tHelpPaint(S.tHelpLast, hc);
      API.call('helpDone', { classId: hc, who: who }).catch(function () { delete S.helpGone[who]; toast('That did not save. It will show again in a moment.', 'warn'); });
      return;
    }
    if (act === 'fb-all') { S.fbAll = t.checked; render(); return; }
    if (act === 'fb-copy') { var fn = t.getAttribute('data-node'); copyText(fbMarkdown(fn ? [fn] : fbIds())); return; }
    if (act === 'fb-download') {
      var md = fbMarkdown(fbIds()), a3 = document.createElement('a');
      a3.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a3.download = 'scratch-quest-feedback.md';
      document.body.appendChild(a3); a3.click(); a3.remove();
      return;
    }
    if (act === 'arc-sel') {
      var sid = t.getAttribute('data-id'), sel = S.arcSel = S.arcSel || [], si = sel.indexOf(sid);
      if (si >= 0) sel.splice(si, 1); else if (sel.length < AR.MAX_POWER) sel.push(sid); else { toast('You can bring ' + AR.MAX_POWER + ' power-ups per run.'); return; }
      SQ_SOUND.play('tap'); document.getElementById('arc-play').innerHTML = arcPlayPanel(); return;
    }
    if (act === 'arc-game') { if (S.arcRun) return; S.arcGameSel = t.getAttribute('data-game'); SQ_SOUND.play('tap'); arcPaint(); return; }
    if (act === 'kart-buy' || act === 'kart-up' || act === 'kart-pick') {
      var kid = t.getAttribute('data-kart'), kact = act === 'kart-buy' ? 'kartBuy' : act === 'kart-up' ? 'kartUpgrade' : 'kartSelect';
      t.disabled = true;
      call(kact, { kart: kid, part: t.getAttribute('data-part') }).then(function (res) {
        if (act !== 'kart-pick') { var cp = document.querySelector('.arc-wallet .coin-tag') || document.querySelector('.me-card'); if (cp) SQ_FX.coinFly(cp, t, 5); }
        SQ_FX.burst(t, { colors: [AR.KART[kid].color, '#facc15', '#fff'], n: act === 'kart-buy' ? 26 : 14, spread: act === 'kart-buy' ? 120 : 70 });
        SQ_SOUND.play(act === 'kart-buy' ? 'legendary' : act === 'kart-up' ? 'buy' : 'equip');
        S.arc.me = res.me; if (res.student) { S.me = res.student; saveSeen(prof()); }
        if (act === 'kart-buy') toast('<b>' + esc(AR.KART[kid].name) + '</b> is yours! It is ready to race.', 't-badge');
        var y = window.scrollY; render(); window.scrollTo(0, y);
      }).catch(function () { t.disabled = false; });
      return;
    }
    if (act === 'arc-go') { SQ_SOUND.play('pop'); arcStartGame(); return; }
    if (act === 'arc-again') { closeModal(); arcStartGame(); return; }
    if (act === 'arc-pass') {
      t.disabled = true;
      call('arcadePass', {}).then(function (res) { S.arc.me = res.me; SQ_SOUND.play('levelup'); SQ_FX.burst(t, { colors: ['#7b2ff7', '#f72585', '#ffd60a', '#fff'], n: 24, spread: 130 }); toast('<svg class="i"><use href="#i-clock"/></svg> Your ' + S.arc.info.passMin + '-minute pass has started. Have fun!'); arcPaint(); }).catch(function () { t.disabled = false; });
      return;
    }
    if (act === 'arc-buy') {
      var it = t.getAttribute('data-item'); t.disabled = true;
      call('arcadeBuy', { item: it }).then(function (res) {
        var cpill = document.querySelector('.arc-wallet .coin-tag') || document.querySelector('.me-card'); if (cpill) SQ_FX.coinFly(cpill, t, 4);
        SQ_FX.burst(t, { colors: [it === 'ticket' ? '#7b2ff7' : AR.POWER[it].color, '#facc15', '#fff'], n: 16, spread: 80 });
        S.arc.me = res.me; S.me = res.student; SQ_SOUND.play('buy'); saveSeen(prof());
        toast('<span class="coin" aria-hidden="true"></span> <b>' + (it === 'ticket' ? 'Ticket' : esc(AR.POWER[it].name)) + '</b> added!', 't-badge');
        var y = window.scrollY; render(); window.scrollTo(0, y);
      }).catch(function () { t.disabled = false; });
      return;
    }
    if (act === 'arc-mode') {
      var cid = t.getAttribute('data-id'), sm = document.getElementById('arc-min-' + cid), mins = sm ? +sm.value : 45;
      S.arcMin = mins;
      call('setArcade', { classId: cid, mode: t.getAttribute('data-mode'), minutes: mins }).then(function (res) { return loadTeacher().then(function () { S.tArcBoard = S.tArcBoard || {}; S.tArcBoard[cid] = res.board; toast(res.cls.arcade.mode === 'off' ? 'Arcade locked' : 'Arcade open for ' + mins + ' minutes'); render(); }); }).catch(function () { });
      return;
    }
    if (act === 'arc-reset') {
      var rid = t.getAttribute('data-id');
      ask('Start a new leaderboard round? The top 3 win coin prizes, then the board is cleared (students keep their all-time best and titles).', 'Start new round').then(function (ok) {
        if (ok) call('setArcade', { classId: rid, resetBoard: true }).then(function (res) { S.tArcBoard = S.tArcBoard || {}; S.tArcBoard[rid] = res.board; toast('New round started.' + ((res.winners || []).length ? ' Prizes: ' + res.winners.map(function (w) { return esc(w.name) + ' +' + w.coins; }).join(', ') : '')); render(); }).catch(function () { });
      });
      return;
    }
    if (act === 'teacher-try') {
      var c0 = tc();
      if (!c0) { toast('Create a class first.'); return; }
      call('joinClass', { code: c0.code, name: 'Teacher' }).then(function (res) { S.me = res.student; S.cls = res.cls; S.teacher = null; go('#/map'); toast('You joined ' + esc(res.cls.name) + ' as a practice student. (You won\'t count in class stats.)'); }).catch(function () { });
      return;
    }
    if (act === 'new-code') {
      var cid = t.getAttribute('data-id');
      ask('Make a new class code? The old code stops working for new students. Students already in the class are fine.', 'Make new code').then(function (ok) {
        if (ok) call('updateClass', { id: cid, patch: { newCode: true } }).then(function () { return loadTeacher(); }).then(render).catch(function () { });
      });
      return;
    }
    if (act === 'reopen') {
      var rst = S.teacher.students.filter(function (x) { return x.email === t.getAttribute('data-email'); })[0], rnd = rst && rst.state.nodes[t.getAttribute('data-node')];
      if (rnd) rnd.status = 'open';
      var yr = window.scrollY; render(); window.scrollTo(0, yr);
      bgSave(call('reopen', { email: t.getAttribute('data-email'), node: t.getAttribute('data-node') }), 'Reopened.');
      return;
    }
    if (act === 'remove-stu') {
      var em = t.getAttribute('data-email');
      ask('Remove this student and ALL of their progress? This cannot be undone.', 'Remove student', true).then(function (ok) {
        if (ok) { S.teacher.students = S.teacher.students.filter(function (x) { return x.email !== em; }); go('#/t/dash'); bgSave(call('removeStudent', { email: em }), 'Removed.'); }
      });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.classList && e.target.classList.contains('av-num') && S.avatarDraft) { var nv = parseInt(e.target.value, 10); if (nv >= 0 && nv <= 99) S.avatarDraft.num = String(nv); else delete S.avatarDraft.num; var ny = window.scrollY; render(); window.scrollTo(0, ny); return; }
    var t = e.target;
    var act = t.getAttribute && t.getAttribute('data-act');
    if (act === 'step' || act === 'challenge') {
      var args = { node: t.getAttribute('data-node'), value: t.checked };
      if (act === 'step') args.idx = +t.getAttribute('data-idx');
      t.disabled = true;
      call(act === 'step' ? 'toggleStep' : 'setChallenge', args).then(function (res) {
        updateMe(res, t); var y = window.scrollY; S.keepScroll = true; render(); window.scrollTo(0, y);
      }).catch(function () { t.checked = !t.checked; t.disabled = false; });
    }
    if (act === 't-class') { S.tClass = t.value; S.view = null; render(); }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-act') === 'gate') {
      var f = t.closest('form');
      f.querySelector('.gate-val').textContent = t.value;
      f.querySelector('.gate-name').textContent = '(' + tierName(+t.value) + ')';
    }
  });
  document.addEventListener('input', function (e) {
    var gf = e.target.closest && e.target.closest('form[data-form="gc-post"]');
    if (gf && e.target.getAttribute('data-act') === 'gc-pref') {
      gcPrefSave(gf);
      gf.querySelectorAll('.gc-tier:not(.posted) .gc-ftot').forEach(function (el) { el.textContent = el.getAttribute('data-fork').split(',').reduce(function (n, m) { return n + (+(R.tierIsProject(+m) ? gf.elements.projectPoints.value : gf.elements.lessonPoints.value) || 0); }, 0); });
      gf.querySelectorAll('.gc-tier:not(.posted) .gc-pts').forEach(function (el) { el.textContent = (el.getAttribute('data-proj') === '1' ? gf.elements.projectPoints.value : gf.elements.lessonPoints.value) + ' pts'; });
    }
    if (!gf || e.target.getAttribute('data-act') !== 'gc-name') return;
    gcPrefSave(gf);
    var pv = document.getElementById('gc-preview'); if (pv) pv.textContent = gcLabel(gf.elements.word.value, gf.elements.unit.value, 3) + ': ' + title('t3');
    gf.querySelectorAll('.gc-num').forEach(function (el, i) { el.textContent = (gf.elements.unit.value.trim() ? gf.elements.unit.value.trim() + '.' : '') + (i + 1); });
  });
  document.addEventListener('change', function (e) {
    // the student's Display window shows each change right away (the language changes when it is saved)
    var dfm = e.target.closest && e.target.closest('form[data-form="display"]');
    if (dfm) { var dv = {}; new FormData(dfm).forEach(function (val, k) { dv[k] = val; }); applyLook(displayFrom(dv)); }
    // rubric: "Not yet" lines go into the feedback, unless the teacher has typed their own
    var rvf = e.target.closest && e.target.closest('form[data-form="review"]');
    if (rvf && e.target.name === 'score') e.target.setAttribute('data-manual', '1');
    if (rvf && e.target.getAttribute('data-crit') !== null) {
      var fb = rvf.elements.feedback, miss = Array.prototype.filter.call(rvf.querySelectorAll('input[data-crit][value="0"]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-crit'); });
      if (!fb.value || fb.getAttribute('data-auto') === fb.value) { var txt = miss.length ? 'Not yet: ' + miss.join(' ') : ''; fb.value = txt; fb.setAttribute('data-auto', txt); }
      rvf.closest('.review').classList.toggle('has-miss', miss.length > 0);
      var sb = rvf.elements.score, rows = rvf.querySelectorAll('.gr-row').length;
      if (sb && rows && !sb.hasAttribute('data-manual')) {
        var met = rvf.querySelectorAll('input[data-crit][value="1"]:checked').length, mxs = +sb.getAttribute('data-max');
        sb.value = Math.round(mxs * met / rows * 2) / 2;
      }
    }
    // a posted quest's due date: changed in Classroom right away
    if (e.target.getAttribute && e.target.getAttribute('data-act') === 'gc-due-set') {
      var dEl = e.target, dCls = (S.teacher.classes || []).filter(function (k) { return k.id === dEl.getAttribute('data-class'); })[0], dT = dEl.getAttribute('data-tier');
      var was = dCls && dCls.posted[dT] ? dCls.posted[dT].due || '' : '';
      if (dCls && dCls.posted[dT]) dCls.posted[dT].due = dEl.value;
      call('classroomSetDue', { classId: dEl.getAttribute('data-class'), tier: dT, due: dEl.value }).then(function (r) {
        if (dCls && r && r.posted) { dCls.posted = r.posted; (r.posted[dT] && r.posted[dT].fork || []).forEach(function (m) { var o = document.querySelector('[data-act="gc-due-set"][data-tier="' + m + '"]'); if (o) o.value = dEl.value; }); }
        toast('<svg class="i"><use href="#i-check-circle"/></svg> ' + (r && r.appOnly ? 'Due ' + esc(fmtDue(dEl.value)) + ' in Scratch Quest only: Classroom won’t take a date that has passed, so the assignment there has no due date.' : (dEl.value ? 'Due ' + esc(fmtDue(dEl.value)) : 'Due date removed') + ' in Classroom'));
      }).catch(function () { dEl.value = was; if (dCls && dCls.posted[dT]) dCls.posted[dT].due = was; });
    }
    if (e.target.getAttribute && e.target.getAttribute('data-fork') && e.target.form) e.target.getAttribute('data-fork').split(',').forEach(function (m) { var o = e.target.form.elements['t' + m]; if (o) o.checked = e.target.checked; });
    if (e.target.closest && e.target.closest('form[data-form="gc-post"]') && (e.target.type === 'date' || e.target.type === 'checkbox') && !e.target.closest('.gc-cal')) setTimeout(gcCalDraw, 0);
    var ckf = e.target.closest && e.target.closest('form[data-form="check"]');
    if (ckf && e.target.type === 'radio') { S.checkAns = S.checkAns || {}; S.checkAns[+e.target.name.slice(1)] = +e.target.value; }
    if (e.target.getAttribute && e.target.getAttribute('data-act') === 'gr-goal') { S.grGoal = Math.max(5, Math.min(80, +e.target.value || 30)); render(); }
    var gpf = e.target.closest && e.target.closest('form[data-form="gc-post"]');
    if (gpf && e.target.getAttribute('data-act') === 'gc-pref' && e.target.type === 'checkbox') gcPrefSave(gpf);
    // "Same due date for all" fills every ticked quest that has no date yet
    if (gpf && e.target.getAttribute('data-act') === 'gc-due-all' && e.target.value) {
      gpf.querySelectorAll('.gc-tier').forEach(function (row) { var cb = row.querySelector('input[type=checkbox]'), d = row.querySelector('input[type=date]'); if (cb && cb.checked && d && !d.value) d.value = e.target.value; });
    }
    if (e.target.getAttribute && e.target.getAttribute('data-act') === 'cs-quest') csSave({ raceQuest: e.target.value }).catch(function () { });
  });
  ['input', 'change'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { var z = e.target.closest && e.target.closest('.lockzone'); if (z) { if (e.target.type === 'checkbox' && ev === 'change') SQ_SOUND.play('tap'); lockUpdate(z); } });
  });
  document.addEventListener('submit', function (e) {
    var f = e.target, kind = f.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    var fd = new FormData(f), v = {};
    fd.forEach(function (val, k) { v[k] = val; });
    var btn = e.submitter || f.querySelector('button');
    if (btn) btn.disabled = true;
    var done = function () { if (btn) btn.disabled = false; };
    var p;
    var lockBtn = f.querySelector('[aria-disabled="true"]');
    if (lockBtn) { if (btn) btn.disabled = false; lockedClick(lockBtn); return; }
    if (kind === 'cs-back') {
      var sli = f.closest('li');
      reviewNow(sli.getAttribute('data-email'), sli.getAttribute('data-node'), false, SEND_BACK[+v.why] || SEND_BACK[0]);
      SQ_SOUND.play('equip'); csReviewRowDone(sli); done(); return;
    }
    if (kind === 'cs-end') {
      var hm = String(v.at || '').split(':'), end = new Date(); end.setHours(+hm[0], +hm[1], 0, 0);
      var endAt = end.getTime() + ((S.cs && S.cs.skew) || 0), nowE = csNow();
      if (!(endAt > nowE)) { toast('That time has already passed today. Pick a later time.'); done(); return; }
      var updE = { endAt: endAt, startAt: nowE };
      S.cs.data.cls.screen = Object.assign({}, S.cs.data.cls.screen || {}, updE); csTick();
      csSave(updE).catch(function () { }); done(); return;
    }
    if (kind === 'data-merge') { S.mergeSheet = v.sheet; p = call('dataMerge', { sheet: v.sheet, apply: false }).then(function (res) { S.mergePreview = res; render(); }); }
    else if (kind === 'data-reconnect') p = call('dataReconnect', { sheet: v.sheet }).then(function (d) { toast('Reconnected: ' + d.current.students + ' students found. Reloading…'); S = { boot: null, avatarTab: 'hair' }; boot(); });
    else if (kind === 'display') p = call('setDisplay', { display: displayFrom(v) }).then(function (res) { S.me = res.student; closeModal(); render(); toast('Display settings saved'); });
    else if (kind === 'stu-display') p = bgSave(call('updateStudent', { email: f.getAttribute('data-email'), display: displayFrom(v) }), 'Display settings saved for this student');
    else if (kind === 'crew-new') p = crewDo('crewCreate', { name: v.name, color: v.color, icon: v.icon }).then(function () { closeModal(); crewInviteModal(); });
    else if (kind === 'bug') p = call('reportBug', { text: v.text, where: bugWhere(), info: bugInfo() }).then(function () { closeModal(); S.bugs = null; toast('<svg class="i"><use href="#i-check"/></svg> Thanks! Your report was sent to your teacher.'); });
    else if (kind === 'ask-help') p = call('askHelp', { node: f.getAttribute('data-node'), step: /^\d+$/.test(f.getAttribute('data-step')) ? +f.getAttribute('data-step') : (f.getAttribute('data-step') || null), note: v.note }).then(function (res) {
      S.help = res.help; closeModal(); SQ_SOUND.play('pop'); toast('<span class="t-ico">✋</span><div><b>Help is on the way!</b><br>Keep trying while you wait.</div>'); S.keepScroll = true; var y9 = window.scrollY; render(); window.scrollTo(0, y9);
    });
    else if (kind === 'confusing') {
      if (!v.reason) { toast('Pick one reason first.'); done(); return; }
      p = call('flagConfusing', { node: f.getAttribute('data-node'), kind: f.getAttribute('data-kind'), idx: +f.getAttribute('data-idx'), reason: v.reason, note: v.note }).then(function (res) {
        S.me = res.student; closeModal(); SQ_SOUND.play('equip'); toast('Thanks! Your teacher will see this.'); S.keepScroll = true; var y10 = window.scrollY; render(); window.scrollTo(0, y10);
      });
    }
    else if (kind === 'check') {
      var cn = S.check.items.length, ca = []; for (var ci2 = 0; ci2 < cn; ci2++) ca.push(v['q' + ci2]);
      var left = ca.filter(function (x) { return x === undefined || x === ''; }).length;
      if (left) { SQ_SOUND.play('buzz'); toast(left + ' question' + (left === 1 ? ' is' : 's are') + ' not answered yet. Choose “I don’t know yet” if you are not sure.'); var fq = f.querySelectorAll('.tq')[ca.findIndex(function (x) { return x === undefined || x === ''; })]; if (fq) fq.scrollIntoView({ block: 'center' }); done(); return; }
      p = call('assessSubmit', { answers: ca.map(Number) }).then(function (res) { updateMe(res, btn); S.checkDone = res; S.check = null; S.checkAns = {}; SQ_SOUND.play('fanfare'); render(); window.scrollTo(0, 0); });
    }
    else if (kind === 'test-out') {
      var tid = f.getAttribute('data-node'), tq = L[tid].testOut.quiz, tans = tq.map(function (_, i) { return v['q' + i]; });
      if (tans.some(function (x) { return x == null || x === ''; })) { SQ_SOUND.play('buzz'); toast('Answer every question first.'); done(); return; }
      p = call('testOut', { node: tid, answers: tans.map(Number) }).then(function (res) {
        updateMe(res, btn);
        if (res.pass) S.card[tid] = questCards(tid).length - 1;
        render(); // (render closes any open window, so the result window opens after it)
        if (res.pass) {
          SQ_SOUND.play('fanfare');
          modal('<div class="center"><div class="p-celebrate">🎓</div><h2>You passed! ' + res.score + ' of ' + res.total + '</h2><p>The steps are checked off. <b>You are not done yet.</b> Make a <b>new</b> Scratch project, build this, and turn it in:</p><div class="p-proj must"><p class="proof-goal">' + esc(L[tid].testOut.goal) + '</p></div><button class="btn primary big" data-act="close-modal">OK, I will build it</button></div>', 'must');
        } else {
          SQ_SOUND.play('pop');
          modal('<div class="center"><div class="p-celebrate">💪</div><h2>' + res.score + ' of ' + res.total + '</h2><p>Not this time, and that is fine. This quest has something new for you. Work through the steps and you will have it.</p><button class="btn primary big" data-act="close-modal">Start the quest</button></div>');
        }
      });
    }
    else if (kind === 'rate') {
      if (!v.rating) { SQ_SOUND.play('buzz'); toast('Pick a face first.'); done(); return; }
      p = call('rateLesson', { node: f.getAttribute('data-node'), rating: +v.rating, hardest: v.hardest, change: v.change }).then(function (res) {
        updateMe(res, btn); toast('Thanks for the rating! It helps make the quests better.'); S.keepScroll = true; var y11 = window.scrollY; render(); window.scrollTo(0, y11);
      });
    }
    else if (kind === 'join') p = call('joinClass', v).then(function (res) { S.me = res.student; S.cls = res.cls; go('#/avatar'); toast('<svg class="i"><use href="#i-sparkles"/></svg> Welcome to ' + esc(res.cls.name) + '!'); });
    else if (kind === 'submit') p = call('submitLesson', { node: f.getAttribute('data-node'), link: v.link, reflection: v.reflection }).then(function (res) {
      updateMe(res, btn);
      var st = res.student.state.nodes[f.getAttribute('data-node')].status;
      if (st === 'submitted') SQ_FX.sent({ title: title(f.getAttribute('data-node')) });
      render(); gcDoneNote(f.getAttribute('data-node'));
    });
    else if (kind === 'create-class') p = call('createClass', v).then(function (res) { return loadTeacher().then(function () { S.tClass = res.cls.id; toast('Class created! Code: <b>' + esc(res.cls.code) + '</b>'); go('#/t/dash'); }); });
    else if (kind === 'arc-set') { var aid = f.getAttribute('data-id'); S.arcMin = +v.minutes; p = bgSave(call('setArcade', { classId: aid, passMin: +v.passMin, coolMin: +v.coolMin, ticketPrice: +v.ticketPrice, questsPerTicket: +v.questsPerTicket }), 'Arcade settings saved'); }
    else if (kind === 'class-set') {
      var patch = { name: v.name, openThrough: +v.openThrough, classGoal: +v.classGoal, requireApproval: !!v.requireApproval, requireLink: !!v.requireLink, showLeaderboard: !!v.showLeaderboard, archived: !!v.archived, sounds: !!v.sounds, shop: !!v.shop, stepSec: +v.stepSec, quizWait: +v.quizWait, nudgeSec: +v.nudgeSec, inOrder: !!v.inOrder, moveOn: !!v.moveOn, stepCheck: !!v.stepCheck, testOut: !!v.testOut, wizards: !!v.wizards };
      p = bgSave(call('updateClass', { id: f.getAttribute('data-id'), patch: patch }), '<svg class="i"><use href="#i-check-circle"/></svg> Saved');
    } else if (kind === 'review') {
      revDecide(f, !!(btn && btn.value === '1')); done();
    } else if (kind === 'cs-setup') {
      var fsel = R.NODES.filter(function (n) { return v['f_' + n.id]; }).map(function (n) { return n.id; }).slice(0, 6);
      var T2 = S.csDraft.teams.map(function (t, i) { var inp = f.querySelector('[data-tname="' + i + '"]'); return { name: inp ? inp.value : t.name, color: t.color }; });
      var tOf = {};
      Array.prototype.forEach.call(f.querySelectorAll('[data-temail]'), function (sel) { if (sel.value !== '') tOf[sel.getAttribute('data-temail')] = 'tm' + sel.value; });
      var vNow = (S.cs.data.cls.screen || {}).view;
      p = csSave({ agenda: v.agenda, question: v.question, focus: fsel, view: fsel.length ? 'focus' : (vNow === 'focus' ? 'quest' : vNow), showWins: !!v.showWins, showDue: !!v.showDue, cycle: +v.cycle || 0, showHelpers: !!v.showHelpers, dark: !!v.dark }, { teams: T2, teamOf: tOf }).then(function () { closeModal(); toast('<svg class="i"><use href="#i-monitor"/></svg> Screen updated'); });
    } else if (kind === 'gc-import') p = gcImport(f.getAttribute('data-course'), v.classId, v.nameStyle);
    else if (kind === 'gc-post') {
      var tiers = []; for (var tt = 1; tt <= R.MAX_TIER; tt++) if (v['t' + tt]) tiers.push(tt);
      if (!tiers.length) { toast('Tick at least one quest to post.'); done(); return; }
      var dues = {}; tiers.forEach(function (x) { if (v['d' + x]) dues[x] = v['d' + x]; });
      p = call('classroomPost', { classId: f.getAttribute('data-class'), tiers: tiers, publish: !!v.publish, lessonPoints: v.lessonPoints, projectPoints: v.projectPoints, due: v.due, dues: dues, forks: !!v.forks, cat: catWant(), topic: v.topic, unit: v.unit, word: v.word }).then(function (r) {
        catNote(r);
        var n = r.results.filter(function (x) { return x.posted; }).length, still = r.results.filter(function (x) { return x.skipped; }).map(function (x) { return x.tier; });
        var bad = r.results.filter(function (x) { return x.failed; });
        if (bad.length) {
          var pc = (S.teacher.classes || []).filter(function (k) { return k.id === f.getAttribute('data-class'); })[0];
          // keep a record with the bug reports, so the exact reason can be looked up later
          API.call('reportBug', { auto: true, text: 'Classroom post failed (' + (pc ? pc.name : '') + '): ' + bad.map(function (x) { return x.error; }).join(' | ').slice(0, 900), where: location.hash, info: bugInfo() }).catch(function () { });
          S.gcRetry = { classId: f.getAttribute('data-class'), tiers: bad.map(function (x) { return x.tier; }), args: { publish: !!v.publish, lessonPoints: v.lessonPoints, projectPoints: v.projectPoints, due: v.due, dues: dues, topic: v.topic, unit: v.unit, word: v.word } };
          modal('<h2><svg class="i"><use href="#i-alert"/></svg> ' + bad.length + ' quest' + (bad.length === 1 ? ' was' : 's were') + ' not posted' + (pc ? ' to ' + esc(pc.name) : '') + '</h2><ul class="gc-fails">' + bad.map(function (x) { return '<li>' + esc(x.error) + '</li>'; }).join('') + '</ul><p class="small muted">' + n + ' other quest' + (n === 1 ? ' was' : 's were') + ' posted. This was saved to your bug list (More → Feedback & bugs).</p><div class="row"><button class="btn primary" data-act="gc-retry">Try again</button><button class="btn" data-act="close-modal">Close</button></div>');
        }
        if (still.length) toast('Still in Classroom, so not posted again: Quest ' + still.join(', '));
        var nPast = r.results.filter(function (x) { return x.pastDue; }).length;
        if (n || !still.length) toast('<svg class="i"><use href="#i-upload"/></svg> Posted ' + n + ' quest' + (n === 1 ? '' : 's') + ' to Classroom' + (v.publish ? '' : ' as drafts') + '.' + (nPast ? ' ' + nPast + ' had a due date that has passed: Classroom won’t take those, so the date is kept in Scratch Quest only.' : ''));
        return loadTeacher().then(render);
      });
    } else if (kind === 'delete-class') p = call('deleteClass', { id: f.getAttribute('data-id'), confirm: v.confirm }).then(function (r) {
      toast('<svg class="i"><use href="#i-trash"/></svg> Deleted the class and ' + r.removed + ' student records.'); S.tClass = null; return loadTeacher().then(render);
    });
    else if (kind === 'starter') p = call('setStarter', { node: f.getAttribute('data-node'), url: v.url }).then(function (res) { S.boot.settings = res.settings; toast('<svg class="i"><use href="#i-briefcase"/></svg> Starter link saved'); });
    else if (kind === 'accom') p = bgSave(call('updateStudent', { email: f.getAttribute('data-email'), accom: { simple: !!v.simple, coreOnly: !!v.coreOnly, autoRead: !!v.autoRead, note: v.note } }), '<svg class="i"><use href="#i-blocks"/></svg> Accommodations saved');

    else if (kind === 'term') p = call('setTerm', { start: v.start, end: v.end, late: v.late }).then(function (r) { S.teacher.term = r.term; toast('<svg class="i"><use href="#i-check-circle"/></svg> Term saved for all classes.'); render(); });
    else if (kind === 'video') p = call('setVideo', { node: f.getAttribute('data-node'), url: v.url }).then(function (res) { S.boot.settings = res.settings; toast('<svg class="i"><use href="#i-video"/></svg> Video saved'); });
    else if (kind === 'award') {
      if (!v.badge) { toast('Pick a badge first.'); done(); return; }
      p = bgSave(call('award', { email: f.getAttribute('data-email'), badge: v.badge, note: v.note }), '<svg class="i"><use href="#i-award"/></svg> Badge given!');
    } else if (kind === 'bonus') p = bgSave(call('bonus', { email: f.getAttribute('data-email'), amount: +v.amount, note: v.note }), '<svg class="i"><use href="#i-star"/></svg> XP added');
    else if (kind === 'stu-edit') p = bgSave(call('updateStudent', { email: f.getAttribute('data-email'), name: v.name, classId: v.classId }), 'Saved');
    if (p) p.then(done, done);
  });
  window.addEventListener('hashchange', function () {
    var r = route();
    if (r[0] !== 'avatar') S.avatarDraft = null;
    if (r[0] === 'quest' && S.card) delete S.card[r[1]];
    if (r[0] === 'map' || r[0] === '') S.scrolled = false;
    // refresh the student's own data occasionally so teacher approvals show up
    // Always draw the new page straight away. (Waiting for the server first left the OLD page on screen
    // and clickable, which caused errors when a student tapped something on it.)
    render();
    var here = location.hash, stillHere = function () { return location.hash === here && !document.querySelector('.modal-wrap, .fx-wrap') && !S.arcRun; };
    if (S.me && !isTeacher() && (r[0] === 'map' || r[0] === '')) {
      API.call('bootstrap').then(function (b) {
        var before = prof(); S.boot = b;
        if (b.student) { S.me = b.student; S.cls = b.cls; celebrate(before, S.me.profile, null, true); }
        if (stillHere()) render();
      }).catch(function () { });
    } else if (r[0] === 't' && (r[1] === 'dash' || r[1] === 'review') && S.teacher) {
      loadTeacher().then(function () {
        if (!stillHere()) return;
        if (r[1] === 'review' && document.querySelector('#rv-stage .review')) { revAdvance(); revStatus(); } // keep the card (and its project) on screen
        else render();
      }).catch(function () { });
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !document.querySelector('.modal.must')) closeModal(); });
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d.classList || !d.classList.contains('dash-sec')) return;
    S.dashOpen = S.dashOpen || {}; S.dashOpen[d.getAttribute('data-sec')] = d.open;
    try { localStorage.setItem('sq-dash-open', JSON.stringify(S.dashOpen)); } catch (x) { }
  }, true);
  try { S.dashOpen = JSON.parse(localStorage.getItem('sq-dash-open') || '{}'); } catch (x) { S.dashOpen = {}; }
  document.addEventListener('click', function (e) {
    var mm = document.querySelector('.more-menu[open]');
    if (mm && (!mm.contains(e.target) || e.target.closest('.more-list a'))) mm.open = false;
  });

  if (window.SQ_BROKEN) { /* a page file was cut off; the Index page already shows which one */ }
  else if (API.loadLessons && !Object.keys(L).length) {
    API.loadLessons(function (data) { Object.keys(data || {}).forEach(function (k) { L[k] = data[k]; }); boot(); },
      function (e) { $app.innerHTML = '<div class="card narrow center"><h2>Could not load the lessons</h2><p>' + esc(e && e.message || e) + '</p><button class="btn primary" onclick="location.reload()">Try again</button></div>'; });
  } else boot();
})();
