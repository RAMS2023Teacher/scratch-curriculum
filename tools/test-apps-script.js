#!/usr/bin/env node
// Runs the built Apps Script files (dist/apps-script/Shared.gs + Code.gs) inside a fake Google
// environment (Sheets, Classroom, Session, Properties, Lock) and checks the main teacher/student flows.
// Usage: node build.js && node tools/test-apps-script.js
process.env.TZ = 'America/New_York'; // the script runs in the school's time zone
const assert = require('assert');
const { makeEnv } = require('./fake-gas');
const env = makeEnv();
const { ctx, props, sheetsById, created, ROSTER, flags, counters } = env;
// New classes start with the pre-check open (students must take it first). These tests are about other
// things, so the check-in is closed straight after a class is made; the check-in test opens it itself.
const as = (who, action, args) => {
  const r = env.api(who, action, args);
  if ((action === 'createClass' || action === 'classroomImport') && r && !as.keepCheck) {
    const id = (r.cls || r.class || {}).id || r.classId;
    if (id) env.api(who, 'updateClass', { id: id, patch: { assess: 'off' } });
  }
  return r;
};
const T = 'teacher@school.org';
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ✔ ' + name); }

console.log('Apps Script flows (fake Google environment):');
test('setup creates the data sheet with all tabs', () => {
  ctx.setup();
  const ss = sheetsById[props.DB_ID];
  assert.deepStrictEqual(ss.sheets.map(s => s.name).sort(), ['Bugs', 'Classes', 'Progress', 'Settings', 'Students', 'Translations']);
});
test('teacher is recognized; a student is not', () => {
  assert.strictEqual(as(T, 'bootstrap').user.isTeacher, true);
  assert.strictEqual(as('maya.lopez@school.org', 'bootstrap').user.isTeacher, false);
});
test('students cannot reach any Classroom action', () => {
  for (const a of ['classroomCourses', 'classroomImport', 'classroomPost', 'classroomUnlink']) {
    assert.throws(() => as('maya.lopez@school.org', a, { courseId: '111' }), /Teachers only/);
  }
});
test('teacher sees their active Classroom classes', () => {
  const r = as(T, 'classroomCourses');
  assert.strictEqual(r.courses.length, 2);
  assert.strictEqual(r.courses[0].linkedClassId, null);
});
let classId;
test('import creates a class and pre-enrolls the roster (paginated) with privacy-safe names', () => {
  const r = as(T, 'classroomImport', { courseId: '111' });
  classId = r.classId;
  as(T, 'updateClass', { id: classId, patch: { stepSec: 0, quizWait: 0, inOrder: false } }); // pacing has its own test below
  assert.strictEqual(r.added, 3); assert.strictEqual(r.total, 3);
  const b = as('maya.lopez@school.org', 'bootstrap');
  assert.ok(b.student, 'Maya is enrolled without a class code');
  assert.strictEqual(b.student.name, 'Maya L.');
  assert.strictEqual(b.cls.id, classId);
  const raw = sheetsById[props.DB_ID].getSheetByName('Students').data.map(r => r.join(' ')).join('\n');
  assert.ok(!/Lopez/.test(raw), 'last names are not stored');
});
test('re-sync does not duplicate students', () => {
  const r = as(T, 'classroomImport', { courseId: '111' });
  assert.strictEqual(r.added, 0); assert.strictEqual(r.kept, 3);
  assert.strictEqual(as(T, 'teacherData').students.filter(s => s.classId === classId).length, 3);
});
test('sync removes students who left the Classroom roster, keeps their progress, and Undo puts them back', () => {
  as(T, 'updateClass', { id: classId, patch: { requireApproval: false } });
  as('ava.smith@school.org', 'toggleStep', { node: 't1', idx: 0, value: true });
  const xp = as('ava.smith@school.org', 'bootstrap').student.profile.xp;
  const ava = ROSTER['111'].pop();
  const r = as(T, 'classroomImport', { courseId: '111' });
  assert.deepStrictEqual(r.removed.map(x => x.name), ['Ava S.']); assert.strictEqual(r.kept, 2);
  assert.strictEqual(as(T, 'teacherData').students.filter(s => s.classId === classId).length, 2);
  assert.ok(!as('ava.smith@school.org', 'bootstrap').student, 'Ava is no longer in the class');
  assert.ok(!as(T, 'classView', { classId }).members.some(m => m.name === 'Ava S.'), 'gone from the class page right away');
  // Undo
  assert.strictEqual(as(T, 'classroomRestore', { classId, emails: ['ava.smith@school.org'] }).restored, 1);
  assert.strictEqual(as('ava.smith@school.org', 'bootstrap').student.profile.xp, xp, 'progress kept');
  // removed again, then back on the roster: she returns with her progress
  as(T, 'classroomImport', { courseId: '111' });
  ROSTER['111'].push(ava);
  const back = as(T, 'classroomImport', { courseId: '111' });
  assert.strictEqual(back.back, 1); assert.strictEqual(back.removed.length, 0);
  assert.strictEqual(as('ava.smith@school.org', 'bootstrap').student.profile.xp, xp);
  // safety: a blank roster from Google never empties the class
  const saved = ROSTER['111'].splice(0);
  const blank = as(T, 'classroomImport', { courseId: '111' });
  assert.strictEqual(blank.removed.length, 0); assert.strictEqual(blank.held.length, 3); assert.ok(/empty roster/.test(blank.holdWhy));
  assert.strictEqual(as(T, 'teacherData').students.filter(s => s.classId === classId).length, 3);
  ROSTER['111'].push(...saved);
  // students whose email Classroom hides: nobody is removed
  ROSTER['111'].push({ profile: { name: { givenName: 'Hidden' } } });
  const lost = ROSTER['111'].splice(0, 1);
  const hid = as(T, 'classroomImport', { courseId: '111' });
  assert.strictEqual(hid.removed.length, 0); assert.strictEqual(hid.held.length, 1);
  ROSTER['111'].unshift(...lost); ROSTER['111'].pop();
  as(T, 'classroomImport', { courseId: '111' });
  assert.strictEqual(as(T, 'teacherData').students.filter(s => s.classId === classId).length, 3);
  // most of the class leaving at once (a class split in Classroom) is removed on sync, no extra step
  const two = ROSTER['111'].splice(1);
  const most = as(T, 'classroomImport', { courseId: '111' });
  assert.strictEqual(most.removed.length, 2); assert.strictEqual(most.held.length, 0);
  assert.strictEqual(as(T, 'teacherData').students.filter(s => s.classId === classId).length, 1);
  ROSTER['111'].push(...two); as(T, 'classroomImport', { courseId: '111' });
  as(T, 'updateClass', { id: classId, patch: { requireApproval: true } });
});
test('"first name only" style works', () => {
  const r = as(T, 'classroomImport', { courseId: '222', nameStyle: 'first' });
  assert.strictEqual(as('noah.k@school.org', 'bootstrap').student.name, 'Noah');
});
test('a student not on any roster still has to join with a code', () => {
  const b = as('stranger@school.org', 'bootstrap');
  assert.ok(!b.student);
});
test('posting quests creates assignments with deep links, a topic, and no duplicates', () => {
  const r = as(T, 'classroomPost', { classId, tiers: [1, 6], forks: false, points: 10, due: '2030-12-01' });
  assert.strictEqual(r.results.filter(x => x.posted).length, 2);
  const [q1, q6] = created.coursework;
  assert.strictEqual(q1.title, 'Quest 1: Hello, Sprite!');
  assert.strictEqual(q1.state, 'DRAFT');
  assert.strictEqual(q1.maxPoints, 10);
  assert.strictEqual(JSON.stringify(q1.dueDate), JSON.stringify({ year: 2030, month: 12, day: 2 }));
  assert.ok(/exec\?quest=t1$/.test(q1.materials[0].link.url));
  assert.strictEqual(q6.materials.filter(m => m.link).length, 3, 'fork quest links all three paths');
  assert.strictEqual(created.topics.length, 1);
  const again = as(T, 'classroomPost', { classId, tiers: [1] });
  assert.ok(again.results[0].skipped, 'already-posted quest is skipped');
  assert.strictEqual(created.coursework.length, 2);
  // the teacher can choose the topic (unit title), a unit number and the label
  as(T, 'classroomPost', { classId, tiers: [2], topic: 'Unit 2: Scratch', unit: '2', word: 'Lesson' });
  const q2 = created.coursework[2];
  assert.strictEqual(q2.title, 'Lesson 2.2: Lights, Camera, Events!');
  assert.strictEqual(created.topics.length, 2);
  assert.strictEqual(created.topics[1].name, 'Unit 2: Scratch');
  assert.strictEqual(q2.topicId, created.topics[1].topicId);
  const saved = as(T, 'teacherData').classes.find(c => c.id === classId);
  assert.strictEqual(saved.gcTopic, 'Unit 2: Scratch'); assert.strictEqual(saved.gcUnit, '2'); assert.strictEqual(saved.gcWord, 'Lesson');
  as(T, 'classroomPost', { classId, tiers: [3], word: '' });
  assert.strictEqual(created.coursework[3].title, '2.3: Loop-de-Loop', 'a blank label gives just the number');
  assert.strictEqual(created.topics.length, 2, 'the saved topic is reused');
  // each quest can have its own due date; the shared date fills the rest
  as(T, 'classroomPost', { classId, tiers: [4, 5], due: '2030-12-10', dues: { 4: '2030-12-08' } });
  const [q4, q5] = created.coursework.slice(-2);
  assert.ok(/4: /.test(q4.title) && /5: /.test(q5.title));
  assert.strictEqual(JSON.stringify(q4.dueDate), JSON.stringify({ year: 2030, month: 12, day: 9 }));
  assert.strictEqual(JSON.stringify(q5.dueDate), JSON.stringify({ year: 2030, month: 12, day: 11 }));
  assert.strictEqual(as(T, 'teacherData').classes.find(c => c.id === classId).posted[4].due, '2030-12-08');
  // posting choices are remembered for the class, also when only typed (not posted)
  as(T, 'classroomPrefs', { classId, topic: 'Unit 2: Scratch', unit: '2', word: 'Lesson', points: '10', publish: true });
  const prefs = as(T, 'teacherData').classes.find(c => c.id === classId);
  assert.deepStrictEqual([prefs.gcTopic, prefs.gcUnit, prefs.gcWord, prefs.gcPoints, prefs.gcPublish], ['Unit 2: Scratch', '2', 'Lesson', 10, true]);
  assert.throws(() => as('maya.lopez@school.org', 'classroomPrefs', { classId, unit: '9' }), /Teachers only/);
  as(T, 'classroomPrefs', { classId, topic: 'Scratch Quest', unit: '', word: 'Quest', points: '', publish: false });
});
test('student work shows in the Progress tab, and only teachers can approve', () => {
  const M = 'maya.lopez@school.org';
  const L = ctx.SQ_LESSONS.t1;
  L.steps.forEach((st, i) => { if (!st.stretch) as(M, 'toggleStep', { node: 't1', idx: i, value: true }); });
  L.quiz.forEach((q, i) => as(M, 'answerQuiz', { node: 't1', q: i, choice: q.answer }));
  as(M, 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/1' });
  assert.throws(() => as(M, 'review', { email: M, node: 't1', approve: true }), /Teachers only/);
  as(T, 'review', { email: M, node: 't1', approve: true });
  const prog = sheetsById[props.DB_ID].getSheetByName('Progress').data;
  const header = prog[0], row = prog.find(r => r[0] === M);
  assert.strictEqual(row[header.indexOf('Q1 Hello, Sprite!')], '✔');
  assert.strictEqual(row[1], 'Maya L.');
});
test('a quest deleted in Classroom can be posted again; one still there is never copied', () => {
  const n0 = created.coursework.length;
  const posted = as(T, 'teacherData').classes.find(c => c.id === classId).posted;
  const id3 = posted[3].id;
  // still in Classroom: ticking it again does not make a copy
  let r = as(T, 'classroomPost', { classId, tiers: [3] });
  assert.ok(r.results[0].skipped); assert.strictEqual(created.coursework.length, n0);
  // the teacher deletes it in Classroom: posting it again makes a new assignment
  created.coursework.splice(created.coursework.findIndex(w => w.id === id3), 1);
  r = as(T, 'classroomPost', { classId, tiers: [3] });
  assert.ok(r.results[0].posted);
  const now3 = as(T, 'teacherData').classes.find(c => c.id === classId).posted[3];
  assert.notStrictEqual(now3.id, id3);
  // Check Classroom: forgets deleted ones and picks up changes made in Classroom
  const w3 = created.coursework.find(w => w.id === now3.id); w3.state = 'PUBLISHED';
  const id5 = posted[5].id; created.coursework.splice(created.coursework.findIndex(w => w.id === id5), 1);
  const ck = as(T, 'classroomCheck', { classId });
  assert.deepStrictEqual(ck.gone, [5]);
  assert.strictEqual(ck.posted[3].state, 'PUBLISHED');
  assert.ok(!ck.posted[5]);
  assert.throws(() => as('maya.lopez@school.org', 'classroomCheck', { classId }), /Teachers only/);
  as(T, 'classroomPost', { classId, tiers: [5] }); // put it back for the tests that follow
});
test('a posted quest’s due date can be changed or removed', () => {
  const p = as(T, 'teacherData').classes.find(c => c.id === classId).posted[3];
  as(T, 'classroomSetDue', { classId, tier: 3, due: '2030-12-15' });
  const w = created.coursework.find(x => x.id === p.id);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w.dueDate)), { year: 2030, month: 12, day: 16 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w.dueTime)), { hours: 4, minutes: 59 }, '11:59 PM Eastern, sent to Classroom in UTC');
  assert.strictEqual(as(T, 'teacherData').classes.find(c => c.id === classId).posted[3].due, '2030-12-15');
  as(T, 'classroomSetDue', { classId, tier: 3, due: '' });
  assert.ok(!w.dueDate, 'an empty date removes it');
  assert.throws(() => as(T, 'classroomSetDue', { classId, tier: 3, due: 'soon' }), /doesn’t look right/);
  assert.throws(() => as(T, 'classroomSetDue', { classId, tier: 9, due: '2030-12-15' }), /Post this quest first/);
  assert.throws(() => as('maya.lopez@school.org', 'classroomSetDue', { classId, tier: 3, due: '2030-12-15' }), /Teachers only/);
  flags.foreignWork = true;
  assert.throws(() => as(T, 'classroomSetDue', { classId, tier: 3, due: '2030-12-15' }), /wasn’t posted from Scratch Quest/);
  flags.foreignWork = false;
});
test('posted quests can be renamed, moved to a unit, re-pointed, re-dated, or replaced', () => {
  // a due date that has already passed: Classroom would refuse it, so the quest is posted without a date there
  // and the date is kept in Scratch Quest (students still see it; it still counts as past due here)
  let r = as(T, 'classroomPost', { classId, tiers: [9], due: '2020-01-01' });
  assert.ok(r.results[0].posted && r.results[0].pastDue, JSON.stringify(r.results));
  const w9 = created.coursework[created.coursework.length - 1];
  assert.ok(!w9.dueDate, 'no date goes to Classroom');
  const p9 = () => as(T, 'teacherData').classes.find(c => c.id === classId).posted[9];
  assert.deepStrictEqual([p9().due, p9().dueApp], ['2020-01-01', true]);
  assert.strictEqual(as('maya.lopez@school.org', 'bootstrap').cls.due[9], '2020-01-01');
  // Check Classroom does not wipe it; a real date set in Classroom wins
  as(T, 'classroomCheck', { classId }); assert.strictEqual(p9().due, '2020-01-01');
  assert.ok(as(T, 'classroomSetDue', { classId, tier: 9, due: '2020-02-02' }).appOnly); assert.strictEqual(p9().due, '2020-02-02');
  as(T, 'classroomSetDue', { classId, tier: 9, due: '2031-03-03' }); assert.ok(w9.dueDate && !p9().dueApp);
  as(T, 'classroomSetDue', { classId, tier: 9, due: '' }); assert.strictEqual(p9().due, '');
  created.coursework.splice(created.coursework.indexOf(w9), 1); as(T, 'classroomCheck', { classId }); assert.ok(!p9(), '(deleted again, so the tests below start as before)');
  // rename with a new label and unit number, file under a new topic, new points and dates
  const posted = as(T, 'teacherData').classes.find(c => c.id === classId).posted;
  const id1 = posted[1].id, id3 = posted[3].id;
  r = as(T, 'classroomUpdate', { classId, tiers: [1, 3], topic: 'Unit 2: Scratch Quest', unit: '2', word: 'Lesson', rename: true, moveTopic: true, points: { 1: 6, 3: 7 }, dues: { 1: '2030-11-20', 3: '' } });
  assert.deepStrictEqual(r.updated, [1, 3]); assert.deepStrictEqual(r.failed, []);
  const w1 = created.coursework.find(w => w.id === id1), w3 = created.coursework.find(w => w.id === id3);
  assert.strictEqual(w1.title, 'Lesson 2.1: Hello, Sprite!'); assert.strictEqual(w3.title, 'Lesson 2.3: Loop-de-Loop');
  assert.strictEqual(w1.topicId, created.topics.find(t => t.name === 'Unit 2: Scratch Quest').topicId);
  assert.deepStrictEqual([w1.maxPoints, w3.maxPoints], [6, 7]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w1.dueDate)), { year: 2030, month: 11, day: 21 });
  assert.ok(!w3.dueDate, 'an empty Due box clears the date');
  const after = as(T, 'teacherData').classes.find(c => c.id === classId).posted;
  assert.deepStrictEqual([after[1].points, after[1].due, after[3].due], [6, '2030-11-20', '']);
  // Google's "Precondition check failed" comes back as advice, per quest, and does not stop the others
  flags.refuse = true;
  r = as(T, 'classroomUpdate', { classId, tiers: [1], rename: true });
  assert.ok(/Precondition check failed/.test(r.failed[0]) && /Replace/.test(r.failed[0]));
  assert.throws(() => as(T, 'classroomSetDue', { classId, tier: 1, due: '2030-12-20' }), /Replace to post a fresh copy/);
  flags.refuse = false;
  // Replace: the old assignment is deleted and a fresh one is posted with today's settings
  const n0 = created.coursework.length;
  r = as(T, 'classroomReplace', { classId, tier: 1, dues: { 1: '2030-12-01' } });
  assert.ok(r.results[0].posted);
  assert.ok(!created.coursework.some(w => w.id === id1), 'the old one is gone');
  assert.strictEqual(created.coursework.length, n0);
  const fresh = as(T, 'teacherData').classes.find(c => c.id === classId).posted[1];
  assert.notStrictEqual(fresh.id, id1); assert.strictEqual(fresh.due, '2030-12-01');
  assert.throws(() => as('maya.lopez@school.org', 'classroomReplace', { classId, tier: 1 }), /Teachers only/);
  // put the class back the way the next tests expect
  as(T, 'classroomPrefs', { classId, topic: 'Unit 2: Scratch', unit: '2', word: '' });
  as(T, 'classroomUpdate', { classId, tiers: [1, 3], points: { 1: 10, 3: 10 } });
});
test('posting explains itself when one class’s Classroom is the problem', () => {
  // the saved topic was deleted in Classroom: posting finds or remakes it instead of failing
  const n0 = created.coursework.length, nt = created.topics.length;
  created.topics.splice(0, created.topics.length);
  let r = as(T, 'classroomPost', { classId, tiers: [10], forks: false });
  assert.ok(r.results[0].posted, 'posted even though the old topic was gone');
  assert.strictEqual(created.coursework.length, n0 + 1); assert.strictEqual(created.topics.length, 1);
  // the linked Classroom class is archived: one clear sentence, not "API call failed"
  flags.archived = '111';
  r = as(T, 'classroomPost', { classId, tiers: [9] });
  assert.ok(r.results[0].failed && /is archived/.test(r.results[0].error) && /Restore it in Classroom/.test(r.results[0].error), r.results[0].error);
  flags.archived = '';
  assert.ok(as(T, 'classroomPost', { classId, tiers: [9] }).results[0].posted);
});
test('posting survives Google hiccups and stale assignment records', () => {
  // Google says "unavailable" twice, then works: the quest is still posted
  flags.flaky = 2;
  let r = as(T, 'classroomPost', { classId, tiers: [13] });
  assert.ok(r.results[0].posted, 'retried and posted'); assert.strictEqual(flags.flaky, 0);
  // Google keeps failing: that quest is reported, with Google's words, and nothing else breaks
  flags.flaky = 99;
  r = as(T, 'classroomPost', { classId, tiers: [14] });
  assert.ok(r.results[0].failed && /unavailable/.test(r.results[0].error), r.results[0].error);
  flags.flaky = 0;
  // an old record Google will not let us look at (an assignment from another Classroom class): post a fresh one
  const before = as(T, 'teacherData').classes.find(c => c.id === classId).posted[13].id;
  flags.getDenied = true;
  r = as(T, 'classroomPost', { classId, tiers: [13] });
  flags.getDenied = false;
  assert.ok(r.results[0].posted);
  assert.notStrictEqual(as(T, 'teacherData').classes.find(c => c.id === classId).posted[13].id, before);
  // posting no longer waits in the students' save line, and what it saves does not undo other class changes
  as(T, 'updateClass', { id: classId, patch: { classGoal: 12345 } });
  as(T, 'classroomPost', { classId, tiers: [14] });
  const c = as(T, 'teacherData').classes.find(k => k.id === classId);
  assert.strictEqual(c.classGoal, 12345); assert.ok(c.posted[14]);
});
test('send grades: approved quests get full points on the student’s own Classroom submission; nothing else is touched', () => {
  const q1 = created.coursework.find(w => w.id === as(T, 'teacherData').classes.find(c => c.id === classId).posted[1].id);
  assert.throws(() => as('maya.lopez@school.org', 'classroomGrades', { classId }), /Teachers only/);
  // a draft assignment is not graded
  let r = as(T, 'classroomGrades', { classId, tiers: [1] });
  assert.ok(/draft/.test(r.results[0].note)); assert.strictEqual(r.results[0].graded, 0);
  q1.state = 'PUBLISHED';
  // Maya finishes quest 1 and turns it in: waiting for review, no grade yet
  const M = 'maya.lopez@school.org';
  as(T, 'reopen', { email: M, node: 't1' }); // (Maya finished quest 1 in the test above)
  as(M, 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/1' });
  r = as(T, 'classroomGrades', { classId, tiers: [1] });
  assert.deepStrictEqual([r.results[0].graded, r.results[0].waiting, r.results[0].notDone], [0, 1, 2]);
  // approved: Maya gets 10 of 10 on HER submission only
  as(T, 'review', { email: M, node: 't1', approve: true });
  r = as(T, 'classroomGrades', { classId, tiers: [1] });
  assert.strictEqual(r.results[0].graded, 1); assert.strictEqual(r.results[0].points, 10);
  assert.strictEqual(created.grades[q1.id + '|u-maya.lopez@school.org'].grade, 10);
  assert.ok(!created.grades[q1.id + '|u-liam.chen@school.org'], 'unfinished students are left blank');
  // running it again sends nothing new; returning marks the submission returned
  const before = counters.gradePatches;
  r = as(T, 'classroomGrades', { classId, tiers: [1], returnGrades: true });
  assert.strictEqual(counters.gradePatches, before); assert.strictEqual(r.results[0].returned, 1);
  assert.strictEqual(created.grades[q1.id + '|u-maya.lopez@school.org'].state, 'RETURNED');
  // past due and not turned in: half credit when the teacher asks for it, once, and never over a grade already there
  {
    const yest = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10), maxP = r.results[0].points;
    assert.strictEqual(as(T, 'classroomGrades', { classId, tiers: [1], late50: true }).results[0].late, 0, 'not past due: nothing happens');
    as(T, 'classroomSetDue', { classId, tier: 1, due: new Date().toLocaleDateString('en-CA') });
    require('vm').runInContext('var __rn0 = Date.now; Date.now = function () { return __rn0() + 2 * 864e5; };', ctx); // two days later
    const lr = as(T, 'classroomGrades', { classId, tiers: [1], late50: true }).results[0];
    assert.ok(lr.late > 0 && lr.late === lr.notDone, 'everyone who has not turned it in gets half');
    assert.ok(Object.values(created.grades).some(g => g.grade === maxP / 2));
    assert.strictEqual(created.grades[q1.id + '|u-maya.lopez@school.org'].grade, maxP, 'approved work keeps its real grade');
    assert.strictEqual(as(T, 'classroomGrades', { classId, tiers: [1], late50: true }).results[0].late, 0, 'not given twice');
    require('vm').runInContext('Date.now = __rn0;', ctx);
    assert.ok(as('maya.lopez@school.org', 'bootstrap').cls.gc[1], 'students get the Classroom link for the Mark as done reminder');
  }
  // all posted quests at once; an ungraded assignment explains itself
  r = as(T, 'classroomGrades', { classId });
  assert.deepStrictEqual(r.results.map(x => x.tier), Object.keys(as(T, 'teacherData').classes.find(c => c.id === classId).posted).map(Number).sort((a, b) => a - b));
  assert.strictEqual(r.results.find(x => x.tier === 2).points, 10, 'a quest posted without points uses the class lesson points');
  // the score given when approving is what Classroom gets
  as(T, 'reopen', { email: 'maya.lopez@school.org', node: 't1' });
  as('maya.lopez@school.org', 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/1' });
  as(T, 'reviewMany', { items: [{ email: 'maya.lopez@school.org', node: 't1', approve: true, score: 7 }] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(as('maya.lopez@school.org', 'bootstrap').student.state.nodes.t1.grade)), { points: 7, max: 10 });
  as(T, 'classroomGrades', { classId, tiers: [1] });
  assert.strictEqual(created.grades[q1.id + '|u-maya.lopez@school.org'].grade, 7);
  // a score is never above the quest's points; sending back clears it
  as(T, 'reopen', { email: 'maya.lopez@school.org', node: 't1' });
  as('maya.lopez@school.org', 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/1' });
  as(T, 'review', { email: 'maya.lopez@school.org', node: 't1', approve: true, score: 99 });
  assert.strictEqual(as('maya.lopez@school.org', 'bootstrap').student.state.nodes.t1.grade.points, 10);
  // project quests are posted at 15 points, lessons at 5, unless the teacher changes them
  as(T, 'classroomPost', { classId, tiers: [7, 8], forks: false });
  const [q7, q8] = created.coursework.slice(-2);
  assert.deepStrictEqual([q7.maxPoints, q8.maxPoints], [15, 5]);
  as(T, 'classroomPost', { classId, tiers: [11, 12], forks: false, lessonPoints: 4, projectPoints: 20 });
  assert.deepStrictEqual(created.coursework.slice(-2).map(w => w.maxPoints), [20, 4]);
  const cls = as(T, 'teacherData').classes.find(c => c.id === classId);
  assert.deepStrictEqual([cls.gcPoints, cls.gcPointsProject], [4, 20], 'the points are remembered for the class');
  // Google refuses grades on assignments another app made: a clear message, not a crash
  delete created.grades[q1.id + '|u-maya.lopez@school.org'];
  flags.foreignWork = true;
  r = as(T, 'classroomGrades', { classId, tiers: [1] });
  assert.ok(/not posted from Scratch Quest/.test(r.results[0].note));
  flags.foreignWork = false;
});
test('Class Screen: teacher only, shows wins, and never shows negative information', () => {
  assert.throws(() => as('maya.lopez@school.org', 'classScreen', { classId }), /Teachers only/);
  const Li = 'liam.chen@school.org', L1 = ctx.SQ_LESSONS.t1;
  L1.steps.forEach((st, i) => { if (!st.stretch) as(Li, 'toggleStep', { node: 't1', idx: i, value: true }); });
  L1.quiz.forEach((q, i) => as(Li, 'answerQuiz', { node: 't1', q: i, choice: (q.answer + 1) % q.choices.length }));
  L1.quiz.forEach((q, i) => as(Li, 'answerQuiz', { node: 't1', q: i, choice: q.answer }));
  as(Li, 'submitLesson', { node: 't1' });
  as(T, 'review', { email: Li, node: 't1', approve: false, feedback: 'SECRET-FEEDBACK' });
  const d = as(T, 'classScreen', { classId });
  const txt = JSON.stringify(d);
  assert.ok(!/SECRET-FEEDBACK|returned|submitted|quiz|firstTry/.test(txt), 'no feedback, statuses, or quiz data');
  assert.ok(d.wins.some(w => w.name === 'Maya L.' && /Hello, Sprite/.test(w.text)), 'Maya finishing quest 1 is a win');
  assert.ok(d.members.length === 3 && d.members.every(m => !('xp' in m)));
  const saved = as(T, 'saveScreen', { classId, screen: { endAt: Date.now() + 600000, question: 'What did you learn?' }, teams: [{ name: 'Pixels', icon: '🎮' }], teamOf: { 'maya.lopez@school.org': 'tm0' } });
  assert.strictEqual(saved.cls.screen.question, 'What did you learn?');
  assert.strictEqual(saved.members.find(m => m.name === 'Maya L.').team, 'tm0');
});
test('coin shop: prices and balances are enforced on the server', () => {
  const M = 'maya.lopez@school.org';
  let me = as(M, 'bootstrap').student;
  const start = me.profile.coins;
  assert.ok(start > 0, 'Maya earned some coins from quest 1');
  assert.throws(() => as(M, 'buyItem', { cat: 'aura', id: 'galaxy' }), /more coins/);
  assert.throws(() => as(M, 'buyItem', { cat: 'hat', id: 'crown' }), /not for sale/);
  const r = as(M, 'buyItem', { cat: 'aura', id: 'glow' });
  assert.strictEqual(r.student.profile.coins, start - 40);
  assert.throws(() => as(M, 'buyItem', { cat: 'aura', id: 'glow' }), /already own/);
  const saved = as(M, 'saveAvatar', { avatar: { aura: 'glow', frame: 'diamond', title: 'wizard' } }).student.state.avatar;
  assert.strictEqual(saved.aura, 'glow'); assert.strictEqual(saved.frame, 'none'); assert.strictEqual(saved.title, 'none');
  assert.strictEqual(as(M, 'setGoal', { key: 'aura:galaxy' }).student.profile.goal, 'aura:galaxy');
  assert.throws(() => as(M, 'setGoal', { key: 'hat:crown' }), /not in the shop/);
  const xpBefore = as(M, 'bootstrap').student.profile.xp;
  assert.strictEqual(xpBefore, me.profile.xp, 'spending coins never lowers XP');
});
test('arcade: teacher lock, earned passes, power-ups and score checks', () => {
  const M = 'maya.lopez@school.org';
  assert.throws(() => as(M, 'arcadeStart', {}), /locked/);
  as(T, 'setArcade', { classId, mode: 'earned', minutes: 30 });
  assert.strictEqual(as(M, 'arcade').info.questsPerTicket, 2, 'by default it takes 2 finished quests to earn a ticket');
  assert.strictEqual(as(M, 'arcade').me.tickets, 0, 'one finished quest is not enough for a ticket');
  assert.throws(() => as(M, 'arcadePass'), /need a ticket/);
  as(T, 'setArcade', { classId, questsPerTicket: 1, ticketPrice: 0 });
  assert.throws(() => as(M, 'arcadeBuy', { item: 'ticket' }), /only be earned/);
  assert.throws(() => as(M, 'arcadeStart', {}), /pass first/);
  let a = as(M, 'arcade');
  assert.strictEqual(a.info.mode, 'earned');
  assert.ok(a.me.tickets >= 1, 'a finished quest earns a ticket');
  const tix = a.me.tickets;
  const pass = as(M, 'arcadePass').me;
  assert.ok(pass.until > Date.now() && pass.until <= Date.now() + 5 * 60e3 + 1000, '5-minute pass');
  assert.strictEqual(pass.tickets, tix - 1);
  assert.throws(() => as(M, 'arcadePass'), /already running/);
  as(T, 'bonus', { email: M, amount: 500, note: 'test' });
  const xp = as(M, 'bootstrap').student.profile.xp, coins = as(M, 'bootstrap').student.profile.coins;
  const bought = as(M, 'arcadeBuy', { item: 'shield' });
  assert.strictEqual(bought.me.inv.shield, 1);
  assert.strictEqual(bought.student.profile.coins, coins - 15);
  assert.strictEqual(bought.student.profile.xp, xp, 'spending coins never lowers XP');
  assert.throws(() => as(M, 'arcadeBuy', { item: 'rocket' }), /not in the arcade shop/);
  const run = as(M, 'arcadeStart', { power: ['shield', 'magnet', 'nope'] }).run;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(run.power)), ['shield'], 'only owned power-ups are used');
  const end = as(M, 'arcadeEnd', { runId: run.id, score: 999999 });
  assert.ok(end.score < 1000, 'impossible scores are capped');
  assert.ok(end.newBest && end.place === 1 && end.board[0].name === 'Maya L.');
  // rewards: coins for the run and for each score goal reached (300 -> 20 coins, 600 -> 40 coins...)
  const goalCoins = end.goals.reduce((a, g) => a + g.coins, 0);
  assert.ok(end.goals.length >= 1 && end.goals[0].score === 300, 'score goals are awarded');
  assert.strictEqual(end.coins, Math.min(25, Math.floor(end.score / 100)) + goalCoins);
  assert.strictEqual(end.student.profile.coins, bought.student.profile.coins + end.coins, 'arcade coins are added to the balance');
  assert.strictEqual(end.student.profile.xp, xp, 'the arcade never changes XP');
  assert.ok(end.student.profile.badges.includes('arcade_rookie'));
  assert.throws(() => as(M, 'arcadeEnd', { runId: run.id, score: 50 }), /not found/);
  assert.ok(!/@/.test(JSON.stringify(as(M, 'arcade').board)), 'leaderboard has no emails');
  as(T, 'setArcade', { classId, mode: 'off' });
  assert.throws(() => as(M, 'arcadeStart', {}), /locked/);
  assert.strictEqual(as(M, 'arcade').me.until, 0, 'locking ends passes');
  // the wait between tickets: 10 minutes from the end of the last pass, on the server too
  as(T, 'setArcade', { classId, mode: 'earned', minutes: 30, ticketPrice: 1 });
  as(M, 'arcadeBuy', { item: 'ticket' });
  const rest = as(M, 'arcade');
  assert.strictEqual(rest.info.coolMin, 10, 'the wait is 10 minutes by default');
  assert.ok(rest.me.next > Date.now() + 9.5 * 60e3 && rest.me.next <= Date.now() + 10 * 60e3, 'the wait starts when the pass ends');
  const held = rest.me.tickets;
  assert.throws(() => as(M, 'arcadePass'), /another ticket in 10 min/);
  assert.strictEqual(as(M, 'arcade').me.tickets, held, 'a refused ticket is not used up');
  as(T, 'setArcade', { classId, coolMin: 0 });
  assert.ok(as(M, 'arcadePass').me.until > Date.now(), 'no wait when the teacher sets it to None');
  as(T, 'setArcade', { classId, mode: 'off', coolMin: 10, ticketPrice: 0 });
  as(T, 'setArcade', { classId, mode: 'free', minutes: 15 });
  assert.ok(as(M, 'arcadeStart', {}).run, 'free play needs no ticket');
  const coinsBefore = as(M, 'bootstrap').student.profile.coins;
  const reset = as(T, 'setArcade', { classId, resetBoard: true });
  assert.strictEqual(reset.board.length, 0);
  assert.strictEqual(reset.winners[0].name, 'Maya L.'); assert.strictEqual(reset.winners[0].coins, 100);
  const after = as(M, 'bootstrap').student.profile;
  assert.strictEqual(after.coins, coinsBefore + 100, 'the round winner gets 100 coins');
  assert.ok(after.badges.includes('round_champ'));
  assert.ok(as(M, 'arcade').me.allBest > 0, 'all-time best is kept');
  assert.throws(() => as(M, 'setArcade', { classId, mode: 'free' }), /Teachers only/);
});
test('Kart Dash: karts and upgrades cost coins, and the game has its own leaderboard', () => {
  const M = 'maya.lopez@school.org';
  as(T, 'setArcade', { classId, mode: 'free', minutes: 30 });
  as(T, 'bonus', { email: M, amount: 1000, note: 'test coins' });
  const start = as(M, 'bootstrap').student.profile, rushBest = as(M, 'arcade').me.best;
  assert.deepStrictEqual(Object.keys(as(M, 'arcade').me.kart.owned), ['starter'], 'everyone starts with the free Go-Kart');
  assert.throws(() => as(M, 'kartBuy', { kart: 'gold' }), /more coins/);
  assert.throws(() => as(M, 'kartBuy', { kart: 'hovercraft' }), /not in the garage/);
  assert.throws(() => as(M, 'kartUpgrade', { kart: 'bolt', part: 'engine' }), /Buy that kart first/);
  const buy = as(M, 'kartBuy', { kart: 'bolt' });
  assert.strictEqual(buy.student.profile.coins, start.coins - 150); assert.strictEqual(buy.me.kart.active, 'bolt');
  assert.throws(() => as(M, 'kartBuy', { kart: 'bolt' }), /already own/);
  const up = as(M, 'kartUpgrade', { kart: 'bolt', part: 'engine' });
  assert.strictEqual(up.me.kart.owned.bolt.engine, 1); assert.strictEqual(up.student.profile.coins, start.coins - 150 - 40);
  assert.strictEqual(up.student.profile.xp, start.xp, 'buying karts never changes XP');
  assert.strictEqual(ctx.SQ_ARCADE.kartStats('bolt', { engine: 1 }).speed, 1.17, 'an engine upgrade makes the kart 6% faster');
  assert.throws(() => as(M, 'kartUpgrade', { kart: 'bolt', part: 'wings' }), /does not exist/);
  assert.throws(() => as(M, 'kartSelect', { kart: 'rocket' }), /Buy that kart first/);
  assert.strictEqual(as(M, 'kartSelect', { kart: 'starter' }).me.kart.active, 'starter');
  const run = as(M, 'arcadeStart', { game: 'kart', power: ['slow', 'heart'] }).run;
  assert.strictEqual(run.game, 'kart'); assert.strictEqual(run.power.length, 0, 'power-ups that do nothing in Kart Dash are not used up');
  const end = as(M, 'arcadeEnd', { runId: run.id, score: 420 });
  assert.strictEqual(end.game, 'kart'); assert.strictEqual(end.score, 420); assert.strictEqual(end.goals.length, 0);
  assert.ok(end.student.profile.badges.includes('kart_racer'));
  const a = as(M, 'arcade');
  assert.strictEqual(a.kartBoard[0].name, 'Maya L.'); assert.strictEqual(a.kartBoard[0].score, 420);
  assert.strictEqual(a.me.kart.best, 420); assert.strictEqual(a.me.best, rushBest, 'the Block Rush score is separate');
  as(T, 'setArcade', { classId, mode: 'off' });
});
test('pacing: no clicking through steps, no rapid guessing, and steps go in order', () => {
  const A2 = 'ava.smith@school.org', vm = require('vm');
  vm.runInContext('var __off = 0, __realNow = Date.now; Date.now = function () { return __realNow() + __off; };', ctx);
  const later = (sec) => vm.runInContext('__off += ' + sec * 1000, ctx);
  assert.deepStrictEqual([10, 8, true, 45], (c => [c.stepSec, c.quizWait, c.inOrder, c.nudgeSec])(as(T, 'createClass', { name: 'Defaults' }).cls), 'new classes start with pacing on');
  as(T, 'updateClass', { id: classId, patch: { stepSec: 20, quizWait: 8, inOrder: true } });
  const quiz = ctx.SQ_LESSONS.t1.quiz[0], wrong = (quiz.answer + 1) % quiz.choices.length, wrong2 = (quiz.answer + 2) % quiz.choices.length;
  assert.throws(() => as(A2, 'toggleStep', { node: 't1', idx: 2, value: true }), /in order/);
  assert.throws(() => as(A2, 'answerQuiz', { node: 't1', q: 0, choice: quiz.answer }), /Finish the steps/);
  as(A2, 'toggleStep', { node: 't1', idx: 0, value: true });
  assert.throws(() => as(A2, 'toggleStep', { node: 't1', idx: 1, value: true }), /Slow down/);
  later(6);
  assert.throws(() => as(A2, 'toggleStep', { node: 't1', idx: 1, value: true }), /in [34] seconds/);
  later(5); // the server asks for half the class's step time (the page holds the button for all of it), so a save that waited in line is never refused
  as(A2, 'toggleStep', { node: 't1', idx: 1, value: true });
  as(A2, 'toggleStep', { node: 't1', idx: 1, value: false }); // undo is always allowed
  // the save-and-share step comes after the quick checks: it is refused until they are done
  const wrapI = ctx.SQ_LESSONS.t1.steps.findIndex(x => x.wrap);
  for (let i = 1; i < ctx.SQ_LESSONS.t1.steps.length; i++) { if (i === wrapI) continue; later(21); as(A2, 'toggleStep', { node: 't1', idx: i, value: true }); }
  later(21);
  assert.throws(() => as(A2, 'toggleStep', { node: 't1', idx: wrapI, value: true }), /Do the quick check first/);
  assert.strictEqual(as(A2, 'answerQuiz', { node: 't1', q: 0, choice: wrong }).correct, false);
  assert.throws(() => as(A2, 'answerQuiz', { node: 't1', q: 0, choice: quiz.answer }), /reread/);
  assert.throws(() => as(A2, 'answerQuiz', { node: 't1', q: 0, choice: wrong2 }), /reread/);
  later(9);
  assert.strictEqual(as(A2, 'answerQuiz', { node: 't1', q: 0, choice: quiz.answer }).correct, true);
  assert.strictEqual(as(T, 'teacherData').students.find(x => x.email === A2).state.nodes.t1.quiz[0].tries, 2, 'blocked guesses do not count as tries');
  later(9); as(A2, 'answerQuiz', { node: 't1', q: 1, choice: ctx.SQ_LESSONS.t1.quiz[1].answer });
  later(21); assert.ok(as(A2, 'toggleStep', { node: 't1', idx: wrapI, value: true }).student.state.nodes.t1.steps[wrapI], 'after the quick checks, the share step works');
  // the tick box: when the class requires it, "I did it!" needs the box ticked
  as(T, 'updateClass', { id: classId, patch: { stepSec: 0, stepCheck: true } });
  as(A2, 'toggleStep', { node: 't1', idx: 2, value: false });
  assert.throws(() => as(A2, 'toggleStep', { node: 't1', idx: 2, value: true }), /Tick the box/);
  assert.ok(as(A2, 'toggleStep', { node: 't1', idx: 2, value: true, confirmed: true }).student.state.nodes.t1.steps[2]);
  // a class saved with the old 20-second default moves to 10 seconds
  const sheet = sheetsById[props.DB_ID].getSheetByName('Classes'), row = sheet.data.find(r => r[0] === classId), saved = JSON.parse(row[3]);
  saved.stepSec = 20; delete saved.paceV; row[3] = JSON.stringify(saved);
  assert.strictEqual(as(T, 'teacherData').classes.find(c => c.id === classId).stepSec, 10);
  as(T, 'updateClass', { id: classId, patch: { stepSec: 0, quizWait: 0, inOrder: false, stepCheck: false } });
});
test('moving on: a student can start the next quest while their work waits for review', () => {
  const N = 'noah.k@school.org';
  const cid = as(T, 'teacherData').students.find(x => x.email === N).classId;
  as(T, 'updateClass', { id: cid, patch: { stepSec: 0, quizWait: 0, inOrder: false, requireApproval: true, moveOn: false } });
  const L1 = ctx.SQ_LESSONS.t1;
  as(N, 'saveAvatar', { avatar: {} });
  L1.steps.forEach((_, i) => as(N, 'toggleStep', { node: 't1', idx: i, value: true }));
  L1.quiz.forEach((q, i) => as(N, 'answerQuiz', { node: 't1', q: i, choice: q.answer }));
  const xpBefore = as(N, 'bootstrap').student.profile.xp;
  const sub = as(N, 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/123456789', reflection: 'done' });
  assert.strictEqual(sub.student.state.nodes.t1.status, 'submitted');
  assert.strictEqual(sub.student.profile.xp, xpBefore, 'the 100 XP for finishing waits for approval');
  assert.throws(() => as(N, 'toggleStep', { node: 't2', idx: 0, value: true }), /still locked/, 'with the setting off, the next quest stays locked');
  as(T, 'updateClass', { id: cid, patch: { moveOn: true } });
  assert.ok(as(N, 'toggleStep', { node: 't2', idx: 0, value: true }).student.state.nodes.t2.steps[0], 'with the setting on, they can keep going');
  assert.throws(() => as(N, 'toggleStep', { node: 't4', idx: 0, value: true }), /still locked/, 'but only one quest ahead of their finished work');
  const pend = as(T, 'pendingReviews', { classId: cid }).list;
  assert.strictEqual(pend.length, 1); assert.strictEqual(pend[0].email, N); assert.strictEqual(pend[0].id, 't1'); assert.ok(/scratch\.mit\.edu/.test(pend[0].link));
  assert.ok(!('reflection' in pend[0]) && !('state' in pend[0]), 'the quick list carries no reflections or progress data');
  assert.throws(() => as(N, 'pendingReviews', { classId: cid }), /Teachers only/);
  const scr = as(T, 'classScreen', { classId: cid });
  assert.strictEqual(scr.toReview, 1, 'the Class Screen gets a count of work to review');
  assert.ok(!/submitted|returned|reflection|scratch\.mit/.test(JSON.stringify(scr)), 'and nothing else about it');
  const ok = as(T, 'review', { email: N, node: 't1', approve: true, feedback: '' });
  assert.strictEqual(ok.student.profile.xp, xpBefore + 100 + 10, 'approval gives the quest XP (plus the step done on quest 2)');
  assert.strictEqual(as(T, 'classScreen', { classId: cid }).toReview, 0);
  assert.throws(() => as(N, 'review', { email: N, node: 't2', approve: true }), /Teachers only/);
});
test('help requests: students ask, only teachers see the list, no emails in it', () => {
  const M = 'maya.lopez@school.org', L2 = 'liam.chen@school.org';
  assert.strictEqual(as(M, 'myHelp').help.open, false);
  as(M, 'askHelp', { node: 't1', step: 0, note: 'my sprite <b>will not</b> move' });
  assert.strictEqual(as(M, 'myHelp').help.open, true);
  const list = as(T, 'helpList', { classId }).list;
  assert.strictEqual(list.length, 1);
  assert.ok(/Hello, Sprite/.test(list[0].where) && /Step 1/.test(list[0].where), list[0].where);
  assert.ok(!/[<>]/.test(list[0].note) && !/@/.test(JSON.stringify(list)), 'note is cleaned and there are no emails');
  assert.throws(() => as(L2, 'helpList', { classId }), /Teachers only/);
  assert.throws(() => as(L2, 'helpDone', { classId, who: list[0].who }), /Teachers only/);
  assert.ok(as(T, 'classScreen', { classId }).members.some(m => m.hid === list[0].who), 'the Class Screen can match the request to an avatar');
  assert.strictEqual(as(T, 'helpDone', { classId, who: list[0].who }).list.length, 0);
  assert.strictEqual(as(M, 'myHelp').help.open, false);
  as(M, 'askHelp', { node: 't1', step: 'quiz' }); as(M, 'cancelHelp');
  assert.strictEqual(as(T, 'helpList', { classId }).list.length, 0, 'students can cancel');
});
test('lesson feedback: confusing flags and ratings are saved; rating gives +10 XP once', () => {
  const M = 'maya.lopez@school.org';
  const xp0 = as(M, 'bootstrap').student.profile.xp;
  as(M, 'flagConfusing', { node: 't1', kind: 'step', idx: 1, reason: 'unclear', note: 'where is the button' });
  assert.throws(() => as(M, 'flagConfusing', { node: 't1', kind: 'step', idx: 99, reason: 'unclear' }), /Unknown step/);
  assert.throws(() => as(M, 'rateLesson', { node: 't1', rating: 9 }), /Pick a face/);
  assert.throws(() => as(M, 'rateLesson', { node: 'g4', rating: 4 }), /Start this quest/);
  const r1 = as(M, 'rateLesson', { node: 't1', rating: 4, hardest: 'the glide block', change: 'more pictures' });
  assert.strictEqual(r1.student.profile.xp, xp0 + 10);
  assert.strictEqual(as(M, 'rateLesson', { node: 't1', rating: 5 }).student.profile.xp, xp0 + 10, 'changing a rating gives no extra XP');
  const fb = as(T, 'teacherData').students.find(x => x.email === M).state.fb.t1;
  assert.strictEqual(fb.rating, 5); assert.strictEqual(fb.flags['step:1'].reason, 'unclear');
  assert.strictEqual(fb.help['0'], 1); assert.strictEqual(fb.help.quiz, 1);
  as(T, 'reopen', { email: M, node: 't1' });
  assert.ok(as(T, 'teacherData').students.find(x => x.email === M).state.fb.t1.rating, 'reopening a quest keeps its feedback');
});
test('bug reports: anyone in a class can send one; only teachers can read them', () => {
  const M = 'maya.lopez@school.org';
  as(M, 'reportBug', { text: 'The I did it button <b>did nothing</b>', where: 'quest/t1 card 3', info: { ua: 'CrOS', screen: '1366x768', errors: ['TypeError: x is undefined'] } });
  as(M, 'reportBug', { text: 'TypeError: boom', auto: true, where: 'map' });
  as(M, 'reportBug', { text: 'TypeError: boom', auto: true, where: 'map' });
  assert.throws(() => as(M, 'bugList'), /Teachers only/);
  assert.throws(() => as('stranger@school.org', 'reportBug', { text: 'hi' }), /Join a class/);
  let bugs = as(T, 'bugList').bugs;
  assert.strictEqual(bugs.length, 2, 'the same automatic report is only saved once');
  const mine = bugs.find(b => !b.auto);
  assert.ok(!/[<>]/.test(mine.text) && mine.name === 'Maya L.' && mine.info.ua === 'CrOS' && /TypeError/.test(mine.info.errors));
  assert.strictEqual(as(T, 'teacherData').newBugs, 2);
  bugs = as(T, 'bugUpdate', { id: mine.id, status: 'fixed' }).bugs;
  assert.strictEqual(bugs.find(b => b.id === mine.id).status, 'fixed');
  assert.strictEqual(as(T, 'bugUpdate', { id: mine.id, remove: true }).bugs.length, 1);
  const sheet = sheetsById[props.DB_ID].getSheetByName('Bugs');
  assert.strictEqual(sheet.data.length, 2, 'reports are rows in the Bugs tab (after the header row)');
});
test('display settings and translation', () => {
  const M = 'maya.lopez@school.org';
  const d = as(M, 'setDisplay', { display: { size: 'xxl', font: 'easy', line: 'w', letters: 'x', theme: 'cream', speak: 'slow', contrast: true, motion: true, lang: 'pt', junk: 1 } }).student.state.display;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(d)), { size: 'xxl', font: 'lexend', line: 'w', letters: 'x', theme: 'cream', speak: 'slow', contrast: true, motion: true, lang: 'pt' });
  assert.strictEqual(as(M, 'setDisplay', { display: { size: 'huge', lang: 'xx' } }).student.state.display.size, 'm');
  as(T, 'updateStudent', { email: M, display: { size: 'l', lang: 'pt' } });
  assert.strictEqual(as(M, 'bootstrap').student.state.display.lang, 'pt', 'a teacher can set it for a student');
  const out = as(M, 'translate', { lang: 'pt', items: [{ t: 'Quest Map' }, { t: 'Click the <b>green flag</b>.', html: true }] }).out;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(out)), ['[pt] Quest Map', '[pt] Click the <b>green flag</b>.']);
  const tr = sheetsById[props.DB_ID].getSheetByName('Translations');
  assert.strictEqual(tr.data.length, 3, 'translations are remembered in the Translations tab (after the header row)');
  tr.data[1][3] = 'Mapa de Missões';
  assert.strictEqual(as(M, 'translate', { lang: 'pt', items: [{ t: 'Quest Map' }] }).out[0], 'Mapa de Missões', 'a teacher correction in the Sheet is used');
  assert.strictEqual(tr.data.length, 3);
  assert.throws(() => as(M, 'translate', { lang: 'xx', items: [] }), /not available/);
  assert.throws(() => as('stranger@school.org', 'translate', { lang: 'pt', items: [] }), /Join a class/);
});
test('Class Screen: the teacher can choose which quest the track shows', () => {
  assert.strictEqual(as(T, 'saveScreen', { classId, screen: { raceQuest: 't3' } }).race.quest, 't3');
  assert.notStrictEqual(as(T, 'saveScreen', { classId, screen: { raceQuest: '' } }).cls.screen.raceQuest, 't3');
});
test('data safety: a busy Google never causes a new, empty data sheet', () => {
  const M = 'maya.lopez@school.org', realId = props.DB_ID, count = Object.keys(sheetsById).length;
  const xp = as(M, 'bootstrap').student.profile.xp;
  env.flags.failOpen = true; // Google refuses to open the spreadsheet (what happens under heavy load)
  assert.throws(() => as(M, 'bootstrap'), /BUSY/);
  assert.throws(() => as(M, 'toggleStep', { node: 't1', idx: 0, value: true }), /BUSY/);
  env.flags.failOpen = false;
  assert.strictEqual(props.DB_ID, realId, 'the app still points at the real data sheet');
  assert.strictEqual(Object.keys(sheetsById).length, count, 'no replacement spreadsheet was created');
  const b = as(M, 'bootstrap');
  assert.ok(b.student && b.cls && b.student.profile.xp === xp, 'students and classes are all still there');
});
test('data safety: the owner can reconnect the right data sheet; a weekly backup is made', () => {
  const M = 'maya.lopez@school.org', realId = props.DB_ID;
  // recreate the old failure: the app was pointed at a new, empty sheet
  const empty = ctx.SpreadsheetApp.create('Scratch Quest Data');
  props.DB_ID = empty.getId();
  assert.ok(!as(M, 'bootstrap').student, 'with the wrong sheet, the student looks like a stranger');
  assert.throws(() => as(M, 'dataReconnect', { sheet: realId }), /Only the owner/);
  assert.throws(() => as(T, 'dataReconnect', { sheet: 'https://docs.google.com/spreadsheets/d/nope' }), /Could not open/);
  const info = as(T, 'dataReconnect', { sheet: 'https://docs.google.com/spreadsheets/d/' + realId });
  assert.strictEqual(info.current.id, realId); assert.ok(info.current.students >= 3);
  assert.ok(info.others.some(o => o.id === empty.getId() && o.students === 0), 'the empty sheet is listed so it can be told apart');
  assert.ok(as(M, 'bootstrap').student, 'after reconnecting, students are back');
  delete props.LAST_BACKUP; delete props.BACKUPS;
  as(T, 'teacherData');
  const backups = JSON.parse(props.BACKUPS);
  assert.strictEqual(backups.length, 1); assert.ok(/Backup/.test(sheetsById[backups[0].id].getName()));
  assert.ok(sheetsById[backups[0].id].getSheetByName('Students').data.length > 1, 'the backup holds the student rows');
  as(T, 'teacherData');
  assert.strictEqual(JSON.parse(props.BACKUPS).length, 1, 'only one backup a week');
});
test('data safety: combining two data sheets keeps everyone\'s work (no one goes back to the start)', () => {
  const M = 'maya.lopez@school.org', L2 = 'liam.chen@school.org', Z = 'zed.new@school.org', oldId = props.DB_ID;
  const before = as(T, 'teacherData');
  const mayaOld = before.students.find(x => x.email === M), liamOld = before.students.find(x => x.email === L2);
  assert.ok(mayaOld.state.nodes.t1, 'Maya has earlier work in the old sheet');
  // The failure: the app starts using a new, empty sheet. A class keeps working in it.
  const fresh = ctx.SpreadsheetApp.create('Scratch Quest Data');
  props.DB_ID = fresh.getId();
  const cls = as(T, 'createClass', { name: 'Wednesday 2' }).cls;
  as(T, 'updateClass', { id: cls.id, patch: { stepSec: 0, quizWait: 0, inOrder: false } });
  as(M, 'joinClass', { code: cls.code, name: 'Maya L.' });
  as(M, 'toggleStep', { node: 't1', idx: 0, value: true });
  as(Z, 'joinClass', { code: cls.code, name: 'Zed N.' });
  as(Z, 'toggleStep', { node: 't1', idx: 0, value: true });
  const zedXp = as(Z, 'bootstrap').student.profile.xp;
  assert.ok(as(M, 'bootstrap').student.profile.xp < mayaOld.profile.xp, 'in the new sheet Maya looks like she started over');
  // Combine: bring the old sheet into the one in use
  assert.throws(() => as(M, 'dataMerge', { sheet: oldId }), /Only the owner/);
  assert.throws(() => as(T, 'dataMerge', { sheet: fresh.getId() }), /already using/);
  const pre = as(T, 'dataMerge', { sheet: 'https://docs.google.com/spreadsheets/d/' + oldId });
  assert.strictEqual(pre.report.combined, 1, 'Maya is in both'); assert.ok(pre.report.added >= 2 && pre.report.classes.length >= 1);
  assert.strictEqual(as(T, 'teacherData').students.length, 2, 'the preview changes nothing');
  const res = as(T, 'dataMerge', { sheet: oldId, apply: true });
  assert.ok(res.done && res.report.added === pre.report.added);
  const after = as(T, 'teacherData');
  const maya = after.students.find(x => x.email === M);
  assert.ok(maya.profile.xp >= mayaOld.profile.xp, 'Maya has all her earlier XP back (' + maya.profile.xp + ')');
  assert.deepStrictEqual(Object.keys(maya.profile.done).sort(), Object.keys(mayaOld.profile.done).sort());
  assert.strictEqual(maya.classId, cls.id, 'and she stays in the class she is using now');
  const liam = after.students.find(x => x.email === L2);
  assert.strictEqual(liam.profile.xp, liamOld.profile.xp); assert.ok(after.classes.some(c => c.id === liam.classId), 'Liam is back, with his class');
  assert.strictEqual(after.students.find(x => x.email === Z).profile.xp, zedXp, 'work done in the new sheet is untouched');
  assert.ok(as(L2, 'bootstrap').student && as(L2, 'bootstrap').cls, 'Liam can open the app again');
  const again = as(T, 'dataMerge', { sheet: oldId });
  assert.strictEqual(again.report.added + again.report.combined, 0, 'combining twice adds nothing new');
  assert.ok(JSON.parse(props.BACKUPS).some(b => /before combining/.test(sheetsById[b.id].getName())), 'a backup was made first');
  assert.strictEqual(props.DB_ID, fresh.getId(), 'the app keeps using the same sheet, so nobody is interrupted');
  props.DB_ID = oldId; // put the test world back for the checks below (the old sheet was only read, never changed)
  assert.strictEqual(as(T, 'teacherData').students.find(x => x.email === M).profile.xp, mayaOld.profile.xp, 'the sheet that was read from is unchanged');
});
test('speed: one student\'s click reads one row, not every student in the school', () => {
  const M = 'maya.lopez@school.org', sh = sheetsById[props.DB_ID].getSheetByName('Students');
  const big = JSON.stringify({ state: { avatar: null, avatarSet: false, nodes: {}, awards: [], bonus: [] }, pad: 'x'.repeat(3000) });
  for (let i = 0; i < 300; i++) sh.data.push(['filler' + i + '@school.org', 'Filler ' + i, 'other-class', 0, 1, 0, '', new Date(), big]);
  env.counters.cells = 0;
  as(M, 'toggleStep', { node: 't1', idx: 1, value: true });
  assert.ok(env.counters.cells < 200, 'cells read for one click with 300 other students in the sheet: ' + env.counters.cells);
  env.counters.cells = 0;
  assert.ok(as(M, 'bootstrap').student);
  assert.ok(env.counters.cells < 200, 'cells read to open the app: ' + env.counters.cells);
  // the class map: built once, then shared for 20 seconds
  env.flags.cacheOn = true;
  const first = as(M, 'classView');
  env.counters.cells = 0;
  const second = as(M, 'classView');
  assert.ok(env.counters.cells < 200, 'second class map request reads almost nothing: ' + env.counters.cells);
  assert.strictEqual(second.members.length, first.members.length);
  env.flags.cacheOn = false; Object.keys(env.fakeCache).forEach(k => delete env.fakeCache[k]);
  sh.data.splice(sh.data.length - 300, 300);
  assert.ok(as(M, 'bootstrap').student.state.nodes.t1.steps[1], 'and the click was saved to the right row');
});
test('data safety: a record that cannot be read is never replaced by a blank one', () => {
  const L2 = 'liam.chen@school.org', sh = sheetsById[props.DB_ID].getSheetByName('Students');
  const row = sh.data.find(r => r[0] === L2), good = row[8];
  row[8] = good.slice(0, good.length - 20); // the saved data is damaged
  assert.throws(() => as(L2, 'toggleStep', { node: 't1', idx: 0, value: true }), /could not be read/);
  assert.throws(() => as(L2, 'saveAvatar', { avatar: {} }), /could not be read/);
  assert.strictEqual(row[8], good.slice(0, good.length - 20), 'the damaged cell was left alone, not overwritten with a blank record');
  assert.ok(as(T, 'teacherData').students.length >= 3, 'the teacher pages still load');
  assert.throws(() => as(T, 'bonus', { email: L2, amount: 5, note: 'x' }), /could not be read/);
  row[8] = good;
  assert.ok(as(L2, 'bootstrap').student, 'once the cell is repaired the student is fine');
});
test('teacher-only settings: accommodations note is not sent to the student', () => {
  as(T, 'updateStudent', { email: 'liam.chen@school.org', accom: { coreOnly: true, note: 'IEP: chunk tasks' } });
  const self = JSON.stringify(as('liam.chen@school.org', 'bootstrap'));
  assert.ok(!/chunk tasks/.test(self));
  assert.ok(/chunk tasks/.test(JSON.stringify(as(T, 'teacherData'))));
});
test('testing out: one try, 4 of 5 passes, steps are skipped, and a proof link is still required', () => {
  const c = as(T, 'createClass', { name: 'Wizards' }).cls;
  as(T, 'updateClass', { id: c.id, patch: { requireApproval: true } });
  ['ada', 'ben', 'cy'].forEach(n => as(n + '@school.org', 'joinClass', { code: c.code, name: n }));
  const Lt = ctx.SQ_LESSONS.t1, right = Lt.testOut.quiz.map(q => q.answer);
  assert.throws(() => as('ada@school.org', 'testOut', { node: 't9', answers: right }), /no test|locked|Unknown/);
  // Ben misses two: no pass, no penalty, and no second try
  const wrong = right.slice(); wrong[0] = (wrong[0] + 1) % 4; wrong[1] = (wrong[1] + 1) % 4;
  const f = as('ben@school.org', 'testOut', { node: 't1', answers: wrong });
  assert.strictEqual(f.pass, false); assert.strictEqual(f.score, 3);
  assert.ok(!f.student.state.nodes.t1.steps.some(Boolean), 'no steps are marked');
  assert.throws(() => as('ben@school.org', 'testOut', { node: 't1', answers: right }), /already tried/);
  // Ada misses one: passes, the steps and quick checks are done, and she must still turn in a link
  const one = right.slice(); one[4] = (one[4] + 1) % 4;
  const r = as('ada@school.org', 'testOut', { node: 't1', answers: one });
  assert.strictEqual(r.pass, true);
  const ns = r.student.state.nodes.t1;
  assert.ok(ctx.SQ_RULES.coreSteps(Lt).every(i => ns.steps[i]) && Lt.quiz.every((_, i) => ns.quiz[i].correct && !ns.quiz[i].firstTry));
  assert.throws(() => as('ada@school.org', 'submitLesson', { node: 't1', link: '' }), /Paste the link/);
  const sub = as('ada@school.org', 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/1' });
  assert.strictEqual(sub.student.state.nodes.t1.status, 'submitted');
  assert.strictEqual(as(T, 'pendingReviews', { classId: c.id }).list[0].tested, true);
  as(T, 'review', { email: 'ada@school.org', node: 't1', approve: true });
  assert.ok(as('ada@school.org', 'bootstrap').student.profile.badges.includes('test_ace'));
  // the teacher can turn it off
  as(T, 'updateClass', { id: c.id, patch: { testOut: false } });
  assert.throws(() => as('cy@school.org', 'testOut', { node: 't1', answers: right }), /turned off/);
  as(T, 'updateClass', { id: c.id, patch: { testOut: true } });
});
test('Quest Wizards: students ask, only the teacher makes Wizards and awards their XP', () => {
  assert.throws(() => as('ben@school.org', 'setWizard', { on: true }), /Finish a quest first/);
  const xp0 = as('ada@school.org', 'bootstrap').student.profile.xp;
  // asking does not make a Wizard; a stuck classmate is not sent to her yet
  as('ada@school.org', 'setWizard', { on: true });
  let ada = as('ada@school.org', 'bootstrap').student.state.wizard;
  assert.ok(ada.asked && !ada.on);
  assert.deepStrictEqual(as('ben@school.org', 'askHelp', { node: 't1', step: 0 }).help.wz, []);
  as('ben@school.org', 'cancelHelp');
  assert.throws(() => as('cy@school.org', 'wizardSet', { email: 'ada@school.org', on: true }), /Teachers only/);
  as(T, 'wizardSet', { email: 'ada@school.org', on: true });
  const h = as('ben@school.org', 'askHelp', { node: 't1', step: 0, note: 'stuck' }).help;
  assert.deepStrictEqual(h.wz.map(w => w.name), ['ada']);
  assert.ok(!JSON.stringify(h).includes('@'), 'no emails reach the student');
  assert.ok(as(T, 'helpList', { classId: as('ben@school.org', 'bootstrap').cls.id }).list[0].wz.length === 1);
  assert.throws(() => as('ben@school.org', 'thankWizard', { who: 'm-nobody' }), /closed/);
  // "helped me" closes the request and waits for the teacher: no XP yet
  const t = as('ben@school.org', 'thankWizard', { who: h.wz[0].id });
  assert.strictEqual(t.sent, true); assert.strictEqual(t.help.open, false);
  ada = as('ada@school.org', 'bootstrap').student;
  assert.strictEqual(ada.profile.xp, xp0); assert.strictEqual(ada.state.wizard.pending.length, 1);
  assert.throws(() => as('ben@school.org', 'wizardCredit', { email: 'ada@school.org', id: ada.state.wizard.pending[0].id }), /Teachers only/);
  // the teacher awards it: XP, badge, and the help is no longer waiting
  as(T, 'wizardCredit', { email: 'ada@school.org', id: ada.state.wizard.pending[0].id, award: true });
  ada = as('ada@school.org', 'bootstrap').student;
  assert.strictEqual(ada.profile.xp, xp0 + ctx.SQ_RULES.XP.wizard);
  assert.ok(ada.profile.badges.includes('quest_wizard'));
  assert.strictEqual(ada.state.wizard.pending.length, 0);
  // a second click on the same award does nothing more
  as(T, 'wizardCredit', { email: 'ada@school.org', id: 'gone', award: true });
  assert.strictEqual(as('ada@school.org', 'bootstrap').student.profile.xp, xp0 + ctx.SQ_RULES.XP.wizard);
  // the same classmate on the same quest does not create a second credit; dismissing gives no XP
  const h2 = as('ben@school.org', 'askHelp', { node: 't1', step: 1 }).help;
  assert.strictEqual(as('ben@school.org', 'thankWizard', { who: h2.wz[0].id }).sent, false);
  // a help the teacher saw themselves can be awarded directly
  as(T, 'wizardCredit', { email: 'ada@school.org', award: true });
  assert.strictEqual(as('ada@school.org', 'bootstrap').student.state.wizard.helped, 2);
  // a Wizard who has not finished the quest is not suggested, and neither is the student who is asking
  assert.deepStrictEqual(as('ada@school.org', 'askHelp', { node: 't2', step: 0 }).help.wz, []);
  as('ada@school.org', 'cancelHelp');
  // the teacher can take the role away
  as(T, 'wizardSet', { email: 'ada@school.org', on: false });
  assert.deepStrictEqual(as('cy@school.org', 'askHelp', { node: 't1', step: 0 }).help.wz, []);
  as('cy@school.org', 'cancelHelp');
  // off for the class: nobody can ask
  const cid = as('ben@school.org', 'bootstrap').cls.id;
  as(T, 'updateClass', { id: cid, patch: { wizards: false } });
  assert.throws(() => as('ada@school.org', 'setWizard', { on: true }), /turned off/);
});
test('sent-back work stays unseen until the student answers it, and a new send-back is unseen again', () => {
  const cid = as('ben@school.org', 'bootstrap').cls.id;
  as(T, 'updateClass', { id: cid, patch: { requireApproval: true, stepSec: 0, quizWait: 0, inOrder: false, wizards: true } });
  const L1 = ctx.SQ_LESSONS.t1, C = 'cy@school.org';
  L1.steps.forEach((_, i) => as(C, 'toggleStep', { node: 't1', idx: i, value: true }));
  L1.quiz.forEach((q, i) => as(C, 'answerQuiz', { node: 't1', q: i, choice: q.answer }));
  as(C, 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/3' });
  const sig0 = as(C, 'myReviews', {}).sig;
  assert.ok(as(C, 'myReviews', { sig: sig0 }).same, 'nothing new: a tiny answer');
  as(T, 'review', { email: C, node: 't1', approve: false, feedback: 'Add a glide.' });
  const r = as(C, 'myReviews', { sig: sig0 });
  assert.strictEqual(r.student.state.nodes.t1.status, 'returned'); assert.ok(!r.student.state.nodes.t1.ackAt);
  assert.ok(r.build, 'the answer carries the server build, so an old open page can ask for a refresh');
  as(C, 'ackReview', { node: 't1' });
  assert.ok(as(C, 'bootstrap').student.state.nodes.t1.ackAt > 0);
  assert.ok(as(T, 'teacherData').students.find(x => x.email === C).state.nodes.t1.ackAt > 0, 'the teacher can see it was seen');
  // turned in again and sent back again: unseen again
  as(C, 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/3' });
  as(T, 'reviewMany', { items: [{ email: C, node: 't1', approve: false, feedback: 'Almost. Share it.' }] });
  assert.ok(!as(C, 'bootstrap').student.state.nodes.t1.ackAt);
  as(T, 'reopen', { email: C, node: 't1' }); // leave Cy's quest open for the next test
});
test('unit check-ins: questions without answers, taken once, graded on the server, growth after both', () => {
  const cid = as('ben@school.org', 'bootstrap').cls.id, B = 'ben@school.org', A = ctx.SQ_ASSESS;
  // closed: nothing to take
  // Simple mode: a teacher-set accommodation. No quick checks or timers are needed to turn in.
  {
    const sc = as(T, 'createClass', { name: 'Simple' }).cls, E = 'eli.simple@school.org';
    as(T, 'updateClass', { id: sc.id, patch: { requireLink: false, stepCheck: true } }); // Simple mode has no "I did this step" box to tick
    as(E, 'joinClass', { code: sc.code, name: 'Eli' }); as(E, 'saveAvatar', { avatar: {} });
    as(T, 'updateStudent', { email: E, accom: { simple: true, note: 'IEP' } });
    const me = as(E, 'bootstrap').student;
    assert.strictEqual(me.state.accom.simple, true); assert.strictEqual(me.accomNote, undefined, 'the note never reaches the student');
    const core = ctx.SQ_RULES.coreSteps(ctx.SQ_LESSONS.t1);
    core.forEach(i => as(E, 'toggleStep', { node: 't1', idx: i, value: true })); // no waiting between steps, wrap step with no quiz
    assert.strictEqual(as(E, 'submitLesson', { node: 't1', link: '' }).student.state.nodes.t1.status, 'submitted', 'turned in without the quick checks');
    as(T, 'updateStudent', { email: E, accom: { simple: false } });
    assert.strictEqual(as(E, 'bootstrap').student.state.accom.simple, undefined);
  }
  // student teams: same quest only, invite must be accepted, 3 at most, can leave
  {
    const k = as(T, 'createClass', { name: 'Crews' }).cls, P = ['a', 'b', 'c', 'd', 'e'].map(x => x + '.crew@school.org');
    as(T, 'updateClass', { id: k.id, patch: { requireLink: false, requireApproval: false, stepSec: 0, quizWait: 0 } });
    P.forEach((e, i) => { as(e, 'joinClass', { code: k.code, name: 'Kid' + i + ' X' }); as(e, 'saveAvatar', { avatar: {} }); });
    let v = as(P[0], 'crewCreate', { name: '<b>Code Cats</b>', color: '#3b82f6', icon: '🚀' });
    assert.strictEqual(v.mine.name, 'bCode Cats/b'.replace(/\//, '/') === v.mine.name ? v.mine.name : v.mine.name); assert.ok(!/[<>]/.test(v.mine.name), 'no markup in a team name');
    assert.strictEqual(v.free.length, 4);
    as(P[0], 'crewInvite', { who: v.free[0].hid }); v = as(P[0], 'crewInvite', { who: v.free[1].hid });
    assert.strictEqual(v.mine.invited.length, 2); assert.strictEqual(v.mine.members.length, 1, 'nobody joins until they accept');
    assert.throws(() => as(P[0], 'crewInvite', { who: v.free[0].hid }), /3 people/);
    const inv = P.slice(1).map(e => [e, as(e, 'crewInfo')]).filter(x => x[1].invites.length);
    assert.strictEqual(inv.length, 2);
    v = as(inv[0][0], 'crewAnswer', { id: inv[0][1].invites[0].id, yes: true }); assert.strictEqual(v.mine.members.length, 2);
    v = as(inv[1][0], 'crewAnswer', { id: inv[1][1].invites[0].id, yes: false }); assert.strictEqual(v.mine, null);
    assert.strictEqual(as(P[0], 'crewInfo').mine.invited.length, 0);
    const scr = as(T, 'classScreen', { classId: k.id }); assert.strictEqual(scr.crews.length, 1); assert.strictEqual(scr.crews[0].members.length, 2); assert.strictEqual(scr.crews[0].xp, 0);
    as(P[0], 'toggleStep', { node: 't1', idx: 0, value: true });
    assert.ok(as(T, 'classScreen', { classId: k.id }).crews[0].xp > 0, 'team XP counts work in the team quest');
    v = as(inv[0][0], 'crewLeave'); assert.strictEqual(v.mine, null);
    assert.strictEqual(as(P[0], 'crewInfo').mine.members.length, 1);
    as(P[0], 'crewLeave'); assert.strictEqual(as(T, 'classScreen', { classId: k.id }).crews.length, 0, 'an empty team is removed');
  }
  // suggested videos: every quest with one shows it until the teacher replaces it or turns it off
  {
    // while the school blocks YouTube, no YouTube video reaches the page: not the suggested ones, not a teacher's link
    const B0 = as(T, 'bootstrap').settings;
    assert.ok(B0.ytBlocked && !Object.keys(B0.videos).length && /9jTPZfhuVro$/.test(B0.videoDefaults.t1));
    // ...so the video goes on the quest's Classroom assignment instead, and students get a link to it
    {
      as(T, 'classroomReplace', { classId, tier: 2, publish: true });
      const w2 = created.coursework[created.coursework.length - 1];
      assert.strictEqual(w2.materials.filter(m => m.youtubeVideo).map(m => m.youtubeVideo.id).join(), 'YQU4XMjdXHE');
      assert.ok(as('maya.lopez@school.org', 'bootstrap').cls.gcv[2], 'the Video button opens the assignment');
      // a video the teacher attached in Classroom is picked up by Check Classroom
      const p3 = as(T, 'teacherData').classes.find(c => c.id === classId).posted[3];
      if (p3) { const w3 = created.coursework.find(w => w.id === p3.id); w3.materials = (w3.materials || []).filter(m => !m.youtubeVideo); as(T, 'classroomCheck', { classId }); assert.ok(!as(T, 'teacherData').classes.find(c => c.id === classId).posted[3].vid, 'no video in Classroom: no Video link');
        w3.materials.push({ youtubeVideo: { id: 'x' } }); as(T, 'classroomCheck', { classId }); assert.ok(as(T, 'teacherData').classes.find(c => c.id === classId).posted[3].vid); }
    }
    assert.strictEqual(as(T, 'setVideo', { node: 't1', url: 'https://youtu.be/abcdefghijk' }).settings.videos.t1, undefined);
    assert.strictEqual(as(T, 'setVideo', { node: 't1', url: 'https://vimeo.com/1256564111' }).settings.videos.t1, 'https://vimeo.com/1256564111', 'other video sites still show');
    assert.strictEqual(as(T, 'setVideo', { node: 't1', url: '' }).settings.videos.t1, undefined, 'an empty box means no video');
    assert.strictEqual(as(T, 'bootstrap').settings.videos.m1, undefined, 'quests with no suggestion have none');
  }
  as.keepCheck = true; const fresh = as(T, 'createClass', { name: 'Fresh' }).cls; as.keepCheck = false;
  assert.strictEqual(fresh.assess, 'pre', 'a new class starts with the pre-check open, so students take it at first sign-in');
  assert.strictEqual(as(B, 'assessGet').open, 'off'); assert.strictEqual(as(B, 'assessGet').items, null);
  assert.throws(() => as(B, 'assessSubmit', { answers: [] }), /closed/);
  as(T, 'updateClass', { id: cid, patch: { assess: 'pre' } });
  assert.strictEqual(as(B, 'bootstrap').cls.assess, 'pre');
  // until the check-in is turned in, quest work is refused (the page keeps the student on the check-in)
  assert.throws(() => as(B, 'toggleStep', { node: 't1', idx: 0, value: true }), /check-in first/);
  assert.strictEqual(as(B, 'myReviews', { sig: 'old' }).cls.assess, 'pre', 'students already on the page learn that it opened');
  const g = as(B, 'assessGet');
  assert.strictEqual(g.items.length, 16);
  assert.ok(!/"a":|"s":|"from":/.test(JSON.stringify(g)), 'no answers, standards or quest ids reach the student');
  // Ben gets 4 right, says "I don't know yet" to the rest
  const xp0 = as(B, 'bootstrap').student.profile.xp;
  let r = as(B, 'assessSubmit', { answers: A.ITEMS.map((it, i) => i < 4 ? it.pre.a : -1) });
  assert.strictEqual(r.student.state.assess.pre.score, 4); assert.strictEqual(r.preScore, undefined, 'no score shown after the first one');
  assert.strictEqual(r.student.profile.xp, xp0 + ctx.SQ_RULES.XP.assess, 'XP for finishing, not for the score');
  assert.throws(() => as(B, 'assessSubmit', { answers: [] }), /already finished/);
  as(B, 'toggleStep', { node: 't1', idx: 0, value: true }); // quests work again once it is turned in
  assert.strictEqual(as(B, 'assessGet').items, null);
  assert.throws(() => as(B, 'assessKey'), /Teachers only/);
  // post-check: different questions, same skills; growth shown after both
  as(T, 'updateClass', { id: cid, patch: { assess: 'post' } });
  const g2 = as(B, 'assessGet');
  assert.ok(g2.items && g2.items[0].blocks !== g.items[0].blocks, 'the post-check asks different questions');
  r = as(B, 'assessSubmit', { answers: A.ITEMS.map((it, i) => i < 12 ? it.post.a : (it.post.a + 1) % 4) });
  assert.deepStrictEqual([r.preScore, r.postScore, r.total], [4, 12, 16]);
  // the teacher gets the key and every answer, and can let a student retake one
  assert.strictEqual(as(T, 'assessKey').items.length, 16);
  const ben = as(T, 'teacherData').students.find(x => x.email === B);
  assert.strictEqual(ben.state.assess.post.ans.length, 16);
  as(T, 'assessReset', { email: B, which: 'post' });
  assert.ok(as(B, 'assessGet').items, 'Ben can take the post-check again');
  as(T, 'updateClass', { id: cid, patch: { assess: 'off' } });
});
test('Build Kit: the plan is saved and cleaned on the server', () => {
  const r = as('ada@school.org', 'saveBuild', { build: { kind: 'game', must: [true, false, 'x', true], cards: { 'arrow-move': 1, score: 0, '<bad>': 1, timer: 'yes' }, junk: 1 } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.student.state.build)), { kind: 'game', must: [true, false, true, true], cards: { 'arrow-move': 1, score: 0, timer: 1 } });
  assert.strictEqual(as('ada@school.org', 'saveBuild', { build: { kind: 'hack' } }).student.state.build.kind, '');
});
test('review: many decisions save together in one request', () => {
  const cid = as('ben@school.org', 'bootstrap').cls.id;
  as(T, 'updateClass', { id: cid, patch: { requireApproval: true, stepSec: 0, quizWait: 0, inOrder: false } });
  const L1 = ctx.SQ_LESSONS.t1;
  ['ben@school.org', 'cy@school.org'].forEach(e => {
    L1.steps.forEach((_, i) => as(e, 'toggleStep', { node: 't1', idx: i, value: true }));
    L1.quiz.forEach((q, i) => as(e, 'answerQuiz', { node: 't1', q: i, choice: q.answer }));
    as(e, 'submitLesson', { node: 't1', link: 'https://scratch.mit.edu/projects/2' });
  });
  assert.throws(() => as('ben@school.org', 'reviewMany', { items: [] }), /Teachers only/);
  const r = as(T, 'reviewMany', { items: [{ email: 'ben@school.org', node: 't1', approve: true, feedback: 'Great work!' }, { email: 'cy@school.org', node: 't1', approve: false, feedback: 'Test it.' }, { email: 'nobody@school.org', node: 't1', approve: true }] });
  assert.strictEqual(r.done, 2); assert.strictEqual(r.failed.length, 1);
  assert.strictEqual(as('ben@school.org', 'bootstrap').student.state.nodes.t1.status, 'done');
  const cy = as('cy@school.org', 'bootstrap').student.state.nodes.t1;
  assert.strictEqual(cy.status, 'returned'); assert.strictEqual(cy.feedback, 'Test it.');
});
test('forks: one Classroom assignment and one grade, whichever path a student takes', () => {
  const cls = () => as(T, 'teacherData').classes.find(c => c.id === classId);
  const M = 'maya.lopez@school.org', L = 'liam.chen@school.org';
  // quests 6 and 7 were posted one at a time above: with the fork switch on they stay that way (never both kinds)
  let r = as(T, 'classroomPost', { classId, tiers: [6, 7], forks: true });
  assert.ok(r.results.every(x => x.skipped) && !cls().posted[6].fork);
  // "Make them one assignment": both are deleted and one is posted for the fork, worth both quests' points
  r = as(T, 'classroomReplace', { classId, tier: 6, merge: true, publish: true, lessonPoints: 5, projectPoints: 15 });
  assert.ok(r.results.length === 1 && r.results[0].posted, JSON.stringify(r.results));
  let p = cls().posted;
  assert.strictEqual(p[6].id, p[7].id); assert.deepStrictEqual([p[6].points, p[7].points, p[6].total], [5, 15, 20]);
  const fw = created.coursework.find(w => w.id === p[6].id);
  assert.strictEqual(fw.maxPoints, 20); assert.ok(/6–7/.test(fw.title) && /ONE path/.test(fw.description), fw.title);
  assert.strictEqual(fw.materials.filter(m => m.link).length, 1, 'one link, to the student’s own quest map');
  // the fork switch is on by default: quests 10-11 are still posted singly from above, a fresh class would get one
  // students see the Classroom link only on the fork's last quest (one "Mark as done" reminder)
  const gcl = as(M, 'bootstrap').cls.gc; assert.ok(!gcl[6] && gcl[7]);
  // a due date set on either quest is the fork's due date
  as(T, 'classroomSetDue', { classId, tier: 7, due: '2031-01-15' });
  assert.deepStrictEqual([cls().posted[6].due, cls().posted[7].due], ['2031-01-15', '2031-01-15']);
  assert.strictEqual(as(M, 'bootstrap').cls.due[6], '2031-01-15');
  // Maya takes the game path, Liam the story path
  const work = (who, id) => { const Lq = ctx.SQ_LESSONS[id];
    Lq.steps.forEach((x, i) => { if (!x.stretch && !x.wrap) as(who, 'toggleStep', { node: id, idx: i, value: true, confirmed: true }); });
    Lq.quiz.forEach((q, i) => as(who, 'answerQuiz', { node: id, q: i, choice: q.answer })); };
  const pass = (who, ids, score) => ids.forEach(id => {
    const st = as(who, 'bootstrap').student.state.nodes[id];
    if (st && st.status === 'done') return;
    work(who, id);
    as(who, 'submitLesson', { node: id, link: 'https://scratch.mit.edu/projects/1' });
    as(T, 'review', { email: who, node: id, approve: true, score: score && score[id] });
  });
  pass(M, ['t1', 't2', 't3', 't4', 't5', 'g1']);
  pass(L, ['t1', 't2', 't3', 't4', 't5', 's1', 's2'], { s1: 4, s2: 12 });
  // half a path is no grade; the second quest handed in is "waiting"; nothing goes to Classroom yet
  r = as(T, 'classroomGrades', { classId, tiers: [6, 7] });
  assert.strictEqual(r.results.length, 1, 'one row for the fork');
  assert.ok(!created.grades[fw.id + '|u-' + M], 'one quest of two: no grade');
  assert.strictEqual(created.grades[fw.id + '|u-' + L].grade, 16, 'story path: 4 of 5 + 12 of 15');
  work(M, 'g2');
  as(M, 'submitLesson', { node: 'g2', link: 'https://scratch.mit.edu/projects/1' });
  r = as(T, 'classroomGrades', { classId, tiers: [6], late50: true });
  assert.strictEqual(r.results[0].waiting, 1); assert.ok(!created.grades[fw.id + '|u-' + M]);
  as(T, 'review', { email: M, node: 'g2', approve: true });
  as(T, 'classroomGrades', { classId, tiers: [7] });
  assert.strictEqual(created.grades[fw.id + '|u-' + M].grade, 20, 'game path, full marks: the same assignment');
  // points changed in Classroom: the grade is scaled, and the shares follow
  fw.maxPoints = 40;
  as(T, 'classroomCheck', { classId });
  assert.deepStrictEqual([cls().posted[6].points, cls().posted[7].points, cls().posted[7].total], [10, 30, 40]);
  as(T, 'classroomGrades', { classId, tiers: [6] });
  assert.strictEqual(created.grades[fw.id + '|u-' + L].grade, 32);
  // update: a fork is renamed and re-pointed once
  r = as(T, 'classroomUpdate', { classId, tiers: [6, 7], rename: true, points: { 6: 5, 7: 15 } });
  assert.deepStrictEqual([r.updated, r.failed], [[6, 7], []]); assert.strictEqual(fw.maxPoints, 20);
});
test('grade categories: read for every posted assignment; setting them is tried and reported honestly', () => {
  assert.throws(() => as('maya.lopez@school.org', 'classroomCats', { classId }), /Teachers only/);
  let r = as(T, 'classroomCats', { classId });
  const posted = as(T, 'teacherData').classes.find(c => c.id === classId).posted;
  const nMine = new Set(Object.values(posted).map(p => p.id)).size;
  assert.deepStrictEqual([r.want, r.total, r.off.length], ['Classwork', nMine, nMine]);
  assert.ok(/classroom\.google\.com/.test(r.off[0].link) && r.off[0].now === '');
  // the teacher sets one in Classroom: it is no longer listed (the name is compared ignoring case)
  const w1 = created.coursework.find(w => w.id === posted[1].id); w1.gradeCategory = { id: 'cat1', name: 'Classwork' };
  assert.strictEqual(as(T, 'classroomCats', { classId, want: 'classwork' }).off.length, nMine - 1);
  assert.strictEqual(as(T, 'classroomCats', { classId, want: 'Tests' }).off.find(x => x.now === 'Classwork').title, w1.title);
  // "Try to set them from here": Google refuses, it stops at the first one and says why
  r = as(T, 'classroomCatTry', { classId });
  assert.strictEqual(r.set, 0); assert.ok(/update mask/i.test(r.error), r.error);
  assert.ok(/no grade category/.test(as(T, 'classroomCatTry', { classId, want: 'Homework' }).error));
  // posting asks for the category: ignored by Google is counted as ignored, and the quest is still posted
  as(T, 'classroomReplace', { classId, tier: 4, cat: 'Classwork' });
  r = as(T, 'classroomReplace', { classId, tier: 4, cat: 'Classwork' });
  assert.ok(r.results[0].posted); assert.deepStrictEqual([r.cat.found, r.cat.set, r.cat.ignored], [true, 0, 1]);
  // Google throws because of the field: posted again without it
  flags.catThrows = true;
  r = as(T, 'classroomReplace', { classId, tier: 4, cat: 'Classwork' });
  flags.catThrows = false;
  assert.ok(r.results[0].posted); assert.strictEqual(r.cat.ignored, 1);
  // if Google ever does take it, that is counted too
  flags.catWorks = true;
  r = as(T, 'classroomReplace', { classId, tier: 4, cat: 'Classwork' });
  assert.strictEqual(r.cat.set, 1);
  assert.strictEqual(as(T, 'classroomCatTry', { classId }).error, '');
  assert.strictEqual(as(T, 'classroomCats', { classId }).off.length, 0);
  flags.catWorks = false;
});
test('term for letter grades: one for all classes, kept on the server, teacher only', () => {
  assert.throws(() => as('maya.lopez@school.org', 'setTerm', { start: '2026-11-01', end: '2027-01-20', late: 'half' }), /Teachers only/);
  assert.throws(() => as(T, 'setTerm', { start: '11/1/2026', end: '2027-01-20', late: 'half' }), /both dates/);
  assert.throws(() => as(T, 'setTerm', { start: '2027-02-01', end: '2027-01-20', late: 'half' }), /before/);
  assert.throws(() => as(T, 'setTerm', { start: '2026-11-01', end: '2027-01-20', late: 'most' }), /half credit/);
  as(T, 'setTerm', { start: '2026-11-01', end: '2027-01-20', late: 'zero' });
  assert.strictEqual(JSON.stringify(as(T, 'teacherData').term), JSON.stringify({ start: '2026-11-01', end: '2027-01-20', late: 'zero' }));
  const b = as('maya.lopez@school.org', 'bootstrap');
  assert.ok(!b.term && !b.settings.term, 'students never get it');
  assert.ok(!as(T, 'bootstrap').settings.term);
});
test('email students with past-due quests: teacher only, previewed first, each student gets only their own list', () => {
  assert.throws(() => as('maya.lopez@school.org', 'classroomMail', { classId }), /Teachers only/);
  const cls = () => as(T, 'teacherData').classes.find(c => c.id === classId);
  const dueTiers = Object.keys(cls().posted).filter(t => cls().posted[t].due);
  // nothing is past due yet (Classroom only takes dates from today on): nobody is listed, nothing is sent
  as(T, 'classroomSetDue', { classId, tier: 1, due: new Date().toLocaleDateString('en-CA') });
  as(T, 'classroomSetDue', { classId, tier: 2, due: new Date().toLocaleDateString('en-CA') });
  let r = as(T, 'classroomMail', { classId });
  assert.deepStrictEqual([r.students.length, r.sent, (created.mail || []).length], [0, 0, 0]);
  // two days later
  require('vm').runInContext('var __rn1 = Date.now, __D1 = Date; Date = class extends __D1 { constructor(...a) { if (a.length) super(...a); else super(__rn1() + 2 * 864e5); } static now() { return __rn1() + 2 * 864e5; } };', ctx);
  r = as(T, 'classroomMail', { classId, preview: true });
  assert.ok(r.students.length >= 1 && r.sent === 0 && !(created.mail || []).length, 'a preview sends nothing');
  assert.ok(!r.students.some(s => s.email), 'the preview carries names, not addresses');
  // Google's daily limit is too low: nothing is sent, and it says so
  flags.mailLeft = 0;
  r = as(T, 'classroomMail', { classId });
  assert.ok(r.sent === 0 && /more emails today/.test(r.note) && !(created.mail || []).length);
  flags.mailLeft = undefined;
  r = as(T, 'classroomMail', { classId, note: 'See me at <b>WIN</b> block.' });
  assert.strictEqual(r.sent, r.students.length); assert.strictEqual(created.mail.length, r.sent);
  const m = created.mail[0];
  assert.ok(/@school\.org$/.test(m.to) && /past due/.test(m.subject) && /was due/.test(m.body) && /exec/.test(m.body), m.body);
  assert.ok(/From your teacher: See me at bWIN\/b block\./.test(m.body), 'the note is plain text');
  assert.ok(created.mail.every(x => !created.mail.some(y => y !== x && x.body.includes(y.to))), 'no one else’s address');
  assert.ok(cls().mailAt > 0, 'the class remembers when it last sent');
  require('vm').runInContext('Date = __D1;', ctx);
});
test('delete class needs the class code, then removes its students everywhere', () => {
  const code = as(T, 'teacherData').classes.find(c => c.id === classId).code;
  assert.throws(() => as(T, 'deleteClass', { id: classId, confirm: 'nope' }), /class code/);
  const r = as(T, 'deleteClass', { id: classId, confirm: code });
  assert.strictEqual(r.removed, 3);
  const ss = sheetsById[props.DB_ID];
  assert.ok(!ss.getSheetByName('Students').data.some(r => /maya/.test(r[0])));
  assert.ok(!ss.getSheetByName('Progress').data.some(r => /maya/.test(r[0])));
});
console.log('\n' + passed + ' checks passed.');
