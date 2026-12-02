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
  function questUrl(id) {
    var base = gc.appUrl() || '';
    return base ? base + (base.indexOf('?') >= 0 ? '&' : '?') + 'quest=' + id : '';
  }

  return {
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
      var x = String(args.due || ''), due = null;
      if (x) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) err('That date doesn’t look right.');
        var d = x.split('-').map(Number);
        due = { dueDate: { year: d[0], month: d[1], day: d[2] }, dueTime: { hours: 23, minutes: 59 } };
      }
      try { gc.setDue(cls.courseId, p.id, due); }
      catch (e) {
        if (/^OUTSIDE/.test(e.message)) err('Google won’t let Scratch Quest change this assignment because it wasn’t posted from Scratch Quest. Change the date in Classroom.');
        if (/not ?found|404|requested entity/i.test(e.message)) err('This assignment was deleted in Classroom. Tick the quest and post it again.');
        throw e;
      }
      p.due = x;
      store.saveClass(cls);
      return { tier: Number(args.tier), due: x };
    },

    // Look at each posted assignment in Classroom: forget the ones deleted there (so they can be posted again),
    // and pick up changes made in Classroom (published, points, due date)
    classroomCheck: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls || !cls.courseId) err('Link this class to Google Classroom first.');
      var gone = [], changed = 0;
      Object.keys(cls.posted || {}).forEach(function (t) {
        var p = cls.posted[t], w = gc.getCourseWork(cls.courseId, p.id);
        if (!w) { gone.push(Number(t)); delete cls.posted[t]; return; }
        if (w.state !== p.state || (w.maxPoints || 0) !== (p.points || 0) || (w.due || '') !== (p.due || '')) { p.state = w.state; p.points = w.maxPoints || 0; p.due = w.due || ''; changed++; }
        if (w.link) p.link = w.link;
      });
      store.saveClass(cls);
      return { gone: gone, changed: changed, posted: cls.posted };
    },

    // Remember this class's posting choices (topic, unit number, label, points, publish) as they are typed
    classroomPrefs: function (user, args) {
      requireTeacher(user);
      var cls = findClass(args.classId);
      if (!cls) err('Class not found.');
      saveDefaults(cls, args);
      store.saveClass(cls);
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
      var tiers = (args.tiers && args.tiers.length ? args.tiers : Object.keys(posted)).map(Number).filter(function (t) { return posted[t] && posted[t].id; }).sort(function (a, b) { return a - b; });
      if (!tiers.length) err('Post a quest to Classroom first. Grades can only go to assignments Scratch Quest posted.');
      var byUser = {};
      gc.listStudents(cls.courseId).forEach(function (p) { if (p.userId && p.email) byUser[p.userId] = String(p.email).toLowerCase(); });
      var mine = {};
      store.getStudents().forEach(function (s) { if (s.classId === cls.id && !s.isTeacher) mine[s.email] = s; });
      var started = now(), out = [], partial = false;
      tiers.forEach(function (t) {
        var row = { tier: t, title: tierTitle(t), graded: 0, returned: 0, same: 0, waiting: 0, notDone: 0, failed: 0, points: 0, note: '' };
        out.push(row);
        if (partial || now() - started > 270e3) { partial = true; row.note = 'Not sent yet: run it again to finish.'; return; }
        var cw = gc.getCourseWork(cls.courseId, posted[t].id);
        if (!cw) { row.note = 'This assignment was deleted in Classroom. Post the quest again, then send grades.'; return; }
        row.points = cw.maxPoints;
        if (!cw.maxPoints) { row.note = 'This assignment has no points in Classroom, so there is no grade to send. Give it points in Classroom first.'; return; }
        if (cw.state === 'DRAFT') { row.note = 'This assignment is still a draft in Classroom. Assign it first.'; return; }
        var nodes = R.NODES.filter(function (n) { return n.tier === t; });
        var subs = gc.listSubmissions(cls.courseId, posted[t].id);
        for (var i = 0; i < subs.length; i++) {
          if (now() - started > 270e3) { partial = true; row.note = 'Stopped early (Google time limit): run it again to finish.'; break; }
          var sub = subs[i], st = mine[byUser[sub.userId]];
          if (!st) continue;
          var ns = nodes.map(function (n) { return st.state.nodes[n.id]; }).filter(Boolean);
          var done = ns.some(function (x) { return x.status === 'done'; });
          if (!done) { if (ns.some(function (x) { return x.status === 'submitted'; })) row.waiting++; else row.notDone++; continue; }
          // the score given when approving (scaled if Classroom's points were changed); full points if none was given
          var gr = ns.filter(function (x) { return x.status === 'done'; })[0].grade;
          var grade = gr && gr.max > 0 ? (gr.max === cw.maxPoints ? gr.points : Math.round(gr.points / gr.max * cw.maxPoints * 2) / 2) : cw.maxPoints;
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
      var dueFor = function (t) {
        var x = (args.dues && args.dues[t]) || args.due;
        if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return null;
        var d = x.split('-').map(Number);
        return { text: x, dueDate: { year: d[0], month: d[1], day: d[2] }, dueTime: { hours: 23, minutes: 59 } };
      };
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
      if (!cls.topicId || (cls.topicName === undefined ? cls.gcTopic : cls.topicName) !== topic) { cls.topicId = gc.ensureTopic(cls.courseId, topic); }
      cls.topicName = topic;
      cls.gcTopic = topic; cls.gcUnit = unit; cls.gcWord = word;
      store.saveClass(cls);
      var label = function (t) { return (word ? word + ' ' : '') + (unit ? unit + '.' : '') + t; };
      var results = [];
      tiers.sort(function (a, b) { return a - b; }).forEach(function (t) {
        // already posted: post again only if the assignment was deleted in Classroom (or the teacher asked to repost)
        if (cls.posted[t] && !args.repost) {
          if (gc.getCourseWork(cls.courseId, cls.posted[t].id)) { results.push({ tier: t, skipped: true, link: cls.posted[t].link }); return; }
          delete cls.posted[t];
        }
        var nodes = R.NODES.filter(function (n) { return n.tier === t; });
        var fork = nodes.length > 1;
        var desc = fork
          ? 'Choose ONE path and do that quest:\n' + nodes.map(function (n) { var L = SQ_LESSONS[n.id]; return '• ' + R.BRANCHES[n.branch].name + ': ' + L.title + ' (' + L.mission + ')'; }).join('\n')
          : SQ_LESSONS[nodes[0].id].mission;
        desc += '\n\nOpen the link below to start the quest in Scratch Quest. Turn it in there when you finish. ' +
          (fork ? 'Pick the path you want.' : 'About ' + SQ_LESSONS[nodes[0].id].minutes + ' minutes.');
        var materials = nodes.map(function (n) {
          var url = questUrl(n.id);
          return url ? { link: { url: url, title: (fork ? R.BRANCHES[n.branch].name + ': ' : '') + SQ_LESSONS[n.id].title + ' — Scratch Quest' } } : null;
        }).filter(Boolean);
        var cw = { title: label(t) + ': ' + tierTitle(t), description: desc, workType: 'ASSIGNMENT', state: state, topicId: cls.topicId, materials: materials };
        var pts = tierPoints(t);
        if (pts) cw.maxPoints = pts;
        var due = dueFor(t);
        if (due) { cw.dueDate = due.dueDate; cw.dueTime = due.dueTime; }
        var made = gc.createCourseWork(cls.courseId, cw);
        cls.posted[t] = { id: made.id, link: made.link || '', state: state, at: now(), points: pts, due: due ? due.text : '' };
        results.push({ tier: t, posted: true, link: made.link || '' });
      });
      store.saveClass(cls);
      return { results: results, posted: cls.posted, topic: topic };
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
}
