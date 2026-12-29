# Lot Bot

A daily app for a car dealership lot manager: lot checklist, inventory check, vehicle stories, lot photos, saved text, social posts, email and a day plan, with a gear-shifter menu.

`index.html` is the main page. `photoday.*` runs the Photo Day list and `posts.*` runs the Posts section.

It runs as a Claude artifact and uses the artifact's database, uploads and downloads, plus the TinyFish connector (inventory lookups) and the Microsoft 365 connector (recent email). Opened as a plain file, those parts won't work.

The built-in car pictures (`c/*.jpg`) are not included here, so cars show without them.
