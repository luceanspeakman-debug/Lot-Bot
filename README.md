# Lot Bot

A daily website for a car dealership lot manager. The front page shows what needs doing today, with pages for the day plan, every car, where cars are parked, photos, stories, the post week, saved text, website checks, email, keys and an end of day note.

- `index.html`: the page itself
- `core.js`: saved records, the car list, the job queue and the tools
- `site.js`: pages, header, footer and the finder
- `home.js`, `cars.js`, `work.js`: the pages
- `pictures.js`: matches a car's name and year to a picture

It runs as a Claude artifact and uses the artifact's database, uploads and Claude calls, plus the TinyFish connector (inventory lookups) and the Microsoft 365 connector (recent email). Opened as a plain file, those parts won't work.

The built-in car pictures (`c/*.jpg`) are not included here, so cars show without them.
