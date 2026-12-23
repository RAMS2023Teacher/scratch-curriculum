// Builds the one-page student checklist for every quest (6th grade red, Perkins CS Docs style).
//   node handouts/build_checklists.js [folder for editable Word copies]
// Needs the "docx" npm package, LibreOffice (soffice) and poppler (pdfinfo, pdfunite).
const { Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType, BorderStyle, Table, TableRow, TableCell, WidthType, VerticalAlign, ShadingType } = require('docx');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const lessonDir = path.join(root, 'src/lessons');
const { L, R } = new Function('var SQ_LESSONS = {};' + fs.readdirSync(lessonDir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(lessonDir, f), 'utf8')).join('\n') +
  fs.readFileSync(path.join(root, 'src/rules.js'), 'utf8') + ';return { L: SQ_LESSONS, R: SQ_RULES };')();
const LISTS = require('./checklists.js');
const logo = fs.readFileSync(path.join(__dirname, 'cs_logo_red.png'));

const RED = 'A21D21', LIGHT = 'F5E9E9', INK = '1A1A1A';
const COLORS = { m: '2F6FD0', l: '7A4FD6', s: 'A83CA8', e: 'FFD24D', c: 'B35F00', n: '1F7396', o: '2E7D3A', v: 'B85300', b: 'C93A56', p: '0B7F5E' };
const M = 800, W = 12240 - M * 2, S = 31;
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const noB = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
const all = (size, color) => { const b = { style: BorderStyle.SINGLE, size, color }; return { top: b, bottom: b, left: b, right: b }; };
const fill = (c) => ({ type: ShadingType.CLEAR, fill: c, color: 'auto' });
const T = (text, o = {}) => new TextRun({ text, size: S, color: INK, ...o });
const rich = (s, size = S) => s.split(/(\*\*.+?\*\*|\[\[.+?\]\])/).filter(Boolean).map((p) => {
  if (p.startsWith('**')) return T(p.slice(2, -2), { bold: true, size });
  if (!p.startsWith('[[')) return T(p, { size });
  const k = p[2];
  if (!COLORS[k] || p[3] !== ':') throw new Error('Bad block color in ' + p);
  return T('\u00A0' + p.slice(4, -2).replace(/ /g, '\u00A0') + '\u00A0', { bold: true, size: size - 2, color: k === 'e' ? INK : 'FFFFFF', shading: fill(COLORS[k]) });
});
const cell = (w, children, o = {}) => new TableCell({ width: { size: w, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER, margins: { top: 60, bottom: 60, left: 160, right: 160 }, children, ...o });
const table = (cols, cells, borders) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, borders, rows: [new TableRow({ cantSplit: true, children: cells })] });

function sheet(id) {
  const n = R.NODE[id], title = L[id].title, kids = [];
  // Classroom titles a fork's assignment 'Choose your path', not the quest's own name
  const fork = ['games', 'stories', 'apps'].includes(n.branch);
  const where = fork ? { games: 'Games path', stories: 'Stories path', apps: 'Apps path' }[n.branch] : 'Checklist';
  kids.push(table([W - 1500, 1500], [
    cell(W - 1500, [new Paragraph({ spacing: { after: 40 }, children: [T('Lesson ' + n.tier + ': ' + title, { bold: true, size: title.length > 24 ? 36 : 42, color: RED })] }),
      new Paragraph({ children: [T('6th Grade Computer Science · Scratch Quest · ' + where, { italics: true, size: 21 })] })], { margins: { left: 0, right: 100 } }),
    cell(1500, [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new ImageRun({ type: 'png', data: logo, transformation: { width: 70, height: 69 } })] })]),
  ], noB));
  kids.push(new Paragraph({ spacing: { before: 100, after: 120 }, children: [T('Name: ______________________________     Class: ____________', { size: 23 })] }));
  kids.push(table([W], [cell(W, [new Paragraph({ children: rich('**Do one box at a time.** Scratch Quest shows you how.') })], { shading: fill(LIGHT), margins: { top: 100, bottom: 100, left: 180, right: 180 } })], all(10, RED)));
  const boxes = LISTS[id].reduce((a, s) => a + s[1].length, 0);
  const after = boxes > 13 ? 50 : boxes > 12 ? 76 : 110; // tight enough to stay on one page in Google Docs too
  LISTS[id].forEach(([name, items], i) => {
    kids.push(new Paragraph({ spacing: { before: 0, after: 0, line: 170, lineRule: 'exact' }, children: [] }));
    kids.push(table([W], [cell(W, [new Paragraph({ keepNext: true, children: [T((i + 1) + '. ' + name, { bold: true, size: 32, color: 'FFFFFF' })] })], { shading: fill(RED) })], noB));
    items.forEach((t, j) => kids.push(new Paragraph({ spacing: { before: j ? 0 : after, after }, keepLines: true, indent: { left: 760, hanging: 600 }, tabStops: [{ type: 'left', position: 760 }],
      children: [T('☐\u00A0\u00A0\t', { bold: true, color: RED, size: 36, font: 'Segoe UI Symbol' }), ...rich(t.replace('{title}', fork ? 'Choose your path' : title).replace('Start the quest', fork ? 'Start **' + title + '**' : 'Start the quest'))] })));
  });
  kids.push(new Paragraph({ spacing: { before: 0, after: 0, line: 170, lineRule: 'exact' }, children: [] }));
  kids.push(table([W], [cell(W, ['**After each step:** Tap **I did it!**', '**Need help?** Tap **I’m stuck**.', '**Want to hear it?** Tap **Read to me**.']
    .map((t) => new Paragraph({ spacing: { after: 40 }, children: rich(t, 27) })), { shading: fill(LIGHT), margins: { top: 90, bottom: 50, left: 180, right: 180 } })], all(6, 'CC9999')));
  kids.push(new Paragraph({ spacing: { before: 120 }, children: [T('❗ Reminder: ', { bold: true, color: RED, size: 22 }), T('When you’re finished, turn this sheet in to the turn-in bin.', { bold: true, size: 22 })] }));
  return new Document({ title: 'Lesson ' + n.tier + ' checklist: ' + title, creator: 'Scratch Quest', styles: { default: { document: { run: { font: 'Arial' } } } },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 640, bottom: 500, left: M, right: M } } }, children: kids }] });
}

(async () => {
  const ids = R.NODES.map((n) => n.id);
  ids.forEach((id) => { if (!LISTS[id]) throw new Error('No checklist for ' + id); });
  const out = path.join(__dirname, 'checklists'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sq-lists-'));
  for (const id of ids) fs.writeFileSync(path.join(tmp, id + '.docx'), await Packer.toBuffer(sheet(id)));
  fs.mkdirSync(out, { recursive: true });
  execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', out, ...ids.map((id) => path.join(tmp, id + '.docx'))], { stdio: 'ignore' });
  ids.forEach((id) => {
    const pages = /Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [path.join(out, id + '.pdf')]).toString())[1];
    if (pages !== '1') throw new Error(id + ' is ' + pages + ' pages; shorten it');
  });
  execFileSync('pdfunite', [...ids.map((id) => path.join(out, id + '.pdf')), path.join(out, 'all.pdf')]);
  if (process.argv[2]) {
    fs.mkdirSync(process.argv[2], { recursive: true });
    ids.forEach((id) => fs.copyFileSync(path.join(tmp, id + '.docx'), path.join(process.argv[2], 'Lesson_' + String(R.NODE[id].tier).padStart(2, '0') + '_' + L[id].title.replace(/[^A-Za-z0-9]+/g, '_').replace(/_$/, '') + '.docx')));
  }
  fs.rmSync(tmp, { recursive: true });
  console.log('Built ' + ids.length + ' checklists, one page each, plus all.pdf');
})().catch((e) => { console.error(e); process.exit(1); });
