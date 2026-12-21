/* Scratch Quest — client API.
 * In Google Apps Script: calls the server with google.script.run.api(action, args).
 * Anywhere else (demo / preview): runs the same SQ_SERVICE in the browser with a
 * localStorage store and a pretend class full of sample students.
 */
var SQ_API = (function () {
  var isGAS = typeof google !== 'undefined' && google.script && google.script.run;

  if (isGAS) {
    // Google allows only about 30 requests at the same moment for the whole class, so each browser:
    //   - sends ONE request at a time (the rest wait their turn),
    //   - never sends the same request twice while it is waiting,
    //   - quietly retries when Google says it is too busy (the request did not run, so retrying is safe).
    var chain = Promise.resolve(), pending = {};
    var BUSY = /simultaneous|too many|BUSY|lock|try again later|invoked too many|quota/i;
    var raw = function (action, args) {
      return new Promise(function (resolve, reject) {
        google.script.run
          .withSuccessHandler(function (r) { if (r && r.build) { window.SQ_SERVER_BUILD = r.build; if (r.appUrl) window.SQ_APP_URL = r.appUrl; } resolve(r); })
          .withFailureHandler(function (e) { reject(new Error((e && e.message) || String(e))); })
          .api(action, args || {});
      });
    };
    var busyNote = function (on) { try { window.dispatchEvent(new CustomEvent('sq-busy', { detail: on })); } catch (e) { } };
    var attempt = function (action, args, n) {
      return raw(action, args).catch(function (e) {
        if (n < 5 && BUSY.test(e.message)) {
          busyNote(true);
          return new Promise(function (r) { setTimeout(r, 1200 * Math.pow(1.8, n) + Math.random() * 1500); }).then(function () { return attempt(action, args, n + 1); });
        }
        if (BUSY.test(e.message)) throw new Error('Scratch Quest is very busy right now. Your work is safe. Wait a few seconds and try again.');
        throw e;
      });
    };
    return {
      demo: false,
      // Lessons are big and never change between updates, so keep a copy on the device
      loadLessons: function (cb, fail) {
        var key = 'sq-lessons-' + (typeof SQ_BUILD === 'undefined' ? '' : SQ_BUILD);
        try { var saved = localStorage.getItem(key); if (saved) { cb(JSON.parse(saved)); return; } } catch (e) { }
        attempt('lessons', {}, 0).then(function (d) {
          try {
            Object.keys(localStorage).forEach(function (k) { if (k.indexOf('sq-lessons-') === 0) localStorage.removeItem(k); });
            localStorage.setItem(key, JSON.stringify(d));
          } catch (e) { }
          cb(d);
        }, fail);
      },
      // Quest links posted to Classroom look like .../exec?quest=t3 — read that from the outer page
      deepLink: function (cb) {
        try { google.script.url.getLocation(function (loc) { cb((loc && loc.parameter && loc.parameter.quest) || null); }); }
        catch (e) { cb(null); }
      },
      call: function (action, args) {
        var key = action + '|' + JSON.stringify(args || {});
        if (pending[key]) return pending[key];
        var p = chain.then(function () { return attempt(action, args, 0); });
        var clear = function () { delete pending[key]; busyNote(false); };
        chain = p.then(clear, clear);
        pending[key] = p;
        return p;
      }
    };
  }

  // ------------------------------------------------------------------ demo mode
  var KEY = 'scratchQuestDemo.v6';
  var mem = null;
  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { mem = null; }
    if (!mem || !mem.classes) mem = seed();
    return mem;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* private mode: keep in memory */ } }

  var store = {
    getClasses: function () { return load().classes; },
    saveClass: function (c) { var d = load(); var i = d.classes.findIndex(function (k) { return k.id === c.id; }); if (i >= 0) d.classes[i] = c; else d.classes.push(c); save(); },
    getStudents: function () { return load().students; },
    getStudent: function (email) { return load().students.filter(function (s) { return s.email === email; })[0] || null; },
    saveStudent: function (s) { var d = load(); var i = d.students.findIndex(function (k) { return k.email === s.email; }); if (i >= 0) d.students[i] = s; else d.students.push(s); save(); },
    deleteClass: function (id) { var d = load(); d.classes = d.classes.filter(function (c) { return c.id !== id; }); save(); },
    deleteStudent: function (email) { var d = load(); d.students = d.students.filter(function (s) { return s.email !== email; }); save(); },
    getSettings: function () { return load().settings || {}; },
    saveSettings: function (o) { load().settings = o; save(); },
    bugAll: function () { return load().bugs || []; },
    bugAdd: function (b) { var d = load(); d.bugs = d.bugs || []; d.bugs.push(b); save(); },
    bugSave: function (b) { var d = load(); d.bugs = (d.bugs || []).map(function (x) { return x.id === b.id ? b : x; }); save(); },
    bugDelete: function (id) { var d = load(); d.bugs = (d.bugs || []).filter(function (x) { return x.id !== id; }); save(); },
    helpAll: function () { return load().help || {}; },
    helpPut: function (id, o) { var d = load(); d.help = d.help || {}; if (o) d.help[id] = o; else delete d.help[id]; save(); }
  };

  function seed() {
    var R = SQ_RULES;
    var d = { classes: [], students: [], settings: { videos: {} }, role: 'student' };
    var cls = { id: 'demo1', name: 'Period 3 · Demo Class', code: 'DEMO1', teacher: 'teacher@demo', assess: 'off', assessV: 2, openThrough: 14,
      requireApproval: true, requireLink: false, showLeaderboard: false, classGoal: 25000, archived: false,
      arcade: { mode: 'free', closes: Date.now() + 8 * 3600e3, passMin: 5, ticketPrice: 100, questsPerTicket: 2, season: 1 } };
    d.classes.push(cls, { id: 'demo2', name: 'Period 5 · Demo Class', code: 'PIXEL', teacher: 'teacher@demo', assess: 'off', assessV: 2, openThrough: 7,
      requireApproval: true, requireLink: false, showLeaderboard: true, classGoal: 15000, archived: false });
    var names = ['Ava', 'Liam', 'Maya', 'Noah', 'Zoe', 'Ethan', 'Priya', 'Lucas', 'Chloe', 'Mateo', 'Isla', 'Owen', 'Sofia', 'Jayden'];
    var paths = [
      ['t1', 't2', 't3', 't4', 't5', 'g1', 'g2', 'm1', 'm2', 'g3'],
      ['t1', 't2', 't3', 't4', 't5', 's1', 's2', 'm1'],
      ['t1', 't2', 't3', 't4', 't5', 'a1', 'a2', 'm1', 'm2', 's3', 's4'],
      ['t1', 't2', 't3', 't4', 't5', 'g1'],
      ['t1', 't2', 't3'],
      ['t1', 't2', 't3', 't4', 't5', 's1'],
      ['t1', 't2', 't3', 't4', 't5', 'a1', 'a2'],
      ['t1', 't2', 't3', 't4', 't5', 'g1', 'g2', 'm1', 'm2', 'a3', 'a4', 'f1'],
      ['t1', 't2'],
      ['t1', 't2', 't3', 't4', 't5', 'g1', 'g2'],
      ['t1', 't2', 't3', 't4', 't5', 's1', 's2', 'm1', 'm2'],
      ['t1', 't2', 't3', 't4', 't5'],
      ['t1', 't2', 't3', 't4', 't5', 'a1'],
      ['t1', 't2', 't3', 't4', 't5', 'g1', 'g2', 'm1']
    ];
    var t = Date.now() - 1000 * 60 * 60 * 24 * 20;
    names.forEach(function (n, i) {
      var st = R.newState();
      st.avatar = SQ_AVATAR.randomAvatar(i * 7919 + 13);
      st.avatarSet = i % 3 !== 0;
      var path = paths[i];
      path.forEach(function (id, j) {
        var L = SQ_LESSONS[id], ns = R.nodeState(st, id);
        var last = j === path.length - 1;
        var full = !last || i % 2 === 0;
        ns.steps = L.steps.map(function (_, k) { return full || k < 2; });
        if (full) {
          ns.quiz = { 0: { tries: 1, correct: true, firstTry: (i + j) % 3 !== 0 }, 1: { tries: 2, correct: true, firstTry: false } };
          ns.challenge = (i + j) % 2 === 0;
          ns.link = 'https://scratch.mit.edu/projects/' + (900000000 + i * 1000 + j);
          ns.reflection = ['The loops were tricky at first but I figured it out!', 'I am proud of my animation.', 'I added an extra sound effect.'][(i + j) % 3];
          ns.status = last && i % 4 === 0 ? 'submitted' : 'done';
          ns.submittedAt = ns.doneAt = t + (j * 2 + i % 3) * 86400000;
        }
        ns.touched = t + (j * 2 + i % 3) * 86400000;
      });
      if (i % 5 !== 4) { var sc = [1840, 960, 2310, 420, 0, 1290, 680, 3050, 150, 1500, 770, 0, 1120, 530][i]; if (sc) { var ks = [2140, 0, 2890, 1320, 0, 1760, 980, 3310, 0, 2450, 1510, 0, 0, 0][i], kid = ['starter', 'starter', 'bolt', 'starter', 'starter', 'drifter', 'starter', 'rocket', 'starter', 'bolt'][i] || 'starter', own = { starter: {} }; own[kid] = {};
          st.arcade = { spent: 0, inv: {}, bought: 0, used: 1, until: 0, best: sc, season: 1, allBest: sc, plays: 3, run: null, kart: { owned: own, active: kid, best: ks, season: 1, allBest: ks, plays: ks ? 2 : 0 } }; } }
      if (i === 2) st.awards.push({ id: 'helper', note: 'Helped Owen fix his loop.', at: t });
      if (i === 7) st.awards.push({ id: 'creative', note: 'Amazing paint app idea!', at: t });
      var email = n.toLowerCase() + '@demo.school';
      var s = { email: email, name: n, classId: i < 11 ? 'demo1' : 'demo2', state: st, joined: t };
      var p = R.profile(st);
      s.xp = p.xp; s.level = p.level; s.doneCount = p.doneCount; s.current = p.current; s.updated = Date.now() - i * 3600000 * 9;
      s.seen = { level: p.level, badges: p.badges.slice(), done: Object.keys(p.done) };
      var lastDone = path.filter(function (id) { return p.done[id]; }).slice(-1)[0];
      s.wins = [];
      if (lastDone) s.wins.push({ t: Date.now() - (i * 7 + 3) * 60000, kind: 'quest', ref: lastDone });
      if (i % 3 === 0 && p.badges.length) s.wins.push({ t: Date.now() - (i * 5 + 1) * 60000, kind: 'badge', ref: p.badges[p.badges.length - 1] });
      if (i % 4 === 1) s.wins.push({ t: Date.now() - (i * 4 + 2) * 60000, kind: 'level', ref: p.level });
      d.students.push(s);
    });
    return d;
  }

  var service = SQ_SERVICE(store);
  // A pretend Google Classroom for the demo
  var DEMO_CW = {};
  var fakeClassroom = {
    listCourses: function () {
      return [{ id: 'gc101', name: '6th Grade Computer Science', section: 'Period 1', link: 'https://classroom.google.com/' },
        { id: 'gc102', name: '6th Grade Computer Science', section: 'Period 6', link: 'https://classroom.google.com/' }];
    },
    listStudents: function (courseId) {
      var names = courseId === 'gc101' ? [['Amelia', 'Ortiz'], ['Ben', 'Walsh'], ['Carmen', 'Diaz'], ['Dev', 'Patel'], ['Elena', 'Rossi'], ['Finn', 'Murphy']]
        : [['Grace', 'Nguyen'], ['Hugo', 'Silva'], ['Iris', 'Cohen']];
      return names.map(function (n) { var email = (n[0] + '.' + n[1]).toLowerCase() + '@demo.school'; return { email: email, userId: 'u-' + email, given: n[0], family: n[1] }; });
    },
    ensureTopic: function () { return 'topic1'; },
    createCourseWork: function (courseId, cw) { var id = 'cw' + Math.floor(Math.random() * 1e6); DEMO_CW[id] = { title: cw.title, maxPoints: cw.maxPoints || 0, state: cw.state, subs: {}, video: (cw.materials || []).some(function (m) { return !!m.youtubeVideo; }) }; return { id: id, link: 'https://classroom.google.com/' }; },
    // pretend grades: every rostered student has a submission on every posted assignment
    getCourseWork: function (courseId, id) { var w = DEMO_CW[id]; if (w === null) return null; w = w || { maxPoints: 10, state: 'PUBLISHED' }; return { maxPoints: w.maxPoints, state: w.state, due: w.due || '', video: w.video }; },
    listSubmissions: function (courseId, id) {
      var w = DEMO_CW[id] = DEMO_CW[id] || { maxPoints: 10, state: 'PUBLISHED', subs: {} };
      return fakeClassroom.listStudents(courseId).map(function (p) { var s = w.subs[p.userId] || {}; return { id: 's-' + p.userId, userId: p.userId, state: s.state || 'CREATED', assignedGrade: s.grade }; });
    },
    courseInfo: function () { return { state: 'ACTIVE', name: 'Demo' }; },
    listCourseWork: function () { return Object.keys(DEMO_CW).filter(function (k) { return DEMO_CW[k]; }).map(function (k) { return { id: k, title: DEMO_CW[k].title || 'Quest', link: 'https://classroom.google.com/', cat: '' }; }); },
    gradeCategories: function () { return [{ id: 'cat1', name: 'Classwork' }]; },
    sendMail: function () { }, mailLeft: function () { return 100; }, // the demo sends no email
    patchCourseWork: function (courseId, id, body, mask) {
      var w = DEMO_CW[id]; if (!w) throw new Error('GONE: this assignment was deleted in Classroom');
      if (mask.indexOf('maxPoints') >= 0) w.maxPoints = body.maxPoints;
      if (mask.indexOf('title') >= 0) w.title = body.title;
      if (mask.indexOf('dueDate') >= 0) { var dd = body.dueDate; w.due = dd ? new Date(Date.UTC(dd.year, dd.month - 1, dd.day, body.dueTime.hours, body.dueTime.minutes)).toLocaleDateString('en-CA') : ''; }
    },
    deleteCourseWork: function (courseId, id) { DEMO_CW[id] = null; },
    setDue: function (courseId, id, due) { var w = DEMO_CW[id]; if (w) w.due = due ? due.dueDate.year + '-' + ('0' + due.dueDate.month).slice(-2) + '-' + ('0' + due.dueDate.day).slice(-2) : ''; },
    setGrade: function (courseId, id, subId, grade) { var w = DEMO_CW[id]; (w.subs[subId.slice(2)] = w.subs[subId.slice(2)] || {}).grade = grade; },
    returnSubmission: function (courseId, id, subId) { var w = DEMO_CW[id]; (w.subs[subId.slice(2)] = w.subs[subId.slice(2)] || {}).state = 'RETURNED'; },
    appUrl: function () { return String(location.href).split('#')[0].split('?')[0]; }
  };
  var classroom = SQ_CLASSROOM(store, fakeClassroom);
  var USERS = {
    student: { email: 'you@demo.school', name: 'You', isTeacher: false },
    teacher: { email: 'teacher@demo', name: 'Teacher', isTeacher: true }
  };

  return {
    demo: true,
    deepLink: function (cb) { var m = String(location.search).match(/[?&]quest=([a-z0-9]+)/); cb(m ? m[1] : null); },
    role: function () { return load().role || 'student'; },
    setRole: function (r) { load().role = r; save(); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) { } mem = null; },
    call: function (action, args) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try {
            var user = USERS[load().role || 'student'];
            var h = /^classroom/.test(action) ? classroom : service;
            if (h === classroom && !user.isTeacher) throw new Error('Teachers only.');
            if (typeof h[action] !== 'function') throw new Error('Unknown action: ' + action);
            var out = h[action](user, JSON.parse(JSON.stringify(args || {})));
            resolve(JSON.parse(JSON.stringify(out)));
          } catch (e) { reject(e); }
        }, 60);
      });
    }
  };
})();
