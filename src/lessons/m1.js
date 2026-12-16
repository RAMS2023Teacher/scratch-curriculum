SQ_LESSONS.m1 = {
  title: "Bug Hunters & Code Readers",
  tagline: "Every coder makes bugs. Great coders can find them and read any code.",
  mission: "Find and fix bugs, then read code that someone else wrote.",
  minutes: "45",
  skill: "Debugging & Reading Code",
  goal: "By the end of this quest you will find and fix four bugs with the same four moves, and explain what a script in someone else's project does.",
  vocab: [
    { term: "Bug", def: "A mistake in code that makes the program do something you did not expect.", icon: "🐛" },
    { term: "Debugging", def: "Finding a bug and fixing it.", icon: "🔍" },
    { term: "Expected vs. actual", def: "What you wanted to happen, and what really happened. The difference is the bug.", icon: "⚖️" },
    { term: "Trace", def: "Read code one block at a time, the same way the computer runs it.", icon: "👣" },
    { term: "Test", def: "Run the program on purpose to check if it works.", icon: "🧪" }
  ],
  warmup: "Think of one time your project did not do what you wanted. What did you want to happen? What really happened? Tell a neighbor, or write one sentence.",
  needs: [],
  steps: [
    {
      title: "How a bug hunt works",
      open: true,
      short: "Make a new project called Bug Hunt. Then read the four moves.",
      text: "Make a <b>new</b> project and name it <b>Bug Hunt</b>. All four bugs go in this one project, on the cat.<br>In this quest the scripts are <b>broken on purpose</b>. Yes, you build the broken script first! Every bug uses the same four moves:<br><b>1. Build</b> the broken script, exactly as shown.<br><b>2. Run</b> it and watch. What should happen? What really happens?<br><b>3. Find</b> the bug. Read the script one block at a time, like the computer does.<br><b>4. Fix</b> the script you built, then run it again to check.<br>When a bug is fixed, leave the fixed script in your project and go to the next bug."
    },
    {
      title: "Bug 1: The frozen cat",
      short: "We do this one together. Follow the four moves. The fix is shown.",
      text: "<b>Why it was broken:</b> an <code>if</code> block checks only one time. The script started, checked the key, saw you were not pressing it, and ended.<br><b>Why the fix works:</b> <code>forever</code> makes the <code>if</code> check again and again, so it catches the key when you press it.",
      where: "Cat sprite (Sprite1)",
      scaffold: "full",
      bug: "when green flag clicked\nif <key (right arrow v) pressed?> then\nchange x by (10)\nend",
      run: "Click the green flag. Then press the right arrow key a few times.<br><b>Should happen:</b> the cat moves right. <b>Really happens:</b> the cat does not move.",
      clue: "The <code>if</code> checks the key only ONE time, right when you click the flag. You were not pressing the key yet. Then the script is over. Nothing checks again.",
      blocks: "when green flag clicked\nforever\nif <key (right arrow v) pressed?> then\nchange x by (10)\nend\nend",
      tip: "To fix it, drag a forever block from Control. Put it under the hat block, and put the whole if block inside it."
    },
    {
      title: "Bug 2: The score that will not reset",
      short: "Now you try. Follow the four moves and fix it yourself.",
      text: "<b>Why it was broken:</b> a variable keeps its number until a block changes it. Clicking the green flag does not set it back by itself.<br>Good games always set the score to 0 at the start.",
      where: "Cat sprite (Sprite1)",
      scaffold: "goal",
      prep: "First make a variable called <code>score</code>. These are two more scripts on the cat. Keep your Bug 1 script.",
      bug: "when this sprite clicked\nchange [score v] by (1)\n\nwhen green flag clicked\ngo to x: (0) y: (0)",
      run: "Click the cat 3 times. The score is 3. Now click the green flag to start a new game.<br><b>Should happen:</b> the score goes back to 0. <b>Really happens:</b> the score is still 3.",
      clue: "Read the green flag script one block at a time. Does any block put the score back to 0? You need to add one block.",
      blocks: "when green flag clicked\nset [score v] to (0)\ngo to x: (0) y: (0)",
      shots: ["make-variable"],
      tip: "Look in Variables for the block that starts with the word set."
    },
    {
      title: "Bug 3: The missing cat",
      short: "Follow the four moves. Fix it so the cat always comes back.",
      text: "<b>Why it was broken:</b> a hidden sprite stays hidden until a block shows it again. The green flag does not undo it by itself.<br>This is called a <b>reset bug</b>. Bug 2 was one too!",
      where: "Cat sprite (Sprite1)",
      scaffold: "goal",
      prep: "Two more scripts on the cat. Keep your other scripts.",
      bug: "when [h v] key pressed\nhide\n\nwhen green flag clicked\nsay [Here I am!] for (2) seconds",
      run: "Press the <b>h</b> key. The cat hides. Now click the green flag.<br><b>Should happen:</b> you see the cat say \"Here I am!\" <b>Really happens:</b> the cat is still hidden.",
      clue: "What did the cat do the last time? Does the green flag script undo it? Add one block from Looks. Do not change the h key script.",
      blocks: "when green flag clicked\nshow\nsay [Here I am!] for (2) seconds",
      tip: "The block you need is the opposite of hide."
    },
    {
      title: "Bug 4: The message that never arrives",
      short: "Follow the four moves. This bug hides in a name.",
      text: "<b>Why it was broken:</b> Scratch thinks <code>start game</code> and <code>start gmae</code> are two different messages. The cat sends one. The apple waits for the other one forever.<br>Names must match letter for letter.",
      where: "Cat sprite AND Apple sprite",
      scaffold: "goal",
      prep: "Add the <b>Apple</b> sprite. The first script goes on the <b>cat</b>: pick <b>New message</b> and type <code>start game</code>. The second script goes on the <b>Apple</b>: pick <b>New message</b> again and type it wrong on purpose: <code>start gmae</code>.",
      bug: "when green flag clicked\nbroadcast (start game v)\n\nwhen I receive [start gmae v]\nsay [Let's go!] for (2) seconds",
      run: "Click the green flag.<br><b>Should happen:</b> the apple says \"Let's go!\" <b>Really happens:</b> the apple says nothing.",
      clue: "Read the message name on the cat's block. Now read the message name on the apple's block. Go letter by letter. Fix the apple's block.",
      blocks: "when I receive [start game v]\nsay [Let's go!] for (2) seconds",
      tip: "Click the little arrow on the apple's when I receive block and pick the other message."
    },
    {
      title: "Code Reader",
      short: "Open someone else's project and explain one script. You do not build anything.",
      text: "Good bug hunters can read code they did not write. Open a classmate's shared project from your teacher's class studio.<br>1. Click <b>See Inside</b>.<br>2. Pick ONE short script (4 to 10 blocks).<br>3. Read it one block at a time. Fill in the sentences below.<br>4. Change one number in it. Guess what will happen first. Then click the green flag.<br>You do not need to save. Your changes do not hurt their project.",
      solo: "No classmate projects yet? Open your teacher's example project, or a Starter Project on the Scratch website: click <b>Ideas</b> at the top, then scroll to <b>Starter Projects</b>.",
      frame: "Project name: ___\nThis script starts when ___.\nFirst it ___. Then it ___. Last it ___.\nMy guess: if I change ___ to ___, then ___.\nWhat really happened: ___",
      tip: "See a block you do not know? Drag it out alone and click it to see what it does. Then put it back."
    },
    {
      title: "Bug swap",
      short: "Hide one bug in a copy of your project for a partner.",
      stretch: true,
      text: "Open a project you made in another quest. Click <b>File</b>, then <b>Save as a copy</b>, so your real project stays safe. In the copy, make ONE small bug: a wrong number, a missing reset, or a block in the wrong place. Swap computers with a partner who is also on this step. Use the four moves to find and fix their bug.",
      solo: "No partner free? Open your teacher's Mystery Bug project. It has three hidden bugs. Find and fix as many as you can.",
      tip: "Keep it fair: only one small bug, and you must know how to fix it yourself."
    }
  ],
  quiz: [
    {
      q: "Trace this script. What happens when you click the green flag?",
      blocks: "when green flag clicked\nset [score v] to (0)\nwait until <(score) > (5)>\nsay [You win!]",
      choices: [
        "The sprite says You win! right away",
        "The sprite says You win! after 5 seconds",
        "The sprite never says anything",
        "The score goes up to 6"
      ],
      answer: 2,
      explain: "Nothing ever changes the score, so it stays 0. The wait until waits forever."
    },
    {
      q: "Trace this script. What will the sprite say?",
      blocks: "when green flag clicked\nset [lives v] to (3)\nchange [lives v] by (-1)\nif <(lives) = (3)> then\nsay [Full health!]\nelse\nsay [Ouch!]\nend",
      choices: [
        "Ouch!",
        "Full health!",
        "Both messages",
        "Nothing"
      ],
      answer: 0,
      explain: "Lives starts at 3, then changes by -1 to 2. 2 is not 3, so the else part runs."
    }
  ],
  challenge: {
    title: "Bug-proof countdown",
    short: "Build a countdown from ten that ends with Blast off.",
    text: "Make a variable called count. When the green flag is clicked, the sprite should say 10, then 9, then 8, and so on, one number each second, down to 1. Then it says Blast off! Test it two times in a row. Does it still start at 10 the second time? If not, you have a reset bug to fix.",
    answer: "when green flag clicked\nset [count v] to (10)\nrepeat (10)\nsay (count) for (1) seconds\nchange [count v] by (-1)\nend\nsay [Blast off!]"
  },
  checklist: [
    "My Bug Hunt project has all four fixed scripts in it",
    "I ran each one again after I fixed it, and it works",
    "My score goes back to 0 and my cat shows when I click the green flag",
    "I explained what one script in someone else's project does"
  ],
  submit: "Share your Bug Hunt project and paste the link.",
  teacherNotes: "Pacing: how it works 3 min, Bug 1 (together) 6, Bug 2 7, Bug 3 5, Bug 4 7, Code Reader 10. Bug swap is a stretch. Every bug card has the same four numbered moves: build the broken script (shown on the card with a dashed orange border), run it, find the bug, fix the script they built. Bug 1 shows the fix; Bugs 2 to 4 hide it behind 'Stuck? Show me the fix'. Model Bug 1 on the projector so students see that building a broken script first is the point. All four bugs live in ONE project (Bug Hunt) on the cat, and the fixed scripts stay there, so the turned-in project should have: a forever + if arrow key script, a green flag script with set score to 0, a green flag script with show, and matching start game messages. Before class: make a class studio of shared projects for Code Reader, and a 'Mystery Bug' project with 3 small bugs for the solo option. Misconceptions: (1) students think an if 'keeps watching' by itself; it checks once unless it is in a loop. (2) Students expect the green flag to reset everything; Bugs 2 and 3 are both reset bugs. (3) In Bug 4 Scratch makes 'start gmae' a separate message, so nothing looks broken inside either script. (4) Some students build a second, fixed script next to the broken one; then both run. Have them delete the broken one. Accommodations: the Code Reader sentences can be answered out loud; students who need less reading can do Bugs 1 to 3 and Code Reader."
};
