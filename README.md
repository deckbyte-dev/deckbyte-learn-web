# deckbyte-learn-web

Frontend for learn.deckbyte.in. Text lives in Markdown, a small Python script
builds plain HTML, CSS and JS into `dist/`.

## Run it

Edit `js/config.js` (API_URL, GOOGLE_CLIENT_ID) if needed, then:

    ./dev.sh

Open http://localhost:3000. `./dev.sh` serves `dist/` like Cloudflare Pages does
(`/course/<slug>` shows the course page, a missing page shows the 404 page).
There is no watch mode: after a change, run
`uv run build/build.py` in another terminal and refresh the browser.

## Add a course

1. In the admin panel create the course (with its thumbnail) and its lessons.
   Lessons play in the order of their `position`.
2. Nothing else is needed. It appears on the courses page by itself.

For "What you will learn" and similar lists on the course page, add
`content/courses/<slug>.md` (copy `graphic-design.md`) and build again. The
file name must be the course slug.

| Front matter | Used for |
|---|---|
| `title` | Name of the file's course, for you (the shown title comes from the admin) |
| `summary` | Description, when the admin one is empty |
| `learn`, `who`, `need` | Lists on the course page |
| `instructor` | A key from `data/instructors.yaml` |
| `language`, `duration` | Labels on the course page, hidden when empty |

## Featured courses on the home page

The home page shows the courses of the admin panel (up to six), so a new course
appears by itself. A Markdown file in `content/home/featured-courses/` is what
the page shows until they load, or if the API does not answer. One course is
shown as a wide card, two or more as a grid.

```markdown
---
title: Course name
date: "2026-12-05"
thumbnail: my-course.webp
---
Short description.
```

Name the file after the course slug in the admin panel (`my-course.md`), or set
`slug:` in the front matter.

`thumbnail` is either a file in `static/course-thumbnails/` or a full
`https://` link (for example the R2 link of the admin upload).

`show: false` hides one. With no file at all the courses section is left out.

## Where things are

| Folder | What |
|---|---|
| `content/home/sections/`, `content/about/sections/` | One file per section, ordered by name |
| `content/home/featured-courses/` | One file per featured course |
| `static/course-thumbnails/` | Cover images for featured courses |
| `content/pages/` | Courses, contact, login and 404 text |
| `content/legal/` | One page per file. `published: false` skips it |
| `content/courses/` | One file per course |
| `data/site.yaml` | Contact details, WhatsApp number, menu, footer, social links |
| `data/instructors.yaml` | People. Everyone here shows on the home page |
| `templates/` | Jinja2. Header and footer are in `base.html` |
| `build/build.py` | The build. It stops with a message when something is missing |
| `css/`, `js/`, `static/` | Copied into `dist/` as they are |

`css/site.css` is the design of the website, `css/app.css` of the course page
only (its own colours and dark theme). The website uses Plus Jakarta Sans
(`static/fonts/plus-jakarta-sans/`) on both. Both
have light and dark themes: the website starts light and the course page dark,
and the theme picked with the button applies to both (`js/boot.js`).
`js/data.js` is written by the build. So are `robots.txt`, `sitemap.xml`,
`_redirects` (the `/course/<slug>` rewrite) and `_headers` (security headers and
the Content Security Policy). If a new script, API host or video host is added,
update the policy in `write_server_files` in `build/build.py`, and keep `api_url`
in `data/site.yaml` the same as in `js/config.js`.

Messages shown by the scripts (locked lesson, loading errors) are still in `js/`.

## Pages

| Page | Login needed |
|---|---|
| index, courses, about, contact, privacy, terms, 404 | No |
| login | No, this is where you sign in and add a phone number |
| course, at `/course/<slug>` | No for free preview lessons. Other lessons and saved progress need it |

The course page is the app: a slim top bar (back, theme, sign in or account),
no footer, the video on the left and the lessons on the right, and a dark
theme that follows the system until the student picks one. "Mark complete" is
saved by the API (`PUT /api/lessons/<id>/progress`, so the API's CORS settings
must allow `PUT`). The lesson the student was last on is kept only in the
browser (`js/progress.js`). Signed out visitors have no "Mark complete" and
nothing is saved for them.

A signed in user without a phone number is asked for one on the login page,
also when they open a course (`PATCH /api/auth/me`, so CORS must allow
`PATCH`).

## Deploy

Build command `python3 build/build.py`, output directory `dist`
(on Cloudflare Pages, `pip install .` runs first and reads `pyproject.toml`).
