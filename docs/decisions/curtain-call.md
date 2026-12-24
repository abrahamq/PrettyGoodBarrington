# Decisions: Curtain Call

Choices for `src/scenes/minigames/CurtainCall.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## Phase 5: Curtain Call (2026-09-30)

1. **Music made in code.** "Opening Night" is played by a small Web Audio synthesizer (`src/audio/synth.ts`): drums from noise and pitch sweeps, triangle-wave bass and chords, and a square-wave lead. No recordings or existing songs; see `CREDITS.md`. The chords follow a common I-vi-IV-V pattern (C, Am, F, G).
2. **The chart drives the melody.** Every chart note plays a lead note at the same moment (lane picks the chord tone: left root, down third, up fifth, right octave), so the notes you tap are the melody you hear and cannot drift apart. A test checks this for every note.
3. **The chart.** `src/data/charts/openingNight.json`: 112 BPM, 68 notes on whole beats from beat 8 to beat 104 (about 56 seconds), no two notes closer than one beat, no chords. Bars 0-1 are a drum count-in with clicks. The file follows the plan's format (`bpm`, `offsetMs`, `notes: [{ beat, lane }]`), plus a `title`.
4. **Timing.** Song time comes from the AudioContext clock. A tap is timed from its browser event timestamp, moved onto the audio clock, so a late frame does not make a tap late. Great is within 50 ms, Good within 100 ms (configurable in `CURTAIN_CALL.windows`); a note more than 100 ms late is a Miss. A tap with no note in reach does nothing (no penalty).
5. **Calibration.** The offset (`audioOffsetMs` in `msq-settings`, -300 to +300 ms) is added to the latency the browser reports (`baseLatency + outputLatency`, where available). Positive means the player hears the music late, so notes are drawn and judged that much later. Options > CALIBRATE opens a metronome screen: tap along, and USE sets the offset to your average (rounded to 10 ms), or nudge it with -10 and +10.
6. **Scoring.** Great 100 points, Good 50. Applause starts at 50%: +4 per Great, +2 per Good, -8 per Miss, kept between 0 and 100. The show ends 2 seconds after the last note, and 60% applause wins. A tick on the applause bar marks 60%; the bar turns teal above it.
7. **Controls.** Left, Down, Up, Right, or D, F, J, K. On touch, each lane is a tap zone, and the two outer lanes stretch to the screen edges for thumbs; the scene allows 3 fingers at once.
8. **Audio unlock.** Phaser unlocks Web Audio on the first touch, click, or key press on the page, which is the Title screen's PRESS START. If Web Audio is not running when a song starts, Curtain Call plays silently on the page clock instead, so it never freezes.
9. **HUD at 8px.** Changes from `Mahaiwe.dc.html`: the title panel reads CURTAIN / CALL with no subtitle; score and combo are stacked on four lines; the applause panel sits at the bottom left, next to [B] QUIT.
10. **Placeholders removed.** All three minigames are real now, so the Phase 2 placeholder scene is gone.
11. **Bigger playfield for phones (2026-12-24).** Players said the game was small on a phone. The lanes are 40 pixels wide (the mockup has 24) and the arrows are drawn at 32 pixels (the 16-pixel art at twice its size), so the playfield is a third of the screen width. The piano moves 28 pixels left and the singer 10 pixels right to stay clear of the lanes. Song speed, timing windows, and the chart did not change.
