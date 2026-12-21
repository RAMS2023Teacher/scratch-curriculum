#!/usr/bin/env node
// Validates lesson files against docs/LESSON_SPEC.md, and checks every block script with the real
// scratchblocks parser (in headless Chromium) for blocks that don't exist in Scratch 3.
// Usage: node tools/validate.js            (all lessons)
//        node tools/validate.js g1 g2      (some lessons)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'src/lessons');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => f.replace('.js', ''));
const SQ_LESSONS = {};
const errors = [], warns = [];
for (const id of ids) {
  try { new Function('SQ_LESSONS', fs.readFileSync(path.join(dir, id + '.js'), 'utf8'))(SQ_LESSONS); }
  catch (e) { errors.push(id + ': syntax error: ' + e.message); }
}
const SHOTS = 'maze-example tour xy green-flag cat-events cat-sound cat-control cat-looks cat-operators touching-color ask make-variable make-list make-block extensions choose-sprite delete-sprite costumes-tab sounds-tab select-stage backdrops'.split(' ');
const NEEDS = 'clones askAnswer join lists pen customBlocks random textStrings math'.split(' ');
const words = s => String(s || '').replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length;
const scripts = []; // [where, text]
for (const id of ids) {
  const L = SQ_LESSONS[id]; if (!L) continue;
  const E = m => errors.push(id + ': ' + m), W = m => warns.push(id + ': ' + m);
  ['title', 'tagline', 'mission', 'minutes', 'skill', 'goal', 'warmup', 'submit', 'teacherNotes'].forEach(k => { if (!L[k]) E('missing ' + k); });
  if (words(L.mission) > 16) E('mission too long');
  if (!Array.isArray(L.vocab) || L.vocab.length < 3) E('vocab needs 3-5 entries');
  (L.vocab || []).forEach(v => { if (!v.icon) E('vocab "' + v.term + '" needs icon'); });
  if (!Array.isArray(L.needs)) E('needs must be an array');
  (L.needs || []).forEach(n => { if (!NEEDS.includes(n)) E('unknown needs key ' + n); });
  if (!Array.isArray(L.checklist) || L.checklist.length < 3) E('checklist needs 3-5 items');
  if (!Array.isArray(L.steps) || L.steps.length < 6 || L.steps.length > 8) E('needs 6-8 steps');
  let stretch = 0, goal = 0, parsons = 0, code = 0;
  (L.steps || []).forEach((s, i) => {
    const P = 'step ' + (i + 1) + ': ';
    ['title', 'short', 'text'].forEach(k => { if (!s[k]) E(P + 'missing ' + k); });
    if (words(s.short) > 16) E(P + 'short too long (' + words(s.short) + ' words)');
    if (/[→➜(]\d|\(\d/.test(s.short || '')) W(P + 'short has symbols/parens that read badly aloud');
    const hasCode = s.blocks || s.options;
    if (hasCode) {
      code++;
      if (!s.where) E(P + 'code step needs where');
      if (s.bug) { ['run', 'clue'].forEach(k => { if (!s[k]) E(P + 'bug step needs ' + k); }); scripts.push([id + ' ' + P + 'bug', s.bug]); }
      else if (!['new', 'add', 'replace'].includes(s.change)) E(P + 'code step needs change new|add|replace');
      if ((s.change === 'add' || s.change === 'replace') && !s.changeNote) E(P + 'add/replace needs changeNote');
      if (!['full', 'parsons', 'goal'].includes(s.scaffold)) E(P + 'code step needs scaffold full|parsons|goal');
      if (s.scaffold === 'goal' && !s.stretch) goal++;
      if (s.scaffold === 'parsons') { parsons++; const n = String(s.blocks || (s.options && s.options[0].blocks) || '').split('\n').filter(x => x.trim() && !/^(end|else)$/.test(x.trim())).length; if (n > 9) W(P + 'parsons script has ' + n + ' blocks (keep ≤ 8)'); }
      if (s.options) (s.options || []).forEach((o, j) => { if (!o.label || !o.short || !o.blocks) E(P + 'option ' + (j + 1) + ' needs label/short/blocks'); else scripts.push([id + ' ' + P + 'option ' + o.label, o.blocks]); });
      if (s.blocks) scripts.push([id + ' ' + P, s.blocks]);
    }
    if (s.stretch) stretch++;
    if (/\b(partner|neighbor|neighbour|friend|classmate|swap)\b/i.test((s.short || '') + ' ' + (s.text || '')) && !s.solo) E(P + 'mentions a partner but has no solo option');
    (s.shots || []).forEach(k => { if (!SHOTS.includes(k)) E(P + 'unknown shot ' + k); });
  });
  if (stretch > 2) E('max 2 stretch steps (has ' + stretch + ')');
  if (code >= 3 && !/^f/.test(id) && goal < 1) E('needs at least one core step with scaffold "goal"');
  if (code >= 4 && !/^(t1|t2|f)/.test(id) && parsons < 1) W('consider at least one parsons step');
  if (!Array.isArray(L.quiz) || L.quiz.length !== 2) E('needs exactly 2 quiz questions');
  (L.quiz || []).forEach((q, i) => {
    if (!q.q || !Array.isArray(q.choices) || q.choices.length < 3 || typeof q.answer !== 'number' || q.answer >= q.choices.length || !q.explain) E('quiz ' + (i + 1) + ' malformed');
    if (q.blocks) scripts.push([id + ' quiz ' + (i + 1), q.blocks]);
  });
  if (!/^f/.test(id) && !(L.quiz || []).some(q => q.blocks)) E('at least one quiz question must be predict/trace with blocks');
  if (L.testOut) {
    const T = L.testOut;
    if (!T.goal || !Array.isArray(T.spec) || T.spec.length < 3) E('testOut needs a goal and a spec list');
    if (!Array.isArray(T.quiz) || T.quiz.length !== 5) E('testOut needs exactly 5 questions');
    (T.quiz || []).forEach((q, i) => {
      if (!q.q || !Array.isArray(q.choices) || q.choices.length < 3 || typeof q.answer !== 'number' || q.answer >= q.choices.length) E('testOut question ' + (i + 1) + ' malformed');
      if (q.blocks) scripts.push([id + ' testOut ' + (i + 1), q.blocks]);
    });
  }
  const c = L.challenge || {};
  if (!c.title || !c.short || !c.text) E('challenge needs title/short/text');
  if (c.blocks) E('challenge must be spec-only: put the solution in challenge.answer, not challenge.blocks');
  if (c.answer) scripts.push([id + ' challenge answer', c.answer]);
}

// Unit check-ins (src/assess.js): parallel forms, four choices, real standards, real blocks
if (process.argv.length <= 2) {
  const A = new Function(fs.readFileSync(path.join(root, 'src/assess.js'), 'utf8') + '\nreturn SQ_ASSESS;')();
  const D = new Function(fs.readFileSync(path.join(root, 'src/standards.js'), 'utf8') + '\nreturn SQ_DLCS;')();
  A.ITEMS.forEach((it, i) => {
    const E = m => errors.push('check-in item ' + (i + 1) + ' (' + it.k + '): ' + m);
    if (!D.standards[it.s]) E('unknown standard ' + it.s);
    if (!SQ_LESSONS[it.from]) E('unknown quest ' + it.from);
    ['pre', 'post'].forEach(w => {
      const x = it[w];
      if (!x || !x.q || !Array.isArray(x.c) || x.c.length !== 4 || !(x.a >= 0 && x.a <= 3)) return E(w + ' malformed');
      if (new Set(x.c).size !== 4) E(w + ' has repeated choices');
      if (x.blocks) scripts.push(['check-in ' + w + ' ' + (i + 1), x.blocks]);
    });
    if (it.pre.q === it.post.q && it.pre.blocks === it.post.blocks) E('pre and post are the same question');
  });
  const spread = w => [0, 1, 2, 3].map(n => A.ITEMS.filter(it => it[w].a === n).length);
  console.log(A.ITEMS.length + ' check-in items; right answers by position: pre ' + spread('pre').join('/') + ', post ' + spread('post').join('/'));
}

// Feature Cards (src/cards.js): every card complete, every kit points at real cards, every script real
if (process.argv.length <= 2) {
  const SQ_CARDS = new Function(fs.readFileSync(path.join(root, 'src/cards.js'), 'utf8') + '\nreturn SQ_CARDS;')();
  SQ_CARDS.CARDS.forEach(c => {
    const E = m => errors.push('card ' + c.id + ': ' + m);
    ['title', 'what', 'blocks', 'twist'].forEach(k => { if (!c[k]) E('missing ' + k); });
    if (!SQ_CARDS.CATS[c.cat]) E('unknown cat ' + c.cat);
    if (!(c.level >= 1 && c.level <= 3)) E('level must be 1-3');
    if (!Array.isArray(c.steps) || c.steps.length < 2 || c.steps.length > 4) E('needs 2-4 steps');
    if (words(c.what) > 16) E('what too long');
    scripts.push(['card ' + c.id, c.blocks]);
  });
  Object.keys(SQ_CARDS.KITS).forEach(k => {
    const K = SQ_CARDS.KITS[k];
    if (!Array.isArray(K.must) || K.must.length < 3) errors.push('kit ' + k + ': needs 3+ must-haves');
    K.cards.forEach(id => { if (!SQ_CARDS.CARD[id]) errors.push('kit ' + k + ': unknown card ' + id); });
  });
  console.log(SQ_CARDS.CARDS.length + ' feature cards, ' + Object.keys(SQ_CARDS.KITS).length + ' build kits');
}

(async () => {
  if (scripts.length) {
    const { chromium } = require('playwright');
    const b = await chromium.launch(); const p = await b.newPage();
    await p.setContent('<html><body></body></html>');
    await p.addScriptTag({ path: path.join(root, 'vendor/package/build/scratchblocks.min.js') });
    const bad = await p.evaluate((scripts) => {
      const out = [];
      scripts.forEach(([where, text]) => {
        const doc = scratchblocks.parse(text, { languages: ['en'] });
        const walk = (b) => {
          if (!b) return;
          if (b.info && b.info.category === 'obsolete') out.push(where + ': unknown block "' + (b.stringify ? b.stringify() : b.info.selector) + '"');
          (b.children || []).forEach(c => { if (c && c.blocks) c.blocks.forEach(walk); else walk(c); });
        };
        doc.scripts.forEach(s => s.blocks.forEach(walk));
      });
      return out;
    }, scripts);
    bad.forEach(m => errors.push(m));
    await b.close();
  }
  warns.forEach(w => console.log('warn  ' + w));
  errors.forEach(e => console.log('ERROR ' + e));
  console.log(errors.length ? '\n' + errors.length + ' error(s).' : '\nOK (' + ids.length + ' lessons, ' + scripts.length + ' scripts checked)');
  process.exit(errors.length ? 1 : 0);
})();
