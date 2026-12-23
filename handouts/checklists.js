// One simple, one-page checklist per quest, printed from the teacher's lesson page.
// Build with: node handouts/build_checklists.js   (writes handouts/checklists/*.pdf)
// Each quest: [section title, [boxes]]. **bold**. [[x:name]] draws a block in its Scratch color:
// m Motion, l Looks, s Sound, e Events, c Control, n Sensing, o Operators, v Variables and lists, b My Blocks, p Pen
// Optional stretch steps and bonus challenges are left out on purpose.
const OPEN = ['Open **{title}** in Google Classroom.', 'Click the link. Start the quest.'];
const NEW = ['Start', [...OPEN, 'Click **Open Scratch**. Make a new project.']];
const OLD = (what) => ['Start', [...OPEN, 'Click **Open Scratch**. Open ' + what + '.']];
const DONE = ['Answer the 2 questions in Scratch Quest.', 'Paste your link. Check the boxes. Click **Turn it in**.'];
const TURNIN = ['Turn it in', ['Name your project. Save it.', 'Click **Share**. Copy the link.', ...DONE]];
const TURNIN_OLD = ['Turn it in', ['Save your project.', 'Click **Share**. Copy the link.', ...DONE]];

module.exports = {
  t1: [['Start', [...OPEN, 'Click **Open Scratch**. Sign in.']], ['Move the cat', [
    'Make the cat move. Use [[m:move]].', 'Make the cat turn. Use [[m:turn]].', 'Make the cat jump to a new spot. Use [[m:go to]].',
    'Make the cat glide. Use [[m:glide]].', 'Make the cat glide to all 4 corners.']], TURNIN],
  t2: [NEW, ['Make things happen', [
    'Make the cat talk when you click the green flag.', 'Make the arrow keys move the cat. Use [[e:when key pressed]].',
    'Make the cat meow when you click it.', 'Add a second sprite. Give it its own code.',
    'Put the mixed-up blocks in order.', 'Pick a secret key for your second sprite.']], TURNIN],
  t3: [NEW, ['Use loops', [
    'Build the long way: move and turn, 4 times.', 'Now do it the short way. Use [[c:repeat]].',
    'Paint your own sprite.', 'Copy its costume. Change one small thing.',
    'Make your sprite walk. Use [[c:forever]].', 'Make its colors change.', 'Make it spin when you click it.']], TURNIN],
  t4: [NEW, ['Build your maze', [
    'Paint a maze. Make all the walls one color.', 'Add a small player.', 'Make the arrow keys move the player.',
    'Make the walls send the player back to the start.', 'Add a goal. Make the player win there.',
    'Paint a danger spot in a new color. Code it.', 'Let someone play. Fix one thing.']], TURNIN],
  t5: [NEW, ['Build your pet', [
    'Add a pet and a food.', 'Make a variable called **energy**.', 'Make energy go down by 1 again and again.',
    'Click the food to feed the pet. Use [[e:broadcast]].', 'Make the pet say if it is hungry or happy.',
    'Stop energy from going over 10.', 'Make the pet fall asleep at 0.', 'Change one thing to make it yours.']], TURNIN],

  g1: [NEW, ['Build your game', [
    'Add two sprites: a **Player** and a **Faller**.', 'Make the arrow keys move the Player.', 'Make the Faller drop from a random spot.',
    'Make a variable called **score**.', 'Pick one: **catch it** or **dodge it**.', 'Change the score when the Faller lands.', 'Play 3 rounds. Change the speed.']], TURNIN],
  g2: [OLD('your Catch Game'), ['Add to your game', [
    'Save a copy of your game.', 'Make each clone fall. Use [[c:when I start as a clone]].', 'Make a new clone every second. Use [[c:create clone]].',
    'Add a timer that counts down from 30.', 'Paint a Game Over backdrop.', 'Show Game Over when time runs out.', 'Play one full round.']], TURNIN_OLD],
  s1: [NEW, ['Make them talk', [
    'Add two characters and a backdrop.', 'Write 6 short lines for them to say.', 'Code the first lines. Use [[l:say]] and [[c:wait]].',
    'Pick one: **Relay** or **Leader**.', 'Character A sends a message. Use [[e:broadcast]].', 'Character B answers. Use [[e:when I receive]].',
    'Add lines 4, 5, and 6.', 'Watch it two times. Fix any mix-ups.']], TURNIN],
  s2: [OLD('your story'), ['Add more scenes', [
    'Plan 3 scenes.', 'Name your backdrops **scene1**, **scene2**, **scene3**.', 'Code the Stage to change scenes.',
    'End Scene 1 with a message. Use [[e:broadcast]].', 'Hide and show your characters. Use [[l:hide]] and [[l:show]].',
    'Build Scene 2.', 'Build Scene 3. Add an ending and a sound.', 'Watch the whole story two times.']], TURNIN_OLD],
  a1: [NEW, ['Build your chatbot', [
    'Pick or paint a bot.', 'Make the bot ask your name. Use [[n:ask]].', 'Make the bot say hello with your name. Use [[o:join]].',
    'Save the name in a variable called **name**.', 'Ask a yes or no question. Use [[c:if else]].', 'Ask for a number from 1 to 10. Reply to it.',
    'Let someone chat with your bot. Fix one thing.']], TURNIN],
  a2: [OLD('your chatbot'), ['Build your quiz', [
    'Pick a topic. Write 2 questions.', 'Make 2 variables: **score** and **question**.', 'Pick one: **buttons** or **typed answers**.',
    'Build question 1.', 'Build question 2 the same way.', 'Show the score at the end.', 'Test right answers and wrong answers.']], TURNIN_OLD],

  m1: [NEW, ['Fix the bugs', [
    'Name your project **Bug Hunt**.', '**For each bug:** build it, run it, find the bug, fix it.', 'Fix Bug 1: The frozen cat.', 'Fix Bug 2: The score that will not reset.',
    'Fix Bug 3: The missing cat.', 'Fix Bug 4: The message that never arrives.', 'Open a classmate’s project. Explain one script.']], TURNIN_OLD],
  m2: [NEW, ['Make your own blocks', [
    'Click **My Blocks**. Make a block called [[b:dance]].', 'Put code under [[b:define dance]]. Then use it.', 'Add a number to your dance block.',
    'Make a block that draws a square. Use the **Pen**.', 'Turn on **run without screen refresh**.', 'Make a block that draws a row of squares.',
    'Open your path project. Use a new block there.']],
    ['Turn it in', ['Save both projects.', 'Click **Share** on both. Copy the workshop link.', ...DONE]]],

  g3: [NEW, ['Build your jumping game', [
    'Paint a ground and platforms, all one color.', 'Add a small **Player**. Make it walk.', 'Add gravity. Make a variable called **y speed**.',
    'Make the Player land on the ground.', 'Make the up arrow jump.', 'If the Player falls off, send it to the start.', 'Try new numbers until it feels fun.']], TURNIN],
  g4: [OLD('your jumping game'), ['Add levels', [
    'Make 3 level backdrops.', 'Make a You Win and a Game Over backdrop.', 'Make 2 variables: **level** and **lives**.', 'Add a **Door**. Move it on each level.',
    'Touch the Door to go to the next level.', 'Show You Win after level 3.', 'Lose a life when you fall. Show Game Over at 0.', 'Hide the Player and Door at the end.']], TURNIN_OLD],
  s3: [['Start', [...OPEN, 'Draw a story map: 2 choices, 3 endings.']], ['Build your story', [
    'Make a new project. Add a backdrop for each scene.', 'Add a **Narrator** sprite.', 'Paint 2 buttons: **Choice A** and **Choice B**.', 'Make a variable called **scene**.',
    'Make the Narrator tell the first scene.', 'Code both buttons. Use [[e:broadcast]].', 'Build each scene on your map.', 'Play every ending. Fix what gets stuck.']], TURNIN],
  s4: [OLD('your adventure'), ['Add sound and mood', [
    'Pick a mood and sounds for each scene.', 'Add a hidden **Music** sprite with a song.', 'Give each scene its own song.', 'Record one line, or pick a sound. Play it.',
    'Make a character fade in.', 'Make a scene darker or more colorful.', 'Add a sound to each ending. Test every path.']], TURNIN_OLD],
  a3: [NEW, ['Build your flashcards', [
    'Pick a topic to study. Pick a **Host** sprite.', 'Make 2 lists: **questions** and **answers**.', 'Type 5 items in each list.', 'Show one card. Use [[v:item of]].',
    'Ask every card. Use [[c:repeat]].', 'Make an **Add Card** button.', 'Save missed questions in a **review** list.', 'Test it. Miss one on purpose.']], TURNIN],
  a4: [OLD('your Super App'), ['Add a drawing mode', [
    'Add the **Pen**. Paint 2 buttons and a brush.', 'Code the **Study** and **Sketch** buttons.', 'Make flashcards start from the Study button.', 'Make the brush draw. Use [[p:pen down]].',
    'Stop drawing in study mode.', 'Make color buttons.', 'Show each button only in its own mode.', 'Draw a picture. Try both modes.']], TURNIN_OLD],

  f1: [OLD('your best project'), ['Make it better', [
    'Let a partner play it. Watch, but don’t help.', 'Write 2 Glows and 1 Grow for your partner.', 'Write 3 things to fix. Put the biggest first.', 'Paint a **Title** sprite. Add the code.',
    'Make your game wait for the start key.', 'Write instructions and credits.', 'Fix your list. Test it again.']], TURNIN_OLD],
  f2: [['Start', [...OPEN, 'Break down the **Flappy Bat** game.']], ['Plan it', [
    'Pick one: **level up**, **mash up**, or **start fresh**.', 'List 4 to 6 parts of your idea.', 'Pick the 3 parts you must have.', 'Show your plan to Mr. Perkins.']],
    ['Build it', ['Build part 1. Test it.', 'Build parts 2 and 3. Test each one.', 'Write what is done and not done.']], TURNIN_OLD],
  f3: [OLD('your capstone'), ['Finish and share', [
    'Fix the last bugs. Play it all the way through.', 'Write instructions and credits.', 'Plan a 1-minute talk about your project.', 'Give your talk. Show your favorite code.',
    'Try 4 projects. Leave a kind comment on each.', 'Write 3 sentences about what you learned.', 'Do the **Mystery Mission** by yourself.']],
    ['Turn it in', ['Click **Share** on both projects. Copy the links.', ...DONE]]],
};
