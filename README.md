# Issam Matoussi · portfolio and course library

Two parts, no build step (plain HTML, CSS and JavaScript, served by GitHub Pages).

| Path | What it is |
|---|---|
| `/` (`index.html`, `landing.css`, `landing.js`) | The portfolio landing page with the scroll animations. |
| `/library/` | The course library for students (the former home page). Booklets and `data.js` live here. |
| `/dutch/`, `/golden-dinar/`, `dr-phil-quest.html`, `dr-phil-better.html` | The apps shown in the "Work" shelf. |
| `music.js` | The soft background music, generated in the browser (no audio file). Starts on the first tap or key press; the speaker button in the menu turns it off. |
| `vendor/` | Lenis (smooth scrolling), saved in the repo so the page does not depend on a CDN. |

## How to update the course library
1. **Add a PDF:** open the `library` folder → *Add file* → *Upload files* → *Commit changes*.
2. **Show it on the site:** open `library/data.js` → click the pencil ✏️ → copy one material block,
   change `id`, `title`, `course`, `cat`, `date` and `file` (e.g. `my-file.pdf`) → *Commit changes*.
3. Wait about one minute, then refresh the site.

Rubrics (`cat`): `courses`, `notes` (lecture notes), `booklets`, `books`.

The landing page reads `library/data.js` too: the course list, the latest booklets and the counters
on the route update by themselves when you add a course or a booklet.

## How to change the landing page
- Words: edit `index.html` (each section is commented).
- Colours and fonts: the block at the top of `landing.css`.
- Scroll timing: the `HERO` and `ROUTE` windows at the top of each section in `landing.js`.
- A new project card: copy one `<li class="reel__card">` in the "Work" section; the counter updates itself.
