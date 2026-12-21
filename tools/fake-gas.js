// Fake Google Apps Script environment (Sheets, Classroom, Session, Properties, Lock, HtmlService)
// that loads the built files from dist/apps-script. Used by the test scripts.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const dir = path.join(__dirname, '..', 'dist', 'apps-script');
function makeEnv() {
// ---------------- fake Google services ----------------
let currentEmail = 'teacher@school.org';
const OWNER = 'teacher@school.org';
const props = {};
const flags = { failOpen: false };
const counters = { cells: 0, finds: 0 };
const fakeCache = {};
const sheetsById = {};
function makeSheet(name) {
  const data = [];
  const sh = {
    name, data,
    getLastRow: () => data.length,
    getRange: (r, c, nr, nc) => ({
      getValues: () => { counters.cells += nr * nc; const out = []; for (let i = 0; i < nr; i++) { const row = data[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] === undefined ? '' : row[c - 1 + j])); } return out; },
      setValues: (vals) => { vals.forEach((row, i) => { data[r - 1 + i] = data[r - 1 + i] || []; row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; }); }); return sh.getRange(r, c, nr, nc); },
      setFontWeight: () => {},
      createTextFinder: (text) => { counters.finds++; const f = { matchEntireCell: () => f, matchCase: () => f, findNext: () => { for (let i = 0; i < nr; i++) { const v = (data[r - 1 + i] || [])[c - 1]; if (String(v).toLowerCase() === String(text).toLowerCase()) return { getRow: () => r + i }; } return null; } }; return f; }
    }),
    appendRow: (row) => { data.push(row.slice()); },
    deleteRow: (r) => { data.splice(r - 1, 1); },
    setFrozenRows: () => {}
  };
  return sh;
}
function makeSpreadsheet(id, name) {
  const sheets = [makeSheet('Sheet1')];
  return {
    id, name, sheets,
    getName: () => name,
    copy: (n) => { const nid = 'sheet' + (Object.keys(sheetsById).length + 1); const c = makeSpreadsheet(nid, n); c.sheets.length = 0; sheets.forEach(sh => { const k = makeSheet(sh.name); sh.data.forEach(r => k.data.push(r.slice())); c.sheets.push(k); }); return (sheetsById[nid] = c); },
    getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
    getSheetByName: (n) => sheets.find(s => s.name === n) || null,
    insertSheet: (n) => { const s = makeSheet(n); sheets.push(s); return s; },
    getSheets: () => sheets.slice(),
    deleteSheet: (s) => { sheets.splice(sheets.indexOf(s), 1); }
  };
}
const created = { coursework: [], topics: [], grades: {} };
const COURSES = [
  { id: '111', name: '6th Grade CS', section: 'Period 3', alternateLink: 'https://classroom.google.com/c/111' },
  { id: '222', name: '6th Grade CS', section: 'Period 5', alternateLink: 'https://classroom.google.com/c/222' }
];
const ROSTER = {
  '111': [
    { profile: { emailAddress: 'maya.lopez@school.org', name: { givenName: 'Maya', familyName: 'Lopez', fullName: 'Maya Lopez' } } },
    { profile: { emailAddress: 'liam.chen@school.org', name: { givenName: 'Liam', familyName: 'Chen', fullName: 'Liam Chen' } } },
    { profile: { emailAddress: 'ava.smith@school.org', name: { givenName: 'Ava', familyName: 'Smith', fullName: 'Ava Smith' } } }
  ],
  '222': [{ profile: { emailAddress: 'noah.k@school.org', name: { givenName: 'Noah', familyName: 'Kim' } } }]
};
const ctx = {
  console,
  Logger: { log: () => {} },
  SpreadsheetApp: {
    create: (name) => { const id = 'sheet' + (Object.keys(sheetsById).length + 1); return (sheetsById[id] = makeSpreadsheet(id, name)); },
    openById: (id) => { if (flags.failOpen) throw new Error('Service Spreadsheets failed while accessing document'); if (!sheetsById[id]) throw new Error('not found'); return sheetsById[id]; },
    openByUrl: (u) => { const id = String(u).split('/d/')[1]; if (!sheetsById[id]) throw new Error('not found'); return sheetsById[id]; },
    flush: () => {}
  },
  CacheService: { getScriptCache: () => ({ getAll: () => ({}), get: (k) => (k in fakeCache ? fakeCache[k] : null), put: (k, v) => { if (flags.cacheOn) fakeCache[k] = v; } }) },
  Utilities: { sleep: () => {}, base64Encode: (b) => Buffer.from(String(b)).toString('base64'), computeDigest: (a, t) => t, DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 }, formatDate: (d) => d.toISOString().slice(0, 10) },
  LanguageApp: { translate: (t, from, to) => '[' + to + '] ' + t },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
  Session: { getActiveUser: () => ({ getEmail: () => currentEmail }), getEffectiveUser: () => ({ getEmail: () => OWNER }) },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, tryLock: () => true, releaseLock: () => {} }) },
  MailApp: { sendEmail: (to, subject, body, o) => { if (flags.mailFail === to) throw new Error('Invalid email'); created.mail = created.mail || []; created.mail.push({ to, subject, body, o }); }, getRemainingDailyQuota: () => flags.mailLeft === undefined ? 100 : flags.mailLeft },
  ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/a/macros/school.org/s/ABC/exec' }) },
  HtmlService: { createHtmlOutputFromFile: () => { const o = { setTitle: () => o, addMetaTag: () => o, setFaviconUrl: () => o }; return o; } },
  Classroom: {
    Courses: {
      list: (q) => { assert.strictEqual(q.teacherId, 'me'); return { courses: COURSES }; },
      get: (id) => { const c = COURSES.find(x => String(x.id) === String(id)); if (!c) throw new Error('Requested entity was not found.'); return Object.assign({ courseState: flags.archived === String(id) ? 'ARCHIVED' : 'ACTIVE', gradebookSettings: { gradeCategories: [{ id: 'cat1', name: 'Classwork' }, { id: 'cat2', name: 'Tests' }] } }, c); },
      Students: {
        // paginate one student per page to exercise nextPageToken handling
        list: (courseId, q) => { const all = (ROSTER[courseId] || []).map(x => Object.assign({ userId: 'u-' + ((x.profile || {}).emailAddress || 'hidden') }, x)); const i = q.pageToken ? Number(q.pageToken) : 0; return { students: all.slice(i, i + 1), nextPageToken: i + 1 < all.length ? String(i + 1) : undefined }; }
      },
      Topics: {
        list: (courseId) => ({ topic: created.topics.filter(t => t.courseId === courseId) }),
        create: (body, courseId) => { const t = { courseId, name: body.name, topicId: 'topic' + (created.topics.length + 1) }; created.topics.push(t); return t; }
      },
      CourseWork: {
        create: (cw, courseId) => { if (flags.flaky > 0) { flags.flaky--; throw new Error('API call to classroom.courses.courseWork.create failed with error: The service is currently unavailable.'); } if (flags.archived === String(courseId)) throw new Error('API call to classroom.courses.courseWork.create failed with error: Precondition check failed.'); if (cw.topicId && !created.topics.some(t => t.topicId === cw.topicId)) throw new Error('API call to classroom.courses.courseWork.create failed with error: Requested entity was not found.'); if (cw.gradeCategory && flags.catThrows) throw new Error('Invalid JSON payload received. Unknown name gradeCategory'); const id = 'cw' + (created.cwSeq = (created.cwSeq || 0) + 1); const rec = Object.assign({ courseId, id }, cw); if (!flags.catWorks) delete rec.gradeCategory; else if (rec.gradeCategory) rec.gradeCategory = { id: rec.gradeCategory.id, name: 'Classwork' }; rec.alternateLink = 'https://classroom.google.com/c/' + courseId + '/a/' + id; created.coursework.push(rec); return { id, alternateLink: rec.alternateLink, gradeCategory: rec.gradeCategory }; },
        list: (courseId) => ({ courseWork: created.coursework.filter(w => w.courseId === courseId).map(w => w.gradeCategory && !w.gradeCategory.name ? Object.assign({}, w, { gradeCategory: { id: w.gradeCategory.id, name: w.gradeCategory.id === 'cat1' ? 'Classwork' : 'Tests' } }) : w) }),
        patch: (body, courseId, id, q) => { const w = created.coursework.find(c => c.id === id); if (!w) throw new Error('Requested entity was not found.'); if (flags.refuse) throw new Error('API call to classroom.courses.courseWork.patch failed with error: Precondition check failed.'); if (flags.foreignWork) throw new Error('@ProjectPermissionDenied The Developer Console project is not permitted to make this request.'); if (/gradeCategory/.test(q.updateMask) && !flags.catWorks) throw new Error('API call to classroom.courses.courseWork.patch failed with error: Invalid update mask: gradeCategory'); q.updateMask.split(',').forEach(k => { if (body[k] === undefined) delete w[k]; else w[k] = body[k]; }); return w; },
        remove: (courseId, id) => { const i = created.coursework.findIndex(c => c.id === id); if (i < 0) throw new Error('Requested entity was not found.'); if (flags.foreignWork) throw new Error('@ProjectPermissionDenied The Developer Console project is not permitted to make this request.'); created.coursework.splice(i, 1); },
        get: (courseId, id) => { if (flags.getDenied) throw new Error('API call to classroom.courses.courseWork.get failed with error: The caller does not have permission'); const w = created.coursework.find(c => c.id === id); if (!w) throw new Error('not found'); return w; },
        // a pretend gradebook: one submission per rostered student; flags.foreignWork makes Google refuse grading
        StudentSubmissions: {
          list: (courseId, cwId) => ({ studentSubmissions: (ROSTER[courseId] || []).filter(x => x.profile.emailAddress).map(x => { const uid = 'u-' + x.profile.emailAddress, g = created.grades[cwId + '|' + uid] || {}; return { id: cwId + '|' + uid, userId: uid, state: g.state || 'CREATED', assignedGrade: g.grade }; }) }),
          patch: (body, courseId, cwId, subId, q) => { if (flags.foreignWork) throw new Error('@ProjectPermissionDenied The Developer Console project is not permitted to make this request.'); assert.strictEqual(q.updateMask, 'draftGrade,assignedGrade'); (created.grades[subId] = created.grades[subId] || {}).grade = body.assignedGrade; counters.gradePatches = (counters.gradePatches || 0) + 1; return {}; },
          return: (body, courseId, cwId, subId) => { (created.grades[subId] = created.grades[subId] || {}).state = 'RETURNED'; return {}; }
        }
      }
    }
  }
};
// HtmlService that reads the built HTML files, like the Apps Script editor would hold them
const htmlFile = (name, files) => { const f = path.join(dir, name + '.html'); if (files && !files.includes(name)) throw new Error('No HTML file named ' + name + ' was found.'); if (!fs.existsSync(f)) throw new Error('No HTML file named ' + name + ' was found.'); return fs.readFileSync(f, 'utf8'); };
const out = (content) => { const o = { content, getContent: () => content, setTitle: () => o, addMetaTag: () => o, setFaviconUrl: () => o }; return o; };
ctx.__files = null; // optional allow-list to simulate missing files
ctx.HtmlService = {
  createHtmlOutputFromFile: (n) => out(htmlFile(n, ctx.__files).replace(/<!--[\s\S]*?-->/g, '')), // Google strips HTML comments
  createHtmlOutput: (h) => out(h),
  createTemplateFromFile: (n) => { const src = htmlFile(n, ctx.__files); return { evaluate: () => out(src.replace(/<\?!=\s*([\s\S]*?)\s*\?>/g, (m, expr) => String(vm.runInContext(expr, ctx)))) }; }
};
vm.createContext(ctx);
for (const f of ['Shared.gs', 'Code.gs']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });

  return { ctx, props, flags, counters, fakeCache, sheetsById, created, ROSTER, setUser: (e) => { currentEmail = e; }, api: (email, action, args) => { currentEmail = email; return JSON.parse(JSON.stringify(ctx.api(action, args))); } };
}
module.exports = { makeEnv };
