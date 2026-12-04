# Unit check-ins: pre-check and post-check

Two 16-question multiple-choice check-ins for measuring student growth across the Scratch unit (for example for a Student Learning Goal). The questions live in `src/assess.js`.

## How they are built

- **Parallel forms.** Question N on the pre-check and question N on the post-check test the same skill and the same MA DLCS standard, with a different question. Scores can be compared fairly, and the post-check cannot be passed by remembering the pre-check.
- **"I don’t know yet"** is a choice on every question and counts as not correct. It cuts down on lucky guesses, so the starting score is more honest.
- **Graded on the server.** The answers never reach a student’s page. Students see no score after the pre-check; after the post-check they see both scores and their growth.
- **Required while open.** A student who has not taken the open check-in is taken to it as soon as they sign in (after making their character if they are brand new) and cannot open quests, the arcade or anything else until they turn it in. Close the check-in on the Growth page to let absent students move on without it.
- **Taken once each**, while you have that check-in open for the class (Growth page). Finishing one earns +20 XP whatever the score, and it is not a grade.

## Blueprint

| # | Skill | Standard | Taught in |
|---|---|---|---|
| 1 | Sequence | 6-8.CT.d.5 Trace programs step-by-step in order to predict their behavior. | Quest 2 |
| 2 | Coordinates | 6-8.CT.b.2 Use logical reasoning to predict outputs given varying inputs. | Quest 1 |
| 3 | Events | 6-8.CT.d.3 Create a program, individually and collaboratively, that implements an algorithm to achieve a given goal. | Quest 2 |
| 4 | Loops: counting | 6-8.CT.d.4 Implement problem solutions using a programming language, including all of the following: looping behavior, conditional statements, expressions, variables, and functions. | Quest 3 |
| 5 | Loops: choosing | 6-8.CT.b.1 Design solutions that use repetition and conditionals. | Quest 3 |
| 6 | If then | 6-8.CT.d.4 Implement problem solutions using a programming language, including all of the following: looping behavior, conditional statements, expressions, variables, and functions. | Quest 4 |
| 7 | If else | 6-8.CT.b.2 Use logical reasoning to predict outputs given varying inputs. | Quest 5 |
| 8 | Edge cases | 6-8.CT.b.5 Recognize that boundaries need to be taken into account for an algorithm to produce correct results. | Quest 5 |
| 9 | Variables | 6-8.CT.d.5 Trace programs step-by-step in order to predict their behavior. | Quest 5 |
| 10 | Messages | 6-8.CT.d.4 Implement problem solutions using a programming language, including all of the following: looping behavior, conditional statements, expressions, variables, and functions. | Quest 5 |
| 11 | Finding a bug | 6-8.CT.d.6 Use an iterative approach in development and debugging to understand the dimensions of a problem clearly. | Quest 8 |
| 12 | Debugging steps | 6-8.CS.a.7 Identify steps involved in diagnosing and solving routine hardware and software problems (e.g., power, connections, application window or toolbar, cables, ports, network resources, video, sound) that occur during everyday computer use. | Quest 8 |
| 13 | My Blocks | 6-8.CT.a.2 Define a simple function that represents a more complex task/problem and can be reused to solve similar tasks/problems. | Quest 9 |
| 14 | Breaking down a problem | 6-8.CT.b.3 Individually and collaboratively, decompose a problem and create a sub-solution for each of its parts (e.g., video game, robot obstacle course, making dinner). | Quest 13 |
| 15 | Comparing solutions | 6-8.CT.b.4 Recognize that more than one algorithm can solve a given problem. | Quest 3 |
| 16 | Sharing safely | 6-8.CAS.a.3 Explain the connection between the persistence of data on the Internet, personal online identity, and personal privacy. | Quest 1 |

## Using it for an SLG

1. The **pre-check** is already open for every class: students are taken to it at first sign-in. Give about 10 minutes. (More → Growth: check-ins shows who has taken it and lets you close it.)
2. Teach the unit.
3. Open the **post-check** after the last quest.
4. On the Growth page, set the growth target, then **Copy SLG summary**. It has class results, results by standard, the questions missed most, and standards coverage, with no student names.

The default target is: a student meets the goal by scoring 80% or higher on the post-check, or by growing 30 percentage points or more. Change the points on the Growth page.

## What it does not measure

Multiple-choice questions cannot show whether a student can design, build, publish or present a project. Those standards are listed on the Growth page under "Not on the check-in" and are judged with the project rubrics in the Review queue.
