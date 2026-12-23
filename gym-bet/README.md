# Best friend gym bet

A shared page for a two-person, year-long gym bet: 3 workouts a week, $20 in the jar per miss, fewer misses keeps it. Based on [this TikTok](https://www.tiktok.com/@nolledge/video/7722019585154632999).

`index.html` is the whole app. It runs as a Claude artifact and needs these capabilities:

```json
{"db":{"rules":[
  {"path":"challenge","read":"view","write":"owner"},
  {"path":"players","read":"view","write":"owner"},
  {"path":"players/{self}","read":"view","write":"interact"}]},
 "user":{},"assets":{"upload":"interact"},"ui":{"claims":"all"}}
```

Opened as a plain file it only plays the sample year, because saving needs the artifact's database.

Scoring: weeks are 7-day blocks from January 1 (52 of them, so December 31 is the finish), one workout per day counts, extras don't carry over, and a miss is charged when its week closes.
