/* Scratch Quest — unit diagnostic: a pre-check and a post-check for measuring growth (student learning goals).
 * Server-side only (the answers never reach a student's page).
 *
 * The two forms are PARALLEL: item N on the pre-check and item N on the post-check test the same skill and the
 * same MA DLCS standard with a different question, so the two scores can be compared fairly and the post-check
 * cannot be passed by remembering the pre-check.
 *
 * Each item: k = skill, s = standard (code without the "6-8." prefix), from = the quest that teaches it,
 * pre / post = { q, blocks (optional scratchblocks text), c: [four choices], a: index of the right one }.
 * Students also get an "I don't know yet" choice on every question; it counts as not correct.
 */
var SQ_ASSESS = (function () {
  var ITEMS = [
    { k: 'Sequence', s: 'CT.d.5', from: 't2',
      pre: { q: 'You click the green flag. Where is the sprite at the end?', blocks: 'when green flag clicked\ngo to x: (0) y: (0)\nchange x by (50)\nchange y by (-20)\nchange x by (10)', c: ['x: 60, y: -20', 'x: 50, y: -20', 'x: 60, y: 20', 'x: 10, y: -20'], a: 0 },
      post: { q: 'You click the green flag. Where is the sprite at the end?', blocks: 'when green flag clicked\ngo to x: (0) y: (0)\nchange y by (40)\nchange x by (-30)\nchange y by (10)', c: ['x: -30, y: 40', 'x: 30, y: 50', 'x: -30, y: 50', 'x: -30, y: 10'], a: 2 } },
    { k: 'Coordinates', s: 'CT.b.2', from: 't1',
      pre: { q: 'A sprite is in the center of the Stage. Which block moves it toward the TOP?', c: ['change x by 50', 'change y by 50', 'change y by -50', 'change x by -50'], a: 1 },
      post: { q: 'A sprite is in the center of the Stage. Which block moves it toward the LEFT side?', c: ['change y by -50', 'change x by 50', 'change y by 50', 'change x by -50'], a: 3 } },
    { k: 'Events', s: 'CT.d.3', from: 't2',
      pre: { q: 'A sprite should meow only when someone clicks ON it. Which block goes on top of the script?', c: ['when green flag clicked', 'when space key pressed', 'forever', 'when this sprite clicked'], a: 3 },
      post: { q: 'Music should start as soon as the project starts. Which block goes on top of the script?', c: ['when this sprite clicked', 'when green flag clicked', 'wait 1 seconds', 'repeat 10'], a: 1 } },
    { k: 'Loops: counting', s: 'CT.d.4', from: 't3',
      pre: { q: 'How many steps does the sprite move in all?', blocks: 'repeat (4)\nmove (10) steps\nmove (5) steps\nend', c: ['15', '40', '60', '4'], a: 2 },
      post: { q: 'How many steps does the sprite move in all?', blocks: 'repeat (3)\nmove (20) steps\nmove (10) steps\nend', c: ['30', '90', '60', '3'], a: 1 } },
    { k: 'Loops: choosing', s: 'CT.b.1', from: 't3',
      pre: { q: 'A cat should keep walking back and forth for as long as the project runs. Which block is the best choice?', c: ['repeat 10', 'wait 10 seconds', 'if then', 'forever'], a: 3 },
      post: { q: 'A star should spin around exactly 5 times, then stop. Which block is the best choice?', c: ['forever', 'if then', 'repeat 5', 'wait 5 seconds'], a: 2 } },
    { k: 'If then', s: 'CT.d.4', from: 't4',
      pre: { q: 'The sprite is NOT touching the Wall. What does this script do?', blocks: 'when green flag clicked\nforever\nif <touching (Wall v)?> then\ngo to x: (0) y: (0)\nend\nend', c: ['It sends the sprite to the center', 'Nothing happens to the sprite until it touches the Wall', 'It stops the project', 'It deletes the Wall'], a: 1 },
      post: { q: 'Nobody is pressing the space key. What does the sprite do?', blocks: 'when green flag clicked\nforever\nif <key (space v) pressed?> then\nchange y by (10)\nend\nend', c: ['It moves up again and again', 'It moves up one time', 'It stays where it is until space is pressed', 'The project stops'], a: 2 } },
    { k: 'If else', s: 'CT.b.2', from: 't5',
      pre: { q: 'The score is 3. What does the sprite say?', blocks: 'if <(score) > (5)> then\nsay [You win!]\nelse\nsay [Keep trying]\nend', c: ['Keep trying', 'You win!', 'Both, one after the other', 'Nothing'], a: 0 },
      post: { q: 'Lives is 2. What does the sprite say?', blocks: 'if <(lives) < (1)> then\nsay [Game over]\nelse\nsay [Keep going]\nend', c: ['Game over', 'Nothing', 'Both, one after the other', 'Keep going'], a: 3 } },
    { k: 'Edge cases', s: 'CT.b.5', from: 't5',
      pre: { q: 'The score is exactly 10. What happens?', blocks: 'if <(score) > (10)> then\nsay [New level!]\nend', c: ['It says New level!', 'Nothing. 10 is not greater than 10.', 'The score changes to 11', 'The project stops'], a: 1 },
      post: { q: 'The time is exactly 5. What happens?', blocks: 'if <(time) < (5)> then\nsay [Hurry!]\nend', c: ['It says Hurry!', 'The time changes to 4', 'Nothing. 5 is not less than 5.', 'The project stops'], a: 2 } },
    { k: 'Variables', s: 'CT.d.5', from: 't5',
      pre: { q: 'What number is score at the end?', blocks: 'set [score v] to (2)\nchange [score v] by (3)\nchange [score v] by (3)\nset [score v] to (1)\nchange [score v] by (4)', c: ['13', '9', '4', '5'], a: 3 },
      post: { q: 'What number is coins at the end?', blocks: 'set [coins v] to (10)\nchange [coins v] by (-4)\nset [coins v] to (3)\nchange [coins v] by (2)\nchange [coins v] by (2)', c: ['7', '13', '3', '8'], a: 0 } },
    { k: 'Messages', s: 'CT.d.4', from: 't5',
      pre: { q: 'The Button sprite runs broadcast start. What happens?', c: ['Only the Button’s own scripts run', 'Every script that begins with when I receive start runs', 'Every script in the project runs', 'The project stops'], a: 1 },
      post: { q: 'A Door should open when the Key sprite is clicked. What is the best way for the Key to tell the Door?', c: ['The Key broadcasts a message, and the Door has a when I receive script', 'Put the Door’s scripts inside the Key', 'Use a forever loop on the Key', 'Sprites cannot talk to each other'], a: 0 } },
    { k: 'Finding a bug', s: 'CT.d.6', from: 'm1',
      pre: { q: 'The score should go up by 1 for every apple you catch, but it stays at 1. What is the bug?', blocks: 'when green flag clicked\nforever\nif <touching (Apple v)?> then\nset [score v] to (1)\nend\nend', c: ['It should use change score by 1, not set score to 1', 'The forever should be a repeat', 'touching should be a key press', 'Nothing is wrong'], a: 0 },
      post: { q: 'The timer should count down 10, 9, 8... but it stays at 10. What is the bug?', blocks: 'when green flag clicked\nset [time v] to (10)\nforever\nwait (1) seconds\nset [time v] to (10)\nend', c: ['The wait should be longer', 'Inside the loop it should use change time by -1', 'The forever should be an if', 'Nothing is wrong'], a: 1 } },
    { k: 'Debugging steps', s: 'CS.a.7', from: 'm1',
      pre: { q: 'Your game does something strange. What is the BEST first step?', c: ['Delete everything and start again', 'Ask the teacher to fix it', 'Test it and watch closely to find exactly where it goes wrong', 'Add more blocks until it works'], a: 2 },
      post: { q: 'You just fixed a bug in your project. What should you do next?', c: ['Turn it in right away', 'Test it again to check the fix worked and nothing else broke', 'Delete the old scripts', 'Change the sprite'], a: 1 } },
    { k: 'My Blocks', s: 'CT.a.2', from: 'm2',
      pre: { q: 'Your project uses the same 6 blocks in four different places. What is the best improvement?', c: ['Make a My Block from those 6 blocks and use it four times', 'Copy the 6 blocks one more time', 'Use a different sprite', 'Delete three of the copies'], a: 0 },
      post: { q: 'Why would a programmer make their own block called jump?', c: ['It makes the sprite bigger', 'Scratch will not run without it', 'The jump code is written once, has a clear name, and can be reused', 'To use more blocks'], a: 2 } },
    { k: 'Breaking down a problem', s: 'CT.b.3', from: 'f2',
      pre: { q: 'You want to build a maze game. What is the best way to start?', c: ['Build the whole game, then test it at the end', 'Break it into small parts (player moves, walls, goal) and build one part at a time', 'Start with the sounds', 'Copy a game someone else made'], a: 1 },
      post: { q: 'Which list breaks a catch game into good small parts?', c: ['Make a game; test the game', 'Pick colors; pick more colors', 'Make it fun; make it more fun', 'Player moves; things fall; score goes up; game over'], a: 3 } },
    { k: 'Comparing solutions', s: 'CT.b.4', from: 't3',
      pre: { q: 'Script 1 has ten move 10 steps blocks in a row. Script 2 has one repeat 10 with move 10 steps inside. Which is true?', c: ['Only Script 1 works', 'Only Script 2 works', 'Both move the sprite 100 steps. Script 2 is shorter and easier to change.', 'They do different things'], a: 2 },
      post: { q: 'One script draws a square with 8 blocks: move, turn, move, turn... Another uses one repeat 4 with move and turn inside. Which is true?', c: ['Both draw a square. The repeat one is shorter and easier to change.', 'Only the 8-block script draws a square', 'Only the repeat script draws a square', 'Neither one works'], a: 0 } },
    { k: 'Sharing safely', s: 'CAS.a.3', from: 't1',
      pre: { q: 'You share a Scratch project online. Which of these is safe to put in it?', c: ['Your full name', 'Your home address', 'A made-up character name', 'Your school and your grade'], a: 2 },
      post: { q: 'Why should you think before you post a project or comment online?', c: ['Posts disappear after one day', 'Other people can see it, and it can stay online for a long time', 'Only your teacher can see it', 'It does not matter what you post'], a: 1 } }
  ];
  // what a student sees: no answers, no standards
  function forStudent(which) { return ITEMS.map(function (it) { var x = it[which]; return { q: x.q, blocks: x.blocks || '', c: x.c }; }); }
  function grade(which, answers) {
    var right = [], score = 0;
    ITEMS.forEach(function (it, i) { var ok = Number((answers || [])[i]) === it[which].a; right.push(ok ? 1 : 0); if (ok) score++; });
    return { score: score, right: right };
  }
  return { ITEMS: ITEMS, forStudent: forStudent, grade: grade, total: ITEMS.length };
})();
