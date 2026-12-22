// Teacher mode: ready-made lesson plans that use Starloom on a projector, and worksheets to print.
import type { Question } from "./games";

export interface PlanStep {
  minutes: number;
  /** What the teacher does or says. */
  text: string;
  /** Something in Starloom to open for this step. */
  open?: { kind: "lesson" | "tour" | "game"; id: string; label: string };
}
export interface WrittenQ { q: string; a: string; lines?: number }
export interface LessonPlan {
  id: string; title: string; ages: string; minutes: number;
  goals: string[]; steps: PlanStep[]; questions: WrittenQ[];
}

export const LESSON_PLANS: LessonPlan[] = [
  {
    id: "brightness", title: "How bright is a star?", ages: "10–14", minutes: 40,
    goals: ["Read the magnitude scale (smaller numbers are brighter)", "Tell how bright a star looks from how bright it really is"],
    steps: [
      { minutes: 5, text: "Ask: is the brightest star in the sky also the biggest? Take a show of hands and keep the answer for the end." },
      { minutes: 10, text: "Play the guided lesson on the projector. Pause on each step and ask the class to predict before it moves on.", open: { kind: "lesson", id: "lesson-brightness", label: "Lesson: How bright is a star?" } },
      { minutes: 10, text: "Play Higher or lower as a class. Split into two teams and take turns calling the answer.", open: { kind: "game", id: "compare", label: "Higher or lower" } },
      { minutes: 10, text: "Pupils fill in the worksheet in pairs." },
      { minutes: 5, text: "Back to the opening question. Sirius looks brightest because it is close, not because it is biggest." },
    ],
    questions: [
      { q: "A star has magnitude 1 and another has magnitude 4. Which looks brighter?", a: "The magnitude 1 star. Smaller numbers mean brighter." },
      { q: "Sirius is the brightest star at night. Give one reason it looks so bright.", a: "It is very close: only 8.6 light-years away (it is also hotter and bigger than the Sun)." },
      { q: "Can a star have a negative magnitude? What would that mean?", a: "Yes. It means it is brighter than magnitude 0, like Sirius (−1.5)." },
      { q: "Rigel looks a little fainter than Sirius but is about 100 times farther away. What does that tell you about Rigel?", a: "It must give out far more light: it is a supergiant, tens of thousands of times brighter than the Sun." },
      { q: "Why can we see fewer stars from a city than from the countryside?", a: "Street lights brighten the sky, so faint stars are lost against it." },
    ],
  },
  {
    id: "colour", title: "Why stars have colours", ages: "11–15", minutes: 40,
    goals: ["Link a star's colour to its temperature", "Place stars on a simple temperature scale"],
    steps: [
      { minutes: 5, text: "Show a picture of a fire or a hob ring: which part is hottest? Collect ideas." },
      { minutes: 10, text: "Run the guided lesson and stop on Betelgeuse and Rigel side by side.", open: { kind: "lesson", id: "lesson-colour", label: "Lesson: Why stars have colours" } },
      { minutes: 10, text: "Tour the life of a star and ask what colour each stage is.", open: { kind: "tour", id: "lifecycle", label: "Tour: The life of a star" } },
      { minutes: 10, text: "Worksheet in pairs." },
      { minutes: 5, text: "Exit question: is a red star hotter or cooler than the Sun?" },
    ],
    questions: [
      { q: "Put these colours in order from coolest to hottest: blue, red, yellow, white.", a: "Red, yellow, white, blue." },
      { q: "Betelgeuse is red and Rigel is blue-white. Which is hotter?", a: "Rigel (about 12,000 °C against about 3,300 °C for Betelgeuse)." },
      { q: "What colour is the Sun, and roughly how hot is its surface?", a: "Yellow-white, about 5,500 °C." },
      { q: "Why do most stars look white to our eyes at night?", a: "In dim light our eyes see colour poorly; a camera or binoculars show the colours." },
    ],
  },
  {
    id: "distance", title: "How far is a light-year?", ages: "11–16", minutes: 45,
    goals: ["Explain a light-year as a distance", "Understand that we see stars as they were in the past"],
    steps: [
      { minutes: 5, text: "Ask: how long does sunlight take to reach us? (About 8 minutes.)" },
      { minutes: 10, text: "Run the guided lesson on light-years.", open: { kind: "lesson", id: "lesson-distance", label: "Lesson: How far is a light-year?" } },
      { minutes: 10, text: "Zoom out through the scale of the universe, one step at a time, and let pupils guess each next size first.", open: { kind: "game", id: "scale", label: "Scale of the universe" } },
      { minutes: 10, text: "Play Light time machine: when did each star's light set off?", open: { kind: "game", id: "light", label: "Light time machine" } },
      { minutes: 10, text: "Worksheet, then share answers." },
    ],
    questions: [
      { q: "What is a light-year: a time or a distance?", a: "A distance: how far light travels in one year, about 9.5 trillion km." },
      { q: "Proxima Centauri is 4.2 light-years away. If it exploded today, when would we see it?", a: "In about 4.2 years." },
      { q: "Light from a star 50 light-years away reaches you tonight. In which year did it set off?", a: "Fifty years ago (this year minus 50)." },
      { q: "Why do astronomers say looking out into space is looking back in time?", a: "Light takes time to travel, so we see things as they were when the light left them." },
      { q: "The Andromeda Galaxy is 2.5 million light-years away. What were humans' ancestors doing when its light set off?", a: "Early humans were only just appearing in Africa; there were no modern humans yet.", lines: 3 },
    ],
  },
  {
    id: "north", title: "Finding your way by the stars", ages: "9–13", minutes: 35,
    goals: ["Find the Pole Star from the Plough", "Know that the stars turn around the pole during the night"],
    steps: [
      { minutes: 5, text: "Ask: before compasses, how did sailors know which way was north?" },
      { minutes: 10, text: "Run the guided lesson on finding north.", open: { kind: "lesson", id: "lesson-north", label: "Lesson: Finding north by the stars" } },
      { minutes: 10, text: "Star hunt: pupils come up and find the named star on the projected map.", open: { kind: "game", id: "hunt", label: "Star hunt" } },
      { minutes: 10, text: "Worksheet. Homework: find the Plough tonight (northern sky) with an adult." },
    ],
    questions: [
      { q: "Which two stars of the Plough point to the Pole Star?", a: "Dubhe and Merak, the two at the end of the 'pan'." },
      { q: "Why does the Pole Star hardly move during the night?", a: "It sits almost exactly above Earth's North Pole, the point the sky turns around." },
      { q: "Is the Pole Star the brightest star in the sky?", a: "No. It is only about the 48th brightest." },
      { q: "If you face the Pole Star, which way is east?", a: "To your right." },
    ],
  },
  {
    id: "constellations", title: "Pictures in the sky", ages: "8–12", minutes: 40,
    goals: ["Recognise five well-known constellations", "Know that constellations are patterns we see, not groups of stars close together"],
    steps: [
      { minutes: 5, text: "Show the sky with no lines. Ask: what shapes can you see?" },
      { minutes: 10, text: "Take the highlights tour.", open: { kind: "tour", id: "highlights", label: "Tour: Highlights of the sky" } },
      { minutes: 10, text: "Constellation quiz as teams: the map flies to a shape, teams write down its name.", open: { kind: "game", id: "con", label: "Constellation quiz" } },
      { minutes: 10, text: "Each pupil invents a constellation, then the class makes one together on the projector.", open: { kind: "game", id: "maker", label: "Make a constellation" } },
      { minutes: 5, text: "Exit question: are the stars in Orion all the same distance from us?" },
    ],
    questions: [
      { q: "Name the constellation with three stars in a row as a belt.", a: "Orion." },
      { q: "Which constellation looks like a W (or an M)?", a: "Cassiopeia." },
      { q: "Are the stars of a constellation close together in space?", a: "Usually not. They only line up as seen from Earth; some are far behind others." },
      { q: "Draw your own constellation and give it a name.", a: "Any answer: check it is joined dots with a name.", lines: 6 },
    ],
  },
  {
    id: "neighbours", title: "Our neighbours in space", ages: "12–16", minutes: 45,
    goals: ["Describe the Solar System, the Milky Way and the Local Group in order of size", "Know the nearest stars to the Sun"],
    steps: [
      { minutes: 5, text: "Ask pupils to put these in size order: Moon, Milky Way, Solar System, Earth, the universe." },
      { minutes: 15, text: "Fly to the nearest stars.", open: { kind: "tour", id: "neighbours", label: "Tour: Our stellar neighbourhood" } },
      { minutes: 10, text: "Zoom from Earth to the edge of the observable universe.", open: { kind: "game", id: "scale", label: "Scale of the universe" } },
      { minutes: 10, text: "Worksheet." },
      { minutes: 5, text: "Check the opening order together." },
    ],
    questions: [
      { q: "Name the nearest star to the Sun and its distance.", a: "Proxima Centauri, about 4.2 light-years." },
      { q: "Put in order from smallest to largest: Milky Way, Solar System, Local Group, Earth.", a: "Earth, Solar System, Milky Way, Local Group." },
      { q: "About how many stars are in the Milky Way?", a: "Hundreds of billions (100 to 400 billion)." },
      { q: "Which large galaxy is heading towards the Milky Way?", a: "The Andromeda Galaxy; they will merge in about 4.5 billion years." },
    ],
  },
  {
    id: "events", title: "What's up this month", ages: "Any", minutes: 30,
    goals: ["Use a sky calendar to plan observing", "Explain why eclipses and planet sightings happen when they do"],
    steps: [
      { minutes: 5, text: "Ask: has anyone seen an eclipse, a shooting star or a planet?" },
      { minutes: 10, text: "Open the space calendar for your town and pick three events to show on the sky with See it.", open: { kind: "game", id: "calendar", label: "Space calendar" } },
      { minutes: 10, text: "Look at the next meteor shower: where in the sky, and what time of night is best?", open: { kind: "game", id: "meteors", label: "Meteor showers" } },
      { minutes: 5, text: "Pupils write down one event they will try to see, with the date." },
    ],
    questions: [
      { q: "What lines up to make a solar eclipse?", a: "The Sun, the Moon and Earth, with the Moon in the middle." },
      { q: "Why is a full Moon a bad night to watch a meteor shower?", a: "Its light brightens the sky and hides the fainter meteors." },
      { q: "What does it mean when Mars is 'at opposition'?", a: "Earth is between Mars and the Sun, so Mars is closest, brightest and up all night." },
      { q: "Write down one event from the calendar, its date and where to look.", a: "Any event from the calendar with its date and direction.", lines: 3 },
    ],
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A printable worksheet: the plan's questions, any extra quiz questions, then an answer key on its own page. */
export function worksheetHtml(plan: LessonPlan, extra: Question[], className = ""): string {
  const letters = "ABCD";
  const written = plan.questions.map((q) => `<li><p>${esc(q.q)}</p>${'<div class="line"></div>'.repeat(q.lines ?? 2)}</li>`).join("");
  const picks = extra.map((q) => `<li><p>${esc(q.prompt)}</p><ol class="opts">${q.choices.map((c, k) => `<li><span class="box"></span>${letters[k]}. ${esc(c)}</li>`).join("")}</ol></li>`).join("");
  const key = [
    ...plan.questions.map((q) => `<li>${esc(q.a)}</li>`),
    ...extra.map((q) => `<li>${letters[q.answer]}. ${esc(q.choices[q.answer])}: ${esc(q.explain)}</li>`),
  ].join("");
  const n = plan.questions.length;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(plan.title)} · Starloom worksheet</title>
<style>
  body { font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111; max-width: 720px; margin: 24px auto; padding: 0 20px; }
  header { display: flex; justify-content: space-between; align-items: end; border-bottom: 2px solid #111; padding-bottom: 8px; }
  h1 { font-size: 26px; margin: 0; } .meta { font-size: 13px; color: #444; }
  .who { display: flex; gap: 24px; margin: 14px 0 6px; font-size: 14px; } .who span { flex: 1; border-bottom: 1px solid #999; padding-bottom: 2px; }
  h2 { font-size: 16px; margin: 22px 0 6px; text-transform: uppercase; letter-spacing: .04em; }
  ol.qs > li { margin: 0 0 16px; break-inside: avoid; } ol.qs p { margin: 0 0 6px; }
  .line { border-bottom: 1px solid #bbb; height: 26px; }
  ol.opts { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 24px; }
  .box { display: inline-block; width: 12px; height: 12px; border: 1.5px solid #111; margin-right: 6px; vertical-align: -1px; }
  .goals { font-size: 13px; color: #333; } footer { margin-top: 24px; font-size: 12px; color: #666; }
  .key { page-break-before: always; break-before: page; } .key li { margin-bottom: 6px; }
  .print { position: fixed; top: 12px; right: 12px; padding: 8px 14px; font: inherit; cursor: pointer; }
  @media print { .print { display: none; } body { margin: 0 auto; } }
</style></head><body>
<button class="print" onclick="print()">Print</button>
<header><div><div class="meta">Starloom worksheet${className ? ` · ${esc(className)}` : ""}</div><h1>${esc(plan.title)}</h1></div><div class="meta">Ages ${esc(plan.ages)}</div></header>
<div class="who"><span>Name:</span><span>Date:</span></div>
<p class="goals"><b>Today you will:</b> ${plan.goals.map(esc).join("; ")}.</p>
<h2>Questions</h2><ol class="qs">${written}</ol>
${picks ? `<h2>Tick the right answer</h2><ol class="qs" start="${n + 1}">${picks}</ol>` : ""}
<footer>Made with Starloom · savir18.github.io/STARMAP</footer>
<div style="page-break-before: always"></div>
<section class="key"><h2>Answers (for the teacher)</h2><ol>${key}</ol></section>
</body></html>`;
}
