# Press

A push-up counter for a phone lying on the floor. The front camera follows your face, and a block of colour squashes as you go down and springs back with the next number. Finished workouts build up as layers of rock.

Everything runs on the phone. Camera pictures are never saved or sent, and workouts are stored only on the device.

The design idea and rules are in `docs/principles.md`, and choices are logged in `docs/decisions/`.

Plain HTML, CSS and JavaScript with no build step. `counter.js` holds the counting logic and `sound.js` makes the sounds. After changing a file in `vendor/`, raise the number in `sw.js`.

Face tracking: MediaPipe Tasks Vision 0.10.21 (Apache 2.0). Typeface: Anybody (SIL Open Font License). Licences are in `vendor/`.
