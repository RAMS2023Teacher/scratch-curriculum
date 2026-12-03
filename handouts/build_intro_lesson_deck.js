// Intro to Scratch Quest: a 16:9 deck in the same style as the Lesson 2 deck. Opens in Google Slides.
// Usage: node build.js <out.pptx> <logo.png>
const pptxgen = require('pptxgenjs');
const path = require('path');
const OUT = process.argv[2], LOGO = process.argv[3];
const IMG = (n) => path.join(__dirname, n + '.png');
const RED = 'A21D21', RED_D = '7E1418', INK = '2B1A1A', BODY_C = '5A4646', PAPER = 'FBF5EE', PAPER2 = 'F4E8DC', TINT = 'F5E9E9', YEL = 'FFBF00', YEL_INK = '3D2A00', CREAM = 'FBF5EE', WHITE = 'FFFDFA';
const HEAD = 'Fredoka', BODY = 'Nunito';
const p = new pptxgen();
p.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
p.title = 'Welcome to Scratch Quest';
const M = 0.75, W = 13.33 - 2 * M;

function slide(bg, notes) { const s = p.addSlide(); s.background = { color: bg }; if (notes) s.addNotes(notes); return s; }
function eyebrow(s, text, color, y) { s.addText(text.toUpperCase(), { x: M, y: y || 0.55, w: W, h: 0.35, fontFace: BODY, fontSize: 14, bold: true, color: color || RED, charSpacing: 2, margin: 0 }); }
function title(s, text, color, y, size) { s.addText(text, { x: M, y: y || 0.95, w: W, h: 0.95, fontFace: HEAD, fontSize: size || 38, bold: true, color: color || INK, margin: 0 }); }
function pill(s, text) { s.addText(text.toUpperCase(), { x: M, y: 0.55, w: 3.6, h: 0.45, shape: p.ShapeType.roundRect, rectRadius: 0.22, fill: { color: YEL }, fontFace: BODY, fontSize: 13, bold: true, color: YEL_INK, charSpacing: 1.5, align: 'center', valign: 'middle', margin: 0 }); }
function card(s, x, y, w, h, opts) {
  opts = opts || {};
  s.addShape(p.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.16, fill: { color: opts.fill || WHITE }, line: { color: opts.line || (opts.fill || 'E7D6C6'), width: opts.line ? 2.5 : 1 } });
}
function cardText(s, x, y, w, h, head, body, opts) {
  opts = opts || {};
  card(s, x, y, w, h, opts);
  const runs = [];
  if (head) runs.push({ text: head, options: { fontFace: HEAD, fontSize: opts.headSize || 22, bold: true, color: opts.headColor || RED, breakLine: true } });
  if (body) runs.push({ text: body, options: { fontFace: BODY, fontSize: opts.bodySize || 16, color: opts.bodyColor || BODY_C } });
  s.addText(runs, { x: x + 0.22, y: y + 0.12, w: w - 0.44, h: h - 0.24, valign: opts.valign || 'middle', margin: 0, paraSpaceAfter: 4 });
}
function num(s, n, x, y, size, fill, color) {
  size = size || 0.5;
  s.addText(String(n), { x, y, w: size, h: size, shape: p.ShapeType.ellipse, fill: { color: fill || RED }, fontFace: HEAD, fontSize: size * 30, bold: true, color: color || CREAM, align: 'center', valign: 'middle', margin: 0 });
}
function steps(s, list, x, y, w, gap, size) {
  list.forEach((t, i) => {
    num(s, i + 1, x, y + i * gap, 0.46);
    s.addText(t, { x: x + 0.62, y: y + i * gap - 0.05, w: w - 0.62, h: 0.56, fontFace: BODY, fontSize: size || 18, color: INK, valign: 'middle', margin: 0 });
  });
}
function shot(s, name, x, y, w) {
  const h = w * 760 / 1280;
  s.addShape(p.ShapeType.roundRect, { x: x - 0.07, y: y - 0.07, w: w + 0.14, h: h + 0.14, rectRadius: 0.1, fill: { color: 'FFFFFF' }, line: { color: 'E7D6C6', width: 1 }, shadow: { type: 'outer', color: '000000', opacity: 0.18, blur: 8, offset: 3, angle: 90 } });
  s.addImage({ path: IMG(name), x, y, w, h });
}
// rich text helper: [text, bold?]
const rt = (parts, base) => parts.map(([text, b]) => ({ text, options: Object.assign({ bold: !!b }, base || {}) }));

// ---------- 1. Home
{
  const s = slide(PAPER, 'Leave this up while students come in. Warm-up answers are on the next slide. Rebus hint if they are stuck: look at where each word is.');
  s.addImage({ path: LOGO, x: 11.75, y: 0.3, w: 1.05, h: 1.05 });
  eyebrow(s, '6th Grade Computer Science · Scratch', RED, 0.4);
  title(s, 'Welcome to Scratch Quest!', INK, 0.75, 44);
  // Do Now
  card(s, M, 1.85, 6.9, 1.75, { fill: TINT });
  s.addText('DO NOW', { x: M + 0.25, y: 1.95, w: 3, h: 0.3, fontFace: BODY, fontSize: 13, bold: true, color: RED, charSpacing: 2, margin: 0 });
  s.addText([
    { text: 'Please have a seat with your partner.', options: { bullet: true, breakLine: true } },
    { text: 'Keep your Chromebooks CLOSED.', options: { bullet: true, breakLine: true } },
    { text: 'Try the puzzles on the right with your partner.', options: { bullet: true } },
  ], { x: M + 0.25, y: 2.25, w: 6.4, h: 1.25, fontFace: BODY, fontSize: 17, color: INK, margin: 0, paraSpaceAfter: 4 });
  // Agenda
  s.addText('TODAY’S AGENDA', { x: M, y: 3.8, w: 4, h: 0.3, fontFace: BODY, fontSize: 13, bold: true, color: RED, charSpacing: 2, margin: 0 });
  [['Do Now'], ['What is Scratch Quest?'], ['How a quest works'], ['A quick tour: ', 'rewards, help and grades'], ['Getting started: ', 'Lesson 1, Hello, Sprite!'], ['Last 5 minutes: ', 'review']].forEach((a, i) => {
    num(s, i + 1, M, 4.2 + i * 0.5, 0.38);
    s.addText(a.length > 1 ? [{ text: a[0], options: { bold: true } }, { text: a[1] }] : [{ text: a[0], options: { bold: true } }], { x: M + 0.52, y: 4.17 + i * 0.5, w: 6.4, h: 0.44, fontFace: BODY, fontSize: 16, color: INK, valign: 'middle', margin: 0 });
  });
  // Puzzle panel
  s.addShape(p.ShapeType.roundRect, { x: 8.0, y: 1.85, w: 4.58, h: 5.2, rectRadius: 0.2, fill: { color: INK }, line: { color: INK } });
  s.addText('BRAIN WARM-UP', { x: 8.3, y: 2.0, w: 4, h: 0.3, fontFace: BODY, fontSize: 12, bold: true, color: YEL, charSpacing: 2, margin: 0 });
  s.addText('1. In Scratch you build programs by snapping ______ together. What is the missing word?', { x: 8.3, y: 2.35, w: 4.0, h: 1.05, fontFace: BODY, fontSize: 16, bold: true, color: CREAM, valign: 'top', margin: 0 });
  s.addText('2. Solve the picture puzzle. What phrase is this?', { x: 8.3, y: 3.5, w: 4.0, h: 0.7, fontFace: BODY, fontSize: 16, bold: true, color: CREAM, valign: 'top', margin: 0 });
  s.addShape(p.ShapeType.roundRect, { x: 8.3, y: 4.3, w: 3.98, h: 2.45, rectRadius: 0.14, fill: { color: CREAM }, line: { color: CREAM } });
  s.addText('HEAD', { x: 8.3, y: 4.45, w: 3.98, h: 0.8, fontFace: HEAD, fontSize: 40, bold: true, color: RED, align: 'center', valign: 'middle', charSpacing: 6, margin: 0 });
  s.addShape(p.ShapeType.rect, { x: 9.3, y: 5.42, w: 1.98, h: 0.07, fill: { color: INK }, line: { color: INK } });
  s.addText('HEELS', { x: 8.3, y: 5.65, w: 3.98, h: 0.8, fontFace: HEAD, fontSize: 40, bold: true, color: '3373CC', align: 'center', valign: 'middle', charSpacing: 6, margin: 0 });
}
// ---------- 2. Warm-up answers
{
  const s = slide(PAPER2, 'Quick reveal, then move on.');
  eyebrow(s, 'Warm-up answers'); title(s, 'How did you do?');
  cardText(s, M, 2.3, 5.75, 3.6, '1. Blocks', 'In Scratch you snap blocks together to make a script. No typing code, no spelling mistakes: just snap, click, and see what happens.', { headSize: 34, bodySize: 20 });
  cardText(s, M + 6.08, 2.3, 5.75, 3.6, '2. Head over heels', 'HEAD is over HEELS. It means really excited about something. (Hopefully how you will feel about your first game!)', { headSize: 34, bodySize: 20 });
}
// ---------- 3. Turn & talk: Scratch before?
{
  const s = slide(RED, 'One minute. Then ask for a few shares. Note who has used Scratch a lot: they can test out of early quests and may become Quest Wizards later.');
  pill(s, 'Turn & talk · 1 minute');
  s.addText('Have you used Scratch before? What did you make, or what would you LOVE to make?', { x: M, y: 1.6, w: 11.2, h: 3.2, fontFace: HEAD, fontSize: 46, bold: true, color: CREAM, valign: 'middle', margin: 0 });
  s.addText('Partner A shares first. Partner B: ask one question about their idea.', { x: M, y: 6.3, w: W, h: 0.45, fontFace: BODY, fontSize: 17, bold: true, color: YEL, margin: 0 });
}
// ---------- 4. What is Scratch Quest
{
  const s = slide(PAPER, 'Scratch Quest is where the lessons live. Scratch itself opens in its own window. Show the real map after this slide if you like.');
  eyebrow(s, 'What is Scratch Quest?'); title(s, 'Your adventure map for learning Scratch');
  shot(s, 's-map', 6.55, 2.2, 6.0);
  cardText(s, M, 2.15, 5.4, 1.2, '22 quests', 'Each quest is one lesson. Finish one to unlock the next.', { headSize: 20, bodySize: 15 });
  cardText(s, M, 3.5, 5.4, 1.2, 'Learn by building', 'Every quest has you build something real in Scratch.', { headSize: 20, bodySize: 15 });
  cardText(s, M, 4.85, 5.4, 1.2, 'Level up', 'Earn XP, coins and badges, and dress up your character.', { headSize: 20, bodySize: 15 });
}
// ---------- 5. The journey
{
  const s = slide(PAPER2, 'Everyone does the first five quests. After that students choose a path: games, stories or apps. The unit ends with a project that is all theirs.');
  eyebrow(s, 'The quest map'); title(s, 'Where the trail goes');
  const stops = [['Sprite Meadow', 'Quests 1 to 5. Everyone learns the basics: motion, events, loops, if-then and variables.', '3FAE5A'],
    ['Choose your path', 'Arcade Peaks (games), Story Woods (stories) or Gadget Bay (apps). You pick!', 'EF6B3A'],
    ['Debug Caves', 'Become a bug hunter and learn to make your own blocks.', 'D9A21B'],
    ['Showcase Castle', 'Plan, build and show off a project that is all yours.', 'E0457B']];
  const cw = 2.72, gap = 0.3;
  stops.forEach((st, i) => {
    const x = M + i * (cw + gap);
    card(s, x, 2.35, cw, 3.7, {});
    s.addShape(p.ShapeType.rect, { x: x + 0.02, y: 2.35, w: cw - 0.04, h: 0.22, fill: { color: st[2] }, line: { color: st[2] } });
    num(s, i + 1, x + 0.22, 2.78, 0.5, st[2], 'FFFFFF');
    s.addText(st[0], { x: x + 0.22, y: 3.4, w: cw - 0.44, h: 0.8, fontFace: HEAD, fontSize: 21, bold: true, color: INK, valign: 'top', margin: 0 });
    s.addText(st[1], { x: x + 0.22, y: 4.2, w: cw - 0.44, h: 1.75, fontFace: BODY, fontSize: 15, color: BODY_C, valign: 'top', margin: 0 });
    if (i < stops.length - 1) s.addText('→', { x: x + cw - 0.02, y: 3.85, w: gap + 0.04, h: 0.5, fontFace: BODY, fontSize: 22, bold: true, color: RED, align: 'center', valign: 'middle', margin: 0 });
  });
  s.addText('Little faces on the map show where your classmates are.', { x: M, y: 6.35, w: W, h: 0.4, fontFace: BODY, fontSize: 16, bold: true, color: INK, margin: 0 });
}
// ---------- 6. How a quest works
{
  const s = slide(PAPER, 'Walk through the picture: the dots along the top are the cards of the quest, Open Scratch is where they build, and the progress card shows how far they are.');
  eyebrow(s, 'How a quest works'); title(s, 'One card at a time');
  shot(s, 's-step', 6.75, 2.15, 5.8);
  steps(s, ['Read the mission.', 'Click Open Scratch and do the step there.', 'Come back and click I did it!', 'Answer the quick check questions.', 'Share your project and paste the link.', 'Your teacher checks it and approves it.'], M, 2.25, 5.7, 0.68, 17);
}
// ---------- 7. Turn & talk: why the grey button
{
  const s = slide(RED, 'Give partners a minute. Listen for: so you actually do it, no clicking through.');
  pill(s, 'Turn & talk · 1 minute');
  s.addText('The “I did it!” button stays grey for a few seconds on every step. Why do you think that is?', { x: M, y: 1.6, w: 11.4, h: 3.2, fontFace: HEAD, fontSize: 44, bold: true, color: CREAM, valign: 'middle', margin: 0 });
  s.addText('Be ready to share your partner’s idea, not your own.', { x: M, y: 6.3, w: W, h: 0.45, fontFace: BODY, fontSize: 17, bold: true, color: YEL, margin: 0 });
}
// ---------- 8. Answer
{
  const s = slide(PAPER, 'The big idea of the whole platform: the learning is in the building. The link they turn in is the proof.');
  eyebrow(s, 'Answer');
  s.addText('Do it first. Click second.', { x: M, y: 0.95, w: 7.6, h: 0.95, shape: p.ShapeType.roundRect, rectRadius: 0.2, fill: { color: YEL }, fontFace: HEAD, fontSize: 34, bold: true, color: YEL_INK, align: 'center', valign: 'middle', margin: 0 });
  const cw = (W - 0.6) / 3;
  cardText(s, M, 2.3, cw, 2.6, 'Building is the lesson', 'You learn Scratch by snapping blocks and testing, not by clicking Next.', { valign: 'top', headSize: 22, bodySize: 17 });
  cardText(s, M + cw + 0.3, 2.3, cw, 2.6, 'Your project is the proof', 'At the end you paste your project link. I open it and look at what you built.', { valign: 'top', headSize: 22, bodySize: 17 });
  cardText(s, M + 2 * (cw + 0.3), 2.3, cw, 2.6, 'No skipping ahead', 'Steps unlock in order. If you click through without building, your project will not pass.', { valign: 'top', headSize: 22, bodySize: 17 });
  s.addText('The button turns green when you have had time to really try the step.', { x: M, y: 5.3, w: W, h: 0.9, fontFace: HEAD, fontSize: 26, bold: true, color: INK, valign: 'middle', margin: 0 });
}
// ---------- 9. Character and rewards
{
  const s = slide(PAPER2, 'They make their character the first time they sign in. Keep it quick today: two minutes, then on to Quest 1. The arcade only opens when you open it.');
  eyebrow(s, 'A quick tour'); title(s, 'Your character and rewards');
  shot(s, 's-avatar', 6.75, 2.15, 5.8);
  const rows = [['XP and levels', 'Every step, quick check and quest earns XP.'], ['Coins and the shop', 'Spend coins on hats, pets, outfits and titles.'], ['Badges', 'Earn them for skills, challenges and helping.'], ['Arcade tickets', 'Finish quests to earn game time, when the arcade is open.']];
  rows.forEach((r, i) => cardText(s, M, 2.1 + i * 1.12, 5.6, 1.0, r[0], r[1], { headSize: 18, bodySize: 14 }));
}
// ---------- 10. When you are stuck
{
  const s = slide(PAPER, 'Model the order: hint first, then a classmate, then the I’m stuck button. Show where the display settings button is for anyone who wants bigger text or Portuguese.');
  eyebrow(s, 'A quick tour'); title(s, 'Stuck? Try 3 before me');
  const cw = (W - 0.6) / 3;
  [['1', 'The hint', 'Every step has “Need a hint?” and “Tell me more”. The Words button explains new words.'], ['2', 'A classmate', 'Ask your partner, or a Quest Wizard: a classmate who already finished that quest.'], ['3', 'I’m stuck', 'Tap the yellow I’m stuck button. I can see who needs help and which step you are on.']].forEach((c, i) => {
    const x = M + i * (cw + 0.3);
    card(s, x, 2.2, cw, 2.95, {});
    num(s, c[0], x + 0.25, 2.42, 0.6);
    s.addText(c[1], { x: x + 0.25, y: 3.15, w: cw - 0.5, h: 0.5, fontFace: HEAD, fontSize: 23, bold: true, color: RED, margin: 0 });
    s.addText(c[2], { x: x + 0.25, y: 3.68, w: cw - 0.5, h: 1.4, fontFace: BODY, fontSize: 15.5, color: BODY_C, valign: 'top', margin: 0 });
  });
  card(s, M, 5.45, W, 1.2, { fill: TINT });
  s.addText(rt([['Make it work for you: ', true], ['“Read to me” reads a card out loud. The display button at the top changes the text size, letters, colors and language (English or Português).']]), { x: M + 0.3, y: 5.5, w: W - 0.6, h: 1.1, fontFace: BODY, fontSize: 16.5, color: INK, valign: 'middle', margin: 0 });
}
// ---------- 11. Grades and expectations
{
  const s = slide(PAPER2, 'Grades go to Google Classroom. Sent back is not a bad grade: it means fix it and turn it in again.');
  eyebrow(s, 'A quick tour'); title(s, 'Grades and expectations');
  cardText(s, M, 2.2, 2.75, 2.0, '5 points', 'for each lesson quest', { headSize: 34, bodySize: 16 });
  cardText(s, M + 3.0, 2.2, 2.75, 2.0, '15 points', 'for each project quest', { headSize: 34, bodySize: 16 });
  cardText(s, M, 4.45, 5.75, 2.2, 'Approved or sent back', 'I check your project with a rubric. If something is missing I send it back with a note. Fix it and turn it in again: no penalty.', { headSize: 20, bodySize: 15.5, valign: 'top' });
  card(s, M + 6.08, 2.2, 5.75, 4.45, { line: RED });
  s.addText('IN THIS CLASS WE…', { x: M + 6.38, y: 2.4, w: 5, h: 0.3, fontFace: BODY, fontSize: 13, bold: true, color: RED, charSpacing: 2, margin: 0 });
  s.addText(['Build our own projects. Getting help is great; copying is not.', 'Do the step in Scratch before clicking I did it!', 'Share the project and paste the link to turn it in.', 'Never put last names or personal information in a project.', 'Help classmates with hints, not by taking the mouse.'].map((t, i, a) => ({ text: t, options: { bullet: true, breakLine: i < a.length - 1 } })), { x: M + 6.38, y: 2.8, w: 5.2, h: 3.7, fontFace: BODY, fontSize: 16.5, color: INK, valign: 'top', margin: 0, paraSpaceAfter: 9 });
}
// ---------- 12. Turn & talk: exact directions
{
  const s = slide(RED, 'Have one pair try it out loud with you as the robot. Take the directions literally (walk into a desk). This sets up the big question for Lesson 1.');
  pill(s, 'Turn & talk · 2 minutes');
  s.addText('Before we build', { x: M, y: 1.2, w: W, h: 0.8, fontFace: HEAD, fontSize: 36, bold: true, color: CREAM, margin: 0 });
  const cw = (W - 0.4) / 2;
  [['1', 'A robot is standing at your desk. Tell it how to walk to the classroom door.'], ['2', 'Now your partner is the robot and does EXACTLY what you say. What goes wrong?']].forEach((c, i) => {
    const x = M + i * (cw + 0.4);
    s.addShape(p.ShapeType.roundRect, { x, y: 2.25, w: cw, h: 3.65, rectRadius: 0.16, fill: { color: RED_D }, line: { color: RED_D } });
    num(s, c[0], x + 0.3, 2.5, 0.55, YEL, YEL_INK);
    s.addText(c[1], { x: x + 0.3, y: 3.2, w: cw - 0.6, h: 2.55, fontFace: HEAD, fontSize: 27, bold: true, color: CREAM, valign: 'top', margin: 0 });
  });
  s.addText('Computers do exactly what you tell them. Nothing more, nothing less.', { x: M, y: 6.3, w: W, h: 0.45, fontFace: BODY, fontSize: 17, bold: true, color: YEL, margin: 0 });
}
// ---------- 13. Today: Lesson 1
{
  const s = slide(RED, 'Read the big question out loud. They come back to it in the last five minutes.');
  eyebrow(s, 'Today · Lesson 1', YEL, 1.0);
  s.addText('Hello, Sprite!', { x: M, y: 1.4, w: W, h: 1.3, fontFace: HEAD, fontSize: 66, bold: true, color: CREAM, margin: 0 });
  s.addText('Step through the portal and take control of your first sprite.', { x: M, y: 2.75, w: W, h: 0.6, fontFace: BODY, fontSize: 22, bold: true, color: 'FBE7E2', margin: 0 });
  const cw = (W - 0.6) / 3;
  [['BIG QUESTION', 'How do we give a computer exact directions?'], ['YOUR MISSION', 'Make a sprite move, turn, and glide around the Stage.'], ['YOU TURN IN', 'The link to your shared Scratch project.']].forEach((c, i) => {
    const x = M + i * (cw + 0.3);
    s.addShape(p.ShapeType.roundRect, { x, y: 3.8, w: cw, h: 2.5, rectRadius: 0.16, fill: { color: CREAM }, line: { color: CREAM } });
    s.addText(c[0], { x: x + 0.25, y: 3.98, w: cw - 0.5, h: 0.3, fontFace: BODY, fontSize: 13, bold: true, color: RED, charSpacing: 2, margin: 0 });
    s.addText(c[1], { x: x + 0.25, y: 4.35, w: cw - 0.5, h: 1.8, fontFace: HEAD, fontSize: 23, bold: true, color: INK, valign: 'top', margin: 0 });
  });
}
// ---------- 14. Let's go
{
  const s = slide(PAPER, 'Leave this up for the first few minutes. Give them about two minutes for the character, then say “Save my look and start Quest 1”.');
  eyebrow(s, 'Getting started'); title(s, 'Let’s go!');
  steps(s, ['Open your Chromebook and go to Google Classroom.', 'Open the assignment Hello, Sprite!', 'Click the link to open Scratch Quest.', 'Make your character (2 minutes!), then Save my look.', 'Start Quest 1. Click Open Scratch and sign in to Scratch.'], M, 2.2, 8.2, 0.72, 20);
  shot(s, 's-mission', 8.9, 2.35, 3.68);
  card(s, M, 6.0, W, 0.85, { fill: TINT });
  s.addText(rt([['Stuck? ', true], ['Try 3 before me: the hint, a classmate, then tap ', false], ['I’m stuck', true], ['.', false]]), { x: M + 0.3, y: 6.02, w: W - 0.6, h: 0.8, fontFace: BODY, fontSize: 17, color: INK, valign: 'middle', margin: 0 });
}
// ---------- 15. Last 5 minutes
{
  const s = slide(RED, 'Listen for: x is left and right, y is up and down, the center is 0, 0; the computer only does exactly what the blocks say. Remind them to save and share.');
  pill(s, 'Last 5 minutes · Review');
  s.addText('Save, share, and think back', { x: M, y: 1.2, w: W, h: 0.8, fontFace: HEAD, fontSize: 36, bold: true, color: CREAM, margin: 0 });
  const cw = (W - 0.4) / 2;
  [['1', 'What is one thing Scratch Quest does that you want to try next time?'], ['2', 'Big question: how do we give a computer exact directions?']].forEach((c, i) => {
    const x = M + i * (cw + 0.4);
    s.addShape(p.ShapeType.roundRect, { x, y: 2.25, w: cw, h: 3.65, rectRadius: 0.16, fill: { color: RED_D }, line: { color: RED_D } });
    num(s, c[0], x + 0.3, 2.5, 0.55, YEL, YEL_INK);
    s.addText(c[1], { x: x + 0.3, y: 3.2, w: cw - 0.6, h: 2.55, fontFace: HEAD, fontSize: 28, bold: true, color: CREAM, valign: 'top', margin: 0 });
  });
  s.addText('Turn and talk, then we share out. Chromebooks closed when you are done.', { x: M, y: 6.3, w: W, h: 0.45, fontFace: BODY, fontSize: 17, bold: true, color: YEL, margin: 0 });
}
p.writeFile({ fileName: OUT }).then(() => console.log('wrote', OUT));
