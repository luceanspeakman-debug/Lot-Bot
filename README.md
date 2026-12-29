# Lot Bot

A daily website for a car dealership lot manager. The front page shows what needs doing today, with pages for the day plan, every car, where cars are parked, photos, stories, the post week, saved text, website checks, email, keys and an end of day note.

- `index.html`: the page itself
- `core.js`: saved records, the car list, the job queue and the tools
- `site.js`: pages, header, footer and the finder
- `home.js`, `cars.js`, `work.js`: the pages
- `pictures.js`: matches a car's name and year to a picture

It runs as a Claude artifact and uses the artifact's database, uploads and Claude calls, plus the TinyFish connector (inventory lookups) and the Microsoft 365 connector (recent email). Opened as a plain file, those parts won't work.

The built-in car pictures (`c/*.jpg`) are not included here, so cars show without them.

This was built on the soul foundation of making a lot managers job flow easier and far more smooth. If you are a lot manager, you may find yourself getting crowded with work, between keeping track of keys, working out cars on the lot, or managing the website. This app removes the hastle of having to remember each little detail, it allows you to have all the information you need saved at your side. You're able to save notes about the lot, control the website, and more with this. It is the first thing I've created so bare with me. I just hope it can help!!
