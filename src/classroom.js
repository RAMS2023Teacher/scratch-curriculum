/* Scratch Quest — Google Classroom integration (teacher-only).
 * Shared logic: runs in Apps Script (with the real Classroom API adapter in apps-script/Code.gs)
 * and in the browser demo (with a pretend Classroom). Plain JS, no modules.
 *
 * Privacy by design:
 *  - Rosters are READ-ONLY. We never change anything in Classroom except creating assignments.
 *  - We store only a student's school email and first name + last initial. No photos, no full names, no user IDs.
 *  - Every action here requires a teacher account.
 *
 * gc adapter interface:
 *   listCourses() -> [{ id, name, section, link }]
 *   listStudents(courseId) -> [{ email, given, family }]
 *   ensureTopic(courseId, name) -> topicId
 *   createCourseWork(courseId, cw) -> { id, link }
 *   appUrl() -> the web app URL ('' if unknown)
 */
function SQ_CLASSROOM(store, gc) {
  var R = SQ_RULES, A = SQ_AVATAR;
  function err(m) { throw new Error(m); }
  function requireTeacher(user) { if (!user || !user.isTeacher) err('Teachers only.'); }
  function now() { return Date.now(); }
  function clean(s, max) { return String(s == null ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function findClass(id) { return store.getClasses().filter(function (c) { return c.id === id; })[0] || null; }

  // Classroom actions talk to Google for many seconds, so they run outside the line students save in.
  // When they finish, only the Classroom fields are written, onto a fresh copy of the class.
  var GC_FIELDS = ['posted', 'topicId', 'topicName', 'gcTopic', 'gcUnit', 'gcWord', 'gcPoints', 'gcPointsProject', 'gcPublish', 'gcForks', 'mailAt'];
  function commit(cls) {
    var put = function (fresh) { GC_FIELDS.forEach(function (k) { if (cls[k] === undefined) delete fresh[k]; else fresh[k] = cls[k]; }); };
    if (store.changeClass) store.changeClass(cls.id, put); else store.saveClass(cls);
  }
  // A due date for Classroom: 11:59 PM in the script's time zone (Classroom wants UTC parts),
  // never in the past. Returns null for no date; throws a clear message for a bad or past date.
  function isoToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dueParts(x) {
    x = String(x || '');
    if (!x) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) err('That date doesn’t look right.');
    // Classroom refuses a date before today, so a past date is kept in Scratch Quest only (past: true):
    // students still see it and it still counts as past due here; the Classroom assignment has no date.
    if (x < isoToday()) return { text: x, past: true };
    var d = x.split('-').map(Number), at = new Date(d[0], d[1] - 1, d[2], 23, 59);
    return { text: x, dueDate: { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate() }, dueTime: { hours: at.getUTCHours(), minutes: at.getUTCMinutes() } };
  }
  // Why Google refuses everything for this class: the linked Classroom class is archived, gone, or not yours
  function courseProblem(cls) {
    if (!gc.courseInfo) return '';
    var c = gc.courseInfo(cls.courseId);
    if (c.state === 'ACTIVE') return '';
    if (c.state === 'ARCHIVED') return 'The Classroom class “' + (c.name || cls.courseName) + '” is archived, so Google won’t take new assignments. Restore it in Classroom (Archived classes → Restore), or unlink this class and link it to the right Classroom class.';
    if (c.state === 'PROVISIONED' || c.state === 'DECLINED') return 'The Classroom class “' + (c.name || cls.courseName) + '” has not been accepted yet. Open Classroom and accept it, then post again.';
    if (c.state === 'UNREACHABLE') return 'Scratch Quest can’t open the Classroom class linked to “' + cls.name + '” (it may have been deleted, or you are no longer a teacher in it). Unlink this class and link it again. Google said: ' + (c.error || 'no details');
    return 'The Classroom class “' + (c.name || cls.courseName) + '” is ' + String(c.state).toLowerCase() + ', so Google won’t take assignments.';
  }
  // Google's refusals, in words a teacher can act on
  function gcFail(e, what) {
    var m = String(e && e.message || e);
    if (/^OUTSIDE/.test(m)) return what + ': Google won’t let Scratch Quest change this one because it wasn’t posted from Scratch Quest. Change it in Classroom.';
    if (/^GONE/.test(m)) return what + ': it was deleted in Classroom. Tick it and post it again.';
    if (/^REFUSED/.test(m)) return what + ': Google refused the change (“Precondition check failed”). This happens when a due date is in the past or Classroom has locked that field. Pick a later date, or use Replace to post a fresh copy.';
    if (/precondition/i.test(m)) return what + ': Google refused it (“Precondition check failed”). Check that the Classroom class is not archived and the due date is not in the past.';
    return what + ': ' + m.replace(/^Google Classroom error: /, '').slice(0, 160);
  }
  // A class's posting defaults, so the form is filled in the same way next time
  function saveDefaults(cls, a) {
    var c = function (x, max) { return String(x == null ? '' : x).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); };
    if (a.topic !== undefined && c(a.topic, 80)) {
      if (cls.topicId && cls.topicName === undefined) cls.topicName = cls.gcTopic; // remember which topic topicId is
      cls.gcTopic = c(a.topic, 80);
    }
    if (a.unit !== undefined) cls.gcUnit = c(a.unit, 6);
    if (a.word !== undefined) cls.gcWord = c(a.word, 20);
    if (a.lessonPoints !== undefined) cls.gcPoints = a.lessonPoints === '' ? '' : Math.max(0, Math.min(1000, Math.round(Number(a.lessonPoints) || 0)));
    if (a.projectPoints !== undefined) cls.gcPointsProject = a.projectPoints === '' ? '' : Math.max(0, Math.min(1000, Math.round(Number(a.projectPoints) || 0)));
    if (a.points !== undefined && a.lessonPoints === undefined) cls.gcPoints = a.points === '' ? '' : Math.max(0, Math.min(1000, Math.round(Number(a.points) || 0)));
    if (a.publish !== undefined) cls.gcPublish = !!a.publish;
    if (a.forks !== undefined) cls.gcForks = !!a.forks;
  }
  // Take students out of a class without deleting their progress
  function takeOut(list, classId, at) {
    var out = list.map(function (s) {
      s.left = { classId: classId, at: at || now() }; s.classId = '';
      store.saveStudent(s);
      return { email: s.email, name: s.name };
    });
    if (store.cachePut) store.cachePut('cv:' + classId, null, 1);
    return out;
  }
  // "Maya Lopez" -> "Maya L." (or "Maya" with nameStyle 'first')
  function displayName(given, family, style) {
    var g = clean(given, 20) || 'Student';
    if (style === 'first') return g;
    var f = clean(family, 20);
    return f ? g + ' ' + f.charAt(0).toUpperCase() + '.' : g;
  }
  function makeCode() {
    var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', taken = {}, code;
    store.getClasses().forEach(function (c) { taken[c.code] = true; });
    do { code = ''; for (var i = 0; i < 5; i++) code += abc.charAt(Math.floor(Math.random() * abc.length)); } while (taken[code]);
    return code;
  }
  function tierTitle(t) {
    var nodes = R.NODES.filter(function (n) { return n.tier === t; });
    if (nodes.length === 1) return SQ_LESSONS[nodes[0].id].title;
    return 'Choose your path: ' + nodes.map(function (n) { return R.BRANCHES[n.branch].name.replace(/ II$/, ''); }).join(', ');
  }
  // A fork is the run of quests where students pick a road (Quests 6-7 and 10-11). Posted as ONE assignment,
  // it is kept under each of its quest numbers: the same Classroom id, this quest's share of the points
  // in `points`, the whole assignment's points in `total`, and the quest numbers in `fork`.
  var FORKS = (function () {
    var out = [], run = null;
    for (var t = 1; t <= R.MAX_TIER + 1; t++) {
      var many = R.NODES.filter(function (n) { return n.tier === t; }).length > 1;
      if (many) { if (!run) out.push(run = []); run.push(t); } else run = null;
    }
    return out;
  })();
  function forkOf(t) { return FORKS.filter(function (f) { return f.indexOf(Number(t)) >= 0; })[0] || null; }
  function span(f) { return f[0] + '–' + f[f.length - 1]; }
  function qName(t, p) { return 'Quest' + (p && p.fork ? 's ' + span(p.fork) : ' ' + t); }
  function slotTitle(t, p) { return p && p.fork ? tierTitle(p.fork[0]) + ' (' + p.fork.length + ' quests)' : tierTitle(t); }
  // every quest number that shares this posted assignment
  function mates(cls, t) { var p = (cls.posted || {})[t]; return p && p.fork ? p.fork.filter(function (x) { return cls.posted[x] && cls.posted[x].id === p.id; }) : [Number(t)]; }
  // one entry per Classroom assignment (a fork's first quest number stands for it)
  function slots(cls, tiers) {
    var seen = {};
    return tiers.map(Number).sort(function (a, b) { return a - b; }).filter(function (t) { var p = (cls.posted || {})[t]; if (!p || !p.id || seen[p.id]) return false; seen[p.id] = 1; return true; })
      .map(function (t) { return mates(cls, t)[0]; });
  }
  function half(x) { return Math.round(x * 2) / 2; }
  function catFind(courseId, want) { return gc.gradeCategories(courseId).filter(function (c) { return c.name.toLowerCase() === want.toLowerCase(); })[0] || null; }
  function catScan(cls, want) {
    want = clean(want, 60) || 'Classwork';
    var ids = {}; Object.keys(cls.posted || {}).forEach(function (t) { ids[cls.posted[t].id] = 1; });
    var mine = gc.listCourseWork(cls.courseId).filter(function (w) { return ids[w.id]; });
    return { want: want, mine: mine, off: mine.filter(function (w) { return String(w.cat || '').toLowerCase() !== want.toLowerCase(); }) };
  }
  // The YouTube video that goes on a quest's Classroom assignment (students can watch YouTube there even when
  // the school blocks it elsewhere): the teacher's own YouTube link, else the suggested one. '' = none.
  function ytFor(id) {
    var sv = ((store.getSettings() || {}).videos || {})[id], m;
    if (sv === '') return '';
    if (sv) return (m = String(sv).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/)) ? m[1] : '';
    return SQ_VIDEO_DEFAULTS[id] || '';
  }
  function questUrl(id) {
    var base = gc.appUrl() || '';
    return base ? base + (base.indexOf('?') >= 0 ? '&' : '?') + 'quest=' + id : '';
  }

  var api = {
    tierTitle: tierTitle,

    classroomCourses: function (user) {
      requireTeacher(user);
      var linked = {};
      store.getClasses().forEach(function (c) { if (c.courseId) linked[c.courseId] = c.id; });
      return { courses: gc.listCourses().map(function (c) { return { id: c.id, name: c.name, section: c.section || '', link: c.link || '', linkedClassId: linked[c.id] || null }; }) };
    },

    // Create (or link) a Scratch Quest class for a Classroom course, then copy in the roster.
    classroomImport: function (user, args) {
      requireTeacher(user);
      var course = gc.listCourses().filter(function (c) { return c.id === String(args.courseId); })[0];
      if (!course) err('That Classroom class was not found. Are you a teacher in it?');
      var style = args.nameStyle === 'first' ? 'first' : 'initial';
      var cls = store.getClasses().filter(function (c) { return c.courseId === course.id; })[0] || (args.classId ? findClass(args.classId) : null);
      if (!cls) {
        cls = { id: 'c' + now().toString(36) + Math.floor(Math.random() * 1000), name: clean(course.name + (course.section ? ' · ' + course.section : ''), 40),
          code: makeCode(), teacher: user.email, created: now(), openThrough: R.MAX_TIER, requireApproval: true, requireLink: false, showLeaderboard: false, classGoal: 25000, archived: false };
      }
      if (cls.courseId && cls.courseId !== course.id) { delete cls.posted; delete cls.topicId; delete cls.topicName; }
      cls.courseId = course.id; cls.courseName = clean(course.name, 60); cls.courseLink = course.link || ''; cls.nameStyle = style;
      cls.syncedAt = now();
      store.saveClass(cls);

      var roster = gc.listStudents(course.id);
      var added = 0, moved = 0, kept = 0, back = 0, seen = {};
      roster.forEach(function (p) {
        var email = String(p.email || '').toLowerCase();
        if (!email) return;
        seen[email] = true;
        var st = store.getStudent(email);
        if (!st) {
          st = { email: email, name: displayName(p.given, p.family, style), classId: cls.id, state: R.newState(), joined: now(), fromClassroom: true };
          st.state.avatar = A.randomAvatar();
          added++;
        } else {
          if (st.left && st.left.classId === cls.id && st.classId !== cls.id) back++;
          else if (st.classId !== cls.id) moved++; else kept++;
          st.classId = cls.id; delete st.left;
          if (st.fromClassroom || args.renameExisting) st.name = displayName(p.given, p.family, style);
        }
        var prof = R.profile(st.state);
        st.xp = prof.xp; st.level = prof.level; st.doneCount = prof.doneCount; st.current = prof.current; st.updated = st.updated || now();
        store.saveStudent(st);
      });
      // Students in this class who are no longer on the Classroom roster are taken out of the class.
      // Their progress is kept (not deleted): if they come back on the roster, or the teacher taps Undo,
      // they return with everything they earned.
      var missingEmails = roster.filter(function (p) { return !p.email; }).length;
      var gone = store.getStudents().filter(function (s) { return s.classId === cls.id && !s.isTeacher && !seen[s.email]; });
      // Safety: never empty a class because Google sent back a short or blank roster
      var hold = '';
      if (gone.length && missingEmails) hold = 'Some students in Classroom have no email showing, so Scratch Quest cannot tell who left.';
      else if (gone.length && !roster.length) hold = 'Google Classroom sent back an empty roster.';
      var removed = [];
      if (gone.length && (!hold || args.removeAnyway)) { removed = takeOut(gone, cls.id, cls.syncedAt); hold = ''; }
      return { classId: cls.id, added: added, moved: moved, kept: kept, back: back, total: roster.length, missingEmails: missingEmails,
        removed: removed, held: hold ? gone.map(function (s) { return { email: s.email, name: s.name }; }) : [], holdWhy: hold };
    },

    // Change the due date of a quest that is already posted (an empty date removes it)
    classroomSetDue: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var p = (cls.posted || {})[args.tier];
      if (!p) err('Post this quest first.');
      var x = String(args.due || ''), due = dueParts(x);
      try { gc.patchCourseWork(cls.courseId, p.id, due && !due.past ? { dueDate: due.dueDate, dueTime: due.dueTime } : {}, ['dueDate', 'dueTime']); }
      catch (e) {
        if (/^GONE/.test(e.message)) { mates(cls, args.tier).forEach(function (m) { delete cls.posted[m]; }); commit(cls); }
        err(gcFail(e, 'Quest ' + args.tier).replace(/^Quest \d+: /, ''));
      }
      mates(cls, args.tier).forEach(function (m) { cls.posted[m].due = x; cls.posted[m].dueApp = !!(due && due.past); });
      commit(cls);
      return { tier: Number(args.tier), due: x, appOnly: !!(due && due.past), posted: cls.posted };
    },

    // Change assignments already posted: rename them with the current label and unit number, file them under
    // the current topic (unit title), and set points and due dates. Each quest is done on its own, so one
    // refusal never stops the rest; every problem comes back as a sentence.
    classroomUpdate: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      saveDefaults(cls, { topic: args.topic, unit: args.unit, word: args.word }); // (per-quest points here are not the class defaults)
      var word = cls.gcWord === undefined ? 'Quest' : cls.gcWord, unit = cls.gcUnit || '';
      var label = function (t) { return (word ? word + ' ' : '') + (unit ? unit + '.' : '') + t; };
      var topicId = '';
      if (args.moveTopic) {
        var topic = cls.gcTopic || 'Scratch Quest';
        if (!cls.topicId || (cls.topicName === undefined ? cls.gcTopic : cls.topicName) !== topic) { cls.topicId = gc.ensureTopic(cls.courseId, topic); }
        cls.topicName = topic; topicId = cls.topicId;
      }
      var out = { updated: [], failed: [] };
      var asked = (args.tiers || []).map(Number);
      asked.filter(function (t) { return !(cls.posted || {})[t]; }).forEach(function (t) { out.failed.push('Quest ' + t + ': not posted yet.'); });
      slots(cls, asked).forEach(function (t) {
        var p = cls.posted[t], ms = mates(cls, t), Q = qName(t, p);
        var body = {}, mask = [], keep = {}, share = null;
        if (args.rename) { body.title = label(p.fork ? span(p.fork) : t) + ': ' + slotTitle(t, p); mask.push('title'); }
        if (topicId) { body.topicId = topicId; mask.push('topicId'); }
        // a fork's points are its quests' points added up
        var given = ms.filter(function (m) { return args.points && args.points[m] !== undefined && args.points[m] !== ''; });
        if (given.length) {
          share = {};
          ms.forEach(function (m) { share[m] = given.indexOf(m) >= 0 ? Math.round(Number(args.points[m])) : (cls.posted[m].points || 0); });
          var pts = ms.reduce(function (n, m) { return n + share[m]; }, 0);
          if (ms.some(function (m) { return !(share[m] >= (p.fork ? 0 : 1)); }) || !(pts >= 1 && pts <= 1000)) { out.failed.push(Q + ': points must be 1 to 1000.'); return; }
          body.maxPoints = pts; mask.push('maxPoints');
        }
        var dts = ms.filter(function (m) { return args.dues && args.dues[m] !== undefined; });
        if (dts.length) {
          var due, dv = dts.map(function (m) { return args.dues[m]; }).sort().pop();
          try { due = dueParts(dv); } catch (e) { out.failed.push(Q + ': ' + e.message); return; }
          if (due && !due.past) { body.dueDate = due.dueDate; body.dueTime = due.dueTime; }
          mask.push('dueDate', 'dueTime'); keep.due = due ? due.text : ''; keep.dueApp = !!(due && due.past);
        }
        if (!mask.length) { out.failed.push(Q + ': nothing to change.'); return; }
        try {
          gc.patchCourseWork(cls.courseId, p.id, body, mask);
          ms.forEach(function (m) {
            var e = cls.posted[m];
            for (var k in keep) e[k] = keep[k];
            if (body.title) e.title = body.title;
            if (share) { e.points = share[m]; if (e.fork) e.total = body.maxPoints; }
            out.updated.push(m);
          });
        } catch (e) {
          if (/^GONE/.test(e.message)) ms.forEach(function (m) { delete cls.posted[m]; });
          out.failed.push(gcFail(e, Q));
        }
      });
      commit(cls);
      return { updated: out.updated, failed: out.failed, posted: cls.posted };
    },
    // Override: delete the posted assignment in Classroom and post a fresh one with today's settings.
    // (Anything students turned in on the old one in Classroom, and grades sent to it, go with it.)
    classroomReplace: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var t = Number(args.tier), p = (cls.posted || {})[t];
      if (!p) err('Quest ' + t + ' is not posted yet.');
      try { gc.deleteCourseWork(cls.courseId, p.id); }
      catch (e) { err(gcFail(e, 'Quest ' + t).replace('Change it in Classroom.', 'Delete it in Classroom, then post it again here.')); }
      var ms = mates(cls, t);
      ms.forEach(function (m) { delete cls.posted[m]; });
      // "one grade for the fork": the other quests of the fork that were posted one by one go too
      if (args.merge && forkOf(t)) forkOf(t).forEach(function (m) {
        var q = cls.posted[m];
        if (!q || q.fork) return;
        try { gc.deleteCourseWork(cls.courseId, q.id); delete cls.posted[m]; } catch (e) { if (/^GONE/.test(e.message)) delete cls.posted[m]; }
      });
      commit(cls);
      var a = {}; for (var k in args) a[k] = args[k];
      a.tiers = args.merge && forkOf(t) ? forkOf(t) : ms; a.repost = true;
      if (args.merge) a.forks = true;
      return api.classroomPost(user, a);
    },

    // Look at each posted assignment in Classroom: forget the ones deleted there (so they can be posted again),
    // and pick up changes made in Classroom (published, points, due date)
    classroomCheck: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var gone = [], changed = 0;
      slots(cls, Object.keys(cls.posted || {})).forEach(function (t) {
        var p = cls.posted[t], ms = mates(cls, t), w = gc.getCourseWork(cls.courseId, p.id);
        if (!w) { ms.forEach(function (m) { gone.push(m); delete cls.posted[m]; }); return; }
        var was = p.fork ? (p.total || 0) : (p.points || 0), pts = w.maxPoints || 0;
        var wd = w.due || (p.dueApp ? p.due : '');
        if (w.state !== p.state || pts !== was || wd !== (p.due || '')) changed++;
        ms.forEach(function (m) {
          var e = cls.posted[m];
          e.state = w.state; e.due = wd; if (w.due) e.dueApp = false;
          if (w.video !== undefined) e.vid = !!w.video; // a video you attached in Classroom yourself counts
          if (e.fork) { if (pts !== was) e.points = was ? half(e.points / was * pts) : half(pts / ms.length); e.total = pts; } else e.points = pts;
          if (w.link) e.link = w.link;
        });
      });
      commit(cls);
      return { gone: gone, changed: changed, posted: cls.posted };
    },

    // Remember this class's posting choices (topic, unit number, label, points, publish) as they are typed
    classroomPrefs: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls) err('Class not found.');
      saveDefaults(cls, args);
      commit(cls);
      return { ok: true };
    },

    // Send grades to Google Classroom: for every quest Scratch Quest posted as a Classroom assignment,
    // a student whose quest is approved (done) gets the assignment's full points on their own submission.
    // Students who have not finished, or whose work still waits for review, are left alone, so a grade
    // you typed in Classroom yourself is never wiped. Grades go in as the assigned grade; tick "return"
    // to also return them so students can see them.
    classroomGrades: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var posted = cls.posted || {};
      var tiers = slots(cls, args.tiers && args.tiers.length ? args.tiers : Object.keys(posted));
      if (!tiers.length) err('Post a quest to Classroom first. Grades can only go to assignments Scratch Quest posted.');
      var byUser = {};
      gc.listStudents(cls.courseId).forEach(function (p) { if (p.userId && p.email) byUser[p.userId] = String(p.email).toLowerCase(); });
      var mine = {};
      store.getStudents().forEach(function (s) { if (s.classId === cls.id && !s.isTeacher) mine[s.email] = s; });
      var started = now(), out = [], partial = false, dd = new Date(now()), today = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2);
      tiers.forEach(function (t) {
        var row = { tier: t, fork: posted[t].fork || null, title: slotTitle(t, posted[t]), late: 0, graded: 0, returned: 0, same: 0, waiting: 0, notDone: 0, failed: 0, points: 0, note: '' };
        out.push(row);
        if (partial || now() - started > 270e3) { partial = true; row.note = 'Not sent yet: run it again to finish.'; return; }
        var cw = gc.getCourseWork(cls.courseId, posted[t].id);
        if (!cw) { row.note = 'This assignment was deleted in Classroom. Post the quest again, then send grades.'; return; }
        row.points = cw.maxPoints;
        if (!cw.maxPoints) { row.note = 'This assignment has no points in Classroom, so there is no grade to send. Give it points in Classroom first.'; return; }
        if (cw.state === 'DRAFT') { row.note = 'This assignment is still a draft in Classroom. Assign it first.'; return; }
        var nodes = R.NODES.filter(function (n) { return n.tier === t; });
        // a fork: one list of quests for each road. It is finished when EVERY quest on ONE road is approved.
        var roads = null;
        if (posted[t].fork) {
          var fk = mates(cls, t), by = {};
          R.NODES.forEach(function (n) { if (fk.indexOf(n.tier) >= 0) (by[n.branch] = by[n.branch] || []).push(n); });
          roads = Object.keys(by).map(function (b) { return by[b]; });
        }
        var subs = gc.listSubmissions(cls.courseId, posted[t].id);
        for (var i = 0; i < subs.length; i++) {
          if (now() - started > 270e3) { partial = true; row.note = 'Stopped early (Google time limit): run it again to finish.'; break; }
          var sub = subs[i], st = mine[byUser[sub.userId]];
          if (!st) continue;
          var ns = nodes.map(function (n) { return st.state.nodes[n.id]; }).filter(Boolean);
          var done = ns.some(function (x) { return x.status === 'done'; }), grade = null, handed = false;
          if (roads) {
            // the grade is the road's quest scores added up, scaled to the assignment; the better road if two are finished
            done = false;
            roads.forEach(function (rd) {
              var xs = rd.map(function (n) { return st.state.nodes[n.id] || {}; });
              if (xs.every(function (x) { return x.status === 'done' || x.status === 'submitted'; })) handed = true;
              if (!xs.every(function (x) { return x.status === 'done'; })) return;
              var got = 0, of = 0;
              xs.forEach(function (x, k) {
                var mx = (posted[rd[k].tier] || {}).points || 1, g = x.grade;
                of += mx; got += g && g.max > 0 ? g.points / g.max * mx : mx;
              });
              var v = half(got / of * cw.maxPoints);
              if (grade === null || v > grade) grade = v;
              done = true;
            });
          }
          if (!done) {
            if (roads ? handed : ns.some(function (x) { return x.status === 'submitted'; })) { row.waiting++; continue; }
            row.notDone++;
            // past due and not turned in: half credit, unless a grade is already there (never replaces one you typed)
            if (args.late50 && posted[t].due && posted[t].due < today && sub.assignedGrade == null && !sub.draftGrade) {
              try {
                gc.setGrade(cls.courseId, posted[t].id, sub.id, cw.maxPoints / 2); row.late++;
                if (args.returnGrades && sub.state !== 'RETURNED') gc.returnSubmission(cls.courseId, posted[t].id, sub.id);
              } catch (e) { if (/^OUTSIDE/.test(e.message)) break; row.failed++; row.note = String(e.message).slice(0, 160); }
            }
            continue;
          }
          // the score given when approving (scaled if Classroom's points were changed); full points if none was given
          var gr = roads ? null : ns.filter(function (x) { return x.status === 'done'; })[0].grade;
          if (grade === null) grade = gr && gr.max > 0 ? (gr.max === cw.maxPoints ? gr.points : Math.round(gr.points / gr.max * cw.maxPoints * 2) / 2) : cw.maxPoints;
          var needReturn = !!args.returnGrades && sub.state !== 'RETURNED';
          if (sub.assignedGrade === grade && !needReturn) { row.same++; continue; }
          try {
            if (sub.assignedGrade !== grade) { gc.setGrade(cls.courseId, posted[t].id, sub.id, grade); row.graded++; } else row.same++;
            if (needReturn) { gc.returnSubmission(cls.courseId, posted[t].id, sub.id); row.returned++; }
          } catch (e) {
            if (/^OUTSIDE/.test(e.message)) { row.note = 'Google won’t let Scratch Quest grade this assignment because it was not posted from Scratch Quest. Post the quest from here to grade it automatically.'; break; }
            row.failed++; row.note = String(e.message).slice(0, 160);
          }
        }
      });
      return { results: out, partial: partial, returned: !!args.returnGrades };
    },

    // "Undo" after a sync: put the students that sync took out back into the class
    classroomRestore: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls) err('Class not found.');
      var want = {}; (args.emails || []).forEach(function (e) { want[String(e).toLowerCase()] = true; });
      var n = 0;
      store.getStudents().forEach(function (s) {
        if (!want[s.email] || !s.left || s.left.classId !== cls.id || s.classId) return;
        s.classId = cls.id; delete s.left; store.saveStudent(s); n++;
      });
      if (store.cachePut) store.cachePut('cv:' + cls.id, null, 1);
      return { restored: n };
    },

    // Post quests (by tier) to the linked Classroom class as assignments under a "Scratch Quest" topic.
    classroomPost: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var tiers = (args.tiers || []).map(Number).filter(function (t) { return t >= 1 && t <= R.MAX_TIER; });
      if (!tiers.length) err('Pick at least one quest to post.');
      var state = args.publish ? 'PUBLISHED' : 'DRAFT';
      var points = Math.max(0, Math.min(1000, Math.round(Number(args.points) || 0)));
      // each quest can have its own due date (args.dues[tier]); args.due is the date for any left blank
      var dueFor = function (t) { return dueParts((args.dues && args.dues[t]) || args.due); };
      // points per quest: lesson or project points (args.points alone sets every quest, as before)
      var num = function (x) { return x === undefined || x === '' ? null : Math.max(0, Math.min(1000, Math.round(Number(x) || 0))); };
      var lp = num(args.lessonPoints), pp = num(args.projectPoints);
      var tierPoints = function (t) {
        if (lp === null && pp === null && args.points !== undefined) return points;
        return R.tierIsProject(t) ? (pp === null ? (cls.gcPointsProject === undefined ? R.POINTS.project : Number(cls.gcPointsProject) || 0) : pp) : (lp === null ? (cls.gcPoints === undefined || cls.gcPoints === '' ? R.POINTS.lesson : Number(cls.gcPoints) || 0) : lp);
      };
      saveDefaults(cls, args);
      cls.posted = cls.posted || {};
      // The teacher chooses the Classroom topic (unit title) and how lessons are numbered, e.g. "Lesson 2.3: ..."
      var clean = function (x, max) { return String(x == null ? '' : x).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); };
      var topic = clean(args.topic, 80) || cls.gcTopic || 'Scratch Quest';
      var unit = args.unit === undefined ? (cls.gcUnit || '') : clean(args.unit, 6);
      var word = args.word === undefined ? (cls.gcWord === undefined ? 'Quest' : cls.gcWord) : clean(args.word, 20);
      // topicName is the Classroom topic topicId points to (the saved default can change before posting)
      // Look the topic up fresh every time: a saved topic that was deleted in Classroom, or that belongs to a
      // different Classroom class, makes Google refuse every post for this class.
      try { cls.topicId = gc.ensureTopic(cls.courseId, topic); }
      catch (e) { err(courseProblem(cls) || gcFail(e, 'The topic “' + topic + '”')); }
      cls.topicName = topic;
      cls.gcTopic = topic; cls.gcUnit = unit; cls.gcWord = word;
      var label = function (t) { return (word ? word + ' ' : '') + (unit ? unit + '.' : '') + t; };
      var results = [], courseWhy;
      // Grade category (PowerSchool export needs one): Google's API calls this field read-only, so this is a try.
      // The result says how many assignments Google gave the category to and how many it ignored.
      var catId = '', catOut = args.cat ? { want: clean(args.cat, 60), set: 0, ignored: 0, found: false } : null;
      if (catOut) { try { catId = (catFind(cls.courseId, catOut.want) || {}).id || ''; } catch (e) { } catOut.found = !!catId; }
      var useForks = args.forks === undefined ? cls.gcForks !== false : !!args.forks, doneFork = {};
      tiers.sort(function (a, b) { return a - b; }).forEach(function (t) {
        var fk = useForks ? forkOf(t) : null;
        // a fork with a quest already posted on its own stays one assignment per quest (two kinds would grade it twice)
        if (fk && fk.some(function (m) { return cls.posted[m] && !cls.posted[m].fork; })) fk = null;
        if (fk) { if (doneFork[fk[0]]) return; doneFork[fk[0]] = 1; t = fk[0]; }
        var Q = fk ? 'Quests ' + span(fk) : 'Quest ' + t;
        // already posted: post again only if the assignment was deleted in Classroom (or the teacher asked to repost)
        if (cls.posted[t] && !args.repost) {
          var there;
          try { there = gc.getCourseWork(cls.courseId, cls.posted[t].id); }
          catch (e) { results.push({ tier: t, failed: true, error: gcFail(e, Q + ' (checking the old assignment)') }); return; }
          if (there) { results.push({ tier: t, skipped: true, link: cls.posted[t].link }); return; }
          mates(cls, t).forEach(function (m) { delete cls.posted[m]; });
        }
        var nodes = R.NODES.filter(function (n) { return n.tier === t; });
        var fork = nodes.length > 1;
        var desc = fk
          ? 'Choose ONE path and do all ' + fk.length + ' of its quests. You get one grade for the whole path.\n' + nodes.map(function (n) {
              var road = R.NODES.filter(function (x) { return x.branch === n.branch && fk.indexOf(x.tier) >= 0; });
              return '• ' + R.BRANCHES[n.branch].name + ': ' + road.map(function (x) { return SQ_LESSONS[x.id].title; }).join(', then ');
            }).join('\n')
          : fork
          ? 'Choose ONE path and do that quest:\n' + nodes.map(function (n) { var L = SQ_LESSONS[n.id]; return '• ' + R.BRANCHES[n.branch].name + ': ' + L.title + ' (' + L.mission + ')'; }).join('\n')
          : SQ_LESSONS[nodes[0].id].mission;
        desc += fk ? '\n\nOpen the link below to go to your quest map in Scratch Quest. Turn each quest in there when you finish it.'
          : '\n\nOpen the link below to start the quest in Scratch Quest. Turn it in there when you finish. ' +
          (fork ? 'Pick the path you want.' : 'About ' + SQ_LESSONS[nodes[0].id].minutes + ' minutes.');
        var materials = nodes.map(function (n) {
          var url = questUrl(n.id);
          return url ? { link: { url: url, title: (fork ? R.BRANCHES[n.branch].name + ': ' : '') + SQ_LESSONS[n.id].title + ' — Scratch Quest' } } : null;
        }).filter(Boolean);
        // a fork's link opens the student's own quest map, since each student is on a different road
        if (fk) materials = gc.appUrl() ? [{ link: { url: gc.appUrl(), title: 'Scratch Quest' } }] : [];
        var vids = R.NODES.filter(function (n) { return fk ? fk.indexOf(n.tier) >= 0 : n.tier === t; }).map(function (n) { return ytFor(n.id); })
          .filter(function (v, i, all) { return v && all.indexOf(v) === i; });
        vids.forEach(function (v) { materials.push({ youtubeVideo: { id: v } }); });
        if (vids.length) desc += '\n\nThe video' + (vids.length > 1 ? 's for each path are' : ' for this quest is') + ' attached below.';
        var cw = { title: fk ? label(span(fk)) + ': ' + tierTitle(t) + ' (' + fk.length + ' quests)' : label(t) + ': ' + tierTitle(t), description: desc, workType: 'ASSIGNMENT', state: state, topicId: cls.topicId, materials: materials };
        var pts = fk ? fk.reduce(function (n, m) { return n + tierPoints(m); }, 0) : tierPoints(t);
        if (pts) cw.maxPoints = pts;
        if (catId) cw.gradeCategory = { id: catId };
        var due;
        // a fork is due when its last quest is due
        try { due = fk ? dueParts(fk.map(function (m) { return (args.dues && args.dues[m]) || ''; }).sort().pop() || args.due) : dueFor(t); }
        catch (e) { results.push({ tier: t, failed: true, error: Q + ': ' + e.message }); return; }
        if (due && !due.past) { cw.dueDate = due.dueDate; cw.dueTime = due.dueTime; }
        var dApp = !!(due && due.past);
        var made;
        try { made = gc.createCourseWork(cls.courseId, cw); }
        catch (e) { results.push({ tier: t, failed: true, error: courseWhy === undefined ? (courseWhy = courseProblem(cls)) || gcFail(e, Q) : courseWhy || gcFail(e, Q) }); return; }
        if (catId) { if (made.cat === catId) catOut.set++; else catOut.ignored++; }
        if (fk) fk.forEach(function (m) { cls.posted[m] = { id: made.id, link: made.link || '', state: state, at: now(), points: tierPoints(m), total: pts, fork: fk, due: due ? due.text : '', dueApp: dApp, vid: vids.length > 0 }; });
        else cls.posted[t] = { id: made.id, link: made.link || '', state: state, at: now(), points: pts, due: due ? due.text : '', dueApp: dApp, vid: vids.length > 0 };
        results.push({ tier: t, fork: fk, pastDue: dApp, posted: true, link: made.link || '' });
      });
      commit(cls);
      return { results: results, posted: cls.posted, topic: topic, cat: catOut };
    },

    // Grade categories. For one class: every assignment Scratch Quest posted whose category is not the wanted one.
    classroomCats: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var r = catScan(cls, args.want);
      return { want: r.want, total: r.mine.length, off: r.off.map(function (w) { return { title: w.title, link: w.link, now: w.cat }; }) };
    },
    // Try to set them (Google is expected to refuse). Stops at the first refusal: the rest would fail the same way.
    classroomCatTry: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var r = catScan(cls, args.want), cat = catFind(cls.courseId, r.want), n = 0;
      if (!cat) return { set: 0, error: 'This Classroom class has no grade category called “' + r.want + '”. Add it in Classroom (Settings → Grading) first.' };
      for (var i = 0; i < r.off.length; i++) {
        try { gc.patchCourseWork(cls.courseId, r.off[i].id, { gradeCategory: { id: cat.id } }, ['gradeCategory']); n++; }
        catch (e) { return { set: n, error: String(e.message).replace(/^(REFUSED|OUTSIDE|GONE): /, '').slice(0, 300) }; }
      }
      // Google can accept the request and still change nothing: count what really changed
      var left = catScan(cls, r.want).off.length;
      return { set: r.off.length - left, error: left ? 'Google accepted the request but did not change the category on ' + left + ' assignment' + (left === 1 ? '' : 's') + '.' : '' };
    },

    // Email students whose quests are past due and not turned in. One class per call, only when the teacher
    // presses the button (never on a timer). Each student gets their own email listing only their own quests.
    // preview: true sends nothing and returns who would get one.
    classroomMail: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls) err('Class not found.');
      var today = isoToday(), posted = cls.posted || {}, list = [];
      store.getStudents().forEach(function (s) {
        if (s.classId !== cls.id || s.isTeacher) return;
        var late = [];
        for (var t = 1; t <= R.MAX_TIER; t++) {
          var due = (posted[t] || {}).due;
          if (!due || due >= today) continue;
          // on a fork: the quest of the path this student is on
          var best = null, bs = -1;
          R.NODES.forEach(function (n) { if (n.tier !== t) return; var x = s.state.nodes[n.id], k = !x ? 0 : x.status === 'done' || x.status === 'submitted' ? 2 : 1; if (k > bs) { bs = k; best = n; } });
          if (bs < 2) late.push({ t: t, title: bs ? SQ_LESSONS[best.id].title : tierTitle(t), due: due });
        }
        if (late.length) list.push({ email: s.email, name: s.name, late: late });
      });
      var out = { classId: cls.id, name: cls.name, students: list.map(function (x) { return { name: x.name, n: x.late.length }; }), sent: 0, failed: 0, lastAt: cls.mailAt || 0, note: '' };
      if (args.preview || !list.length) return out;
      var left = gc.mailLeft();
      if (left < list.length) { out.note = 'Google lets this account send only ' + left + ' more email' + (left === 1 ? '' : 's') + ' today, and this class needs ' + list.length + '. Nothing was sent. Try again tomorrow.'; return out; }
      var note = String(args.note == null ? '' : args.note).replace(/[<>]/g, '').trim().slice(0, 500), url = gc.appUrl(), word = cls.gcWord === undefined ? 'Quest' : cls.gcWord || 'Quest';
      var day = function (x) { var d = x.split('-').map(Number); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d[1] - 1] + ' ' + d[2]; };
      list.forEach(function (x) {
        var n = x.late.length, body = 'Hi ' + String(x.name).split(' ')[0] + ',\n\nYou have ' + n + ' Scratch Quest ' + (n === 1 ? 'quest' : 'quests') + ' past due in ' + cls.name + ':\n\n' +
          x.late.map(function (q) { return '  • ' + word + ' ' + q.t + ': ' + q.title + ' (was due ' + day(q.due) + ')'; }).join('\n') +
          '\n\nFinish ' + (n === 1 ? 'it' : 'them') + ' and press "Turn it in" in Scratch Quest' + (url ? ':\n' + url : '.') + '\n\nIf you already showed your teacher, or you are stuck, just reply to this email or ask in class.' + (note ? '\n\nFrom your teacher: ' + note : '');
        try { gc.sendMail(x.email, 'Scratch Quest: ' + n + ' ' + (n === 1 ? 'quest is' : 'quests are') + ' past due', body); out.sent++; }
        catch (e) { out.failed++; out.note = String(e && e.message || e).slice(0, 200); }
      });
      if (out.sent) { cls.mailAt = now(); out.lastAt = cls.mailAt; commit(cls); }
      return out;
    },

    // Forget the Classroom link (does not touch Classroom itself).
    classroomUnlink: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls) err('Class not found.');
      delete cls.courseId; delete cls.courseName; delete cls.courseLink; delete cls.topicId; delete cls.posted;
      store.saveClass(cls);
      return { ok: true };
    }
  };
  return api;
}
