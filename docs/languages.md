# Languages

The site is written in English. For another language, `src/i18n/i18n.ts` loads a dictionary and swaps text into the page, including text that appears later. English visitors download none of this. Anything missing from a dictionary stays in English.

**The Hindi and Spanish text was written by an AI and has not been checked by a native speaker.** Corrections are welcome: edit `src/i18n/hi.json` or `es.json`.

## The files

Each line is the exact English text and its translation.

- `{#}` stands for a number: `"{#} days ago"`.
- `{}` stands for any text, which is looked up in turn: `"{} at opposition"`.
- The parts must stay in the same order as in English. Rephrase if the language wants them the other way round.

## Adding a language

1. Copy `es.json`, translate the right-hand side, and save it under the language's code.
2. In `i18n.ts`, add the code to `Lang`, `LANGS`, `dateLocale` and the import in `startI18n`.
3. Add it to `tests/i18n.test.ts`, which checks that no phrase or changing part is missing.

Mark names that must not be translated with `translate="no"`.
