[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

# Teach It Back

**Teach a curious AI pupil something you know.** Pick one small thing — a reef knot, a card game, a word from your dialect, how to read a map. Explain it in your own words. Pippin asks questions, then tries to explain it back. You decide whether it got it.

Built for [Pollinations quest #24039](https://github.com/pollinations/pollinations/issues/24039).

## How it works

- The learner writes a short lesson.
- A Pollinations text model plays Pippin: one focused question at a time, then an explanation in its own words.
- The learner grades the explanation and can give one correction; Pippin tries again.
- No account, lesson, transcript, or correction is stored by the app.

**Live:** https://measurerain-hash.github.io/teach-it-back/

## Run locally

It is a static app — open `index.html`, or serve the folder:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Billing and privacy

The page uses the [Pollinations Connect](https://github.com/pollinations/pollinations/blob/main/BRING_YOUR_OWN_POLLEN.md) drop-in widget. A visitor signs in with their own Pollinations account, and the app reads only the widget's scoped API key. Model calls are billed to that visitor's balance. The app never asks for a key and has no backend.

Only the lesson, questions, answers, and corrections are sent to the text model. Nothing is logged or stored by this app.

## Files

```
index.html   the page and the lesson flow
app.js       the pupil loop and Pollinations model calls
style.css    responsive editorial layout
```

## License

MIT.
