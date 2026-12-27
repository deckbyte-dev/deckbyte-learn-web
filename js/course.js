const LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// The shackle is its own path so CSS can swing it open.
const BIG_LOCK =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="shackle" d="M21 30v-8a11 11 0 0 1 22 0v8"/><rect class="body" x="14" y="29" width="36" height="26" rx="7"/><path class="hole" d="M32 39v6"/></svg>';
const BUY_LABEL = "Get full access";

// The video runs in its own box: it may play and go full screen, nothing more.
const PLAYER_SANDBOX =
  "allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox";

const $ = (id) => document.getElementById(id);

let course = null;
let user = null;
let lessons = [];
let rows = []; // the lesson buttons, in the order of `lessons`
let progress = null;
const saving = new Set(); // lesson ids whose "complete" is on its way to the API
let current = -1;
let request = 0; // ignore answers for a lesson the student has already left

const isLocked = (lesson) => !course.has_access && !lesson.is_free_preview;

// Signed out visitors are asked to sign in first: access is given by email.
function joinButton(extra = "") {
  if (!user) {
    return el("a", {
      className: `btn ${extra}`,
      href: "/login.html",
      textContent: "Sign in to join",
      onclick: rememberCourse,
    });
  }
  return el("a", {
    className: `btn ${extra}`,
    href: whatsappLink(`Hi, I want to join: ${course.title}`),
    target: "_blank",
    rel: "noopener",
    textContent: BUY_LABEL,
  });
}

function playerState(...children) {
  $("player").replaceChildren(el("div", { className: "player-state" }, ...children));
}

function showLocked() {
  const lesson = lessons[current];
  const count = lessons.length === 1 ? "The lesson opens" : `All ${lessons.length} lessons open`;
  const backdrop =
    course.thumbnail_url && el("img", { className: "locked-bg", src: course.thumbnail_url, alt: "" });
  if (backdrop) backdrop.addEventListener("error", () => backdrop.remove());

  $("player").replaceChildren(
    el(
      "div",
      { className: "locked" },
      backdrop,
      el("div", { className: "locked-dots", ariaHidden: "true" }),
      el(
        "div",
        { className: "locked-body" },
        el("div", { className: "lock-badge", innerHTML: BIG_LOCK }),
        el("h3", {}, "Your next lesson is waiting"),
        el("p", {}, `“${lesson.title}” is part of the full course. ${count} once you join.`),
        joinButton(),
        el("small", {}, user ? "We reply on WhatsApp. You pay by UPI." : "Sign in with Google, then pay by UPI."),
      ),
    ),
  );
}

function showFailed() {
  const retry = el("button", { type: "button", className: "btn", textContent: "Try again" });
  retry.addEventListener("click", () => select(current));
  playerState(el("p", {}, "The video did not load. Check your connection and try again."), retry);
}

// Row icon: lock, tick when complete, otherwise play.
function paintRow(index) {
  const lesson = lessons[index];
  const locked = isLocked(lesson);
  const done = !locked && progress.isDone(lesson.id);
  const icon = rows[index].querySelector(".lesson-icon");
  icon.className = `lesson-icon ${locked ? "is-locked" : done ? "is-done" : "is-play"}`;
  icon.innerHTML = locked ? LOCK : done ? CHECK : PLAY;
  rows[index].classList.toggle("is-done", done);
}

function paintProgress() {
  const open = lessons.filter((lesson) => !isLocked(lesson));
  const done = progress.countDone(open.map((lesson) => lesson.id));
  const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  $("lesson-count").textContent = done ? `${done} of ${lessons.length} complete` : `${lessons.length} total`;
  $("bar").setAttribute("aria-valuenow", percent);
  $("bar").hidden = done === 0;
  $("bar-fill").style.width = `${percent}%`;
}

function paintComplete() {
  const lesson = lessons[current];
  const button = $("complete");
  button.hidden = !user || !lesson || isLocked(lesson);
  if (button.hidden) return;
  const done = progress.isDone(lesson.id);
  button.disabled = saving.has(lesson.id);
  button.setAttribute("aria-pressed", done);
  button.textContent = done ? "Completed" : "Mark complete";
  button.classList.toggle("is-done", done);
}

async function toggleComplete() {
  const index = current;
  const { id } = lessons[index];
  if (saving.has(id)) return;
  const completed = !progress.isDone(id);
  const repaint = () => {
    paintRow(index);
    paintProgress();
    paintComplete();
  };

  saving.add(id);
  progress.mark(id, completed);
  $("save-error").textContent = "";
  repaint();
  try {
    await progress.save(id, completed);
  } catch {
    progress.mark(id, !completed); // not saved: show it as it was
    $("save-error").textContent = `Could not save your progress for \u201c${lessons[index].title}\u201d. Try again.`;
  }
  saving.delete(id);
  repaint();
}

async function select(index, { reveal = false } = {}) {
  const lesson = lessons[index];
  if (!lesson) return;
  current = index;
  const mine = ++request;

  rows.forEach((button, i) => {
    if (i === index) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  $("now-count").textContent = `Lesson ${index + 1} of ${lessons.length}`;
  $("now-title").textContent = lesson.title;
  $("prev").disabled = index === 0;
  $("next").disabled = index === lessons.length - 1;
  document.title = `${lesson.title} | ${course.title} | Deckbyte Learn`;
  paintComplete();
  $("save-error").textContent = "";

  // Remember the place and make the address point at this lesson.
  progress.setLast(lesson.id);
  const url = new URL(location.href);
  url.searchParams.set("lesson", lesson.id);
  history.replaceState(null, "", url);

  if (reveal && $("player").getBoundingClientRect().top < 0) $("player").scrollIntoView();

  if (isLocked(lesson)) {
    showLocked();
    return;
  }

  playerState(el("p", {}, "Loading"));
  try {
    const res = await api(`/api/lessons/${lesson.id}/play`);
    if (mine !== request) return;
    if (res.status === 401) {
      goToLogin();
      return;
    }
    if (res.status === 403) {
      showLocked();
      return;
    }
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (mine !== request) return;
    // sandbox first, so it is in force when the video page starts to load
    $("player").replaceChildren(
      el("iframe", {
        sandbox: PLAYER_SANDBOX,
        referrerPolicy: "strict-origin-when-cross-origin",
        src: data.embed_url,
        title: lesson.title,
        allow: "autoplay; encrypted-media; fullscreen; picture-in-picture",
      }),
    );
  } catch {
    if (mine === request) showFailed();
  }
}

function lessonRow(lesson, index) {
  const locked = isLocked(lesson);
  const free = !locked && lesson.is_free_preview && !course.has_access;
  const button = el(
    "button",
    { type: "button", className: "lesson" },
    el("span", { className: "lesson-icon" }),
    el("span", {}, lesson.title),
    free ? el("span", { className: "tag" }, "Free") : el("span"),
  );
  if (locked) button.setAttribute("aria-label", `${lesson.title}, locked`);
  button.addEventListener("click", () => select(index, { reveal: true }));
  rows[index] = button;
  return el("li", {}, button);
}

function renderAccess() {
  if (course.has_access) {
    $("access").replaceWith(el("p", { className: "owned", id: "access" }, "You have access to all lessons"));
    return;
  }
  const price = course.price > 0 ? rupees(course.price) : "";
  const steps = [!user && "Sign in with Google", "Message us on WhatsApp", "Pay by UPI", "We open the course for your email"].filter(Boolean);
  $("access").replaceWith(
    el(
      "div",
      { className: "buy", id: "access" },
      el("p", { className: "buy-title" }, "Full course"),
      price && el("div", { className: "buy-price" }, price),
      joinButton(),
      el("ol", { className: "buy-steps" }, ...steps.map((step) => el("li", {}, step))),
      user && el("p", { className: "buy-email" }, "Signed in as ", el("strong", {}, user.email)),
      user && el("a", {
        className: "paid",
        href: whatsappLink(`Hi, I have paid for ${course.title}. My Google email is: ${user.email}`),
        target: "_blank",
        rel: "noopener",
        textContent: "Already paid? Send us your email",
      }),
    ),
  );
  const bar = $("buybar");
  bar.replaceChildren(el("span", {}, price), joinButton("btn-small"));
  bar.hidden = false;
}

function renderInfo(extra, chips) {
  const about = el(
    "section",
    {},
    el("h2", {}, "About this course"),
    (course.description || extra.summary) && el("p", { className: "lead" }, course.description || extra.summary),
    el("ul", { className: "chips" }, ...chips.map((chip) => el("li", {}, chip))),
  );
  const blocks = (extra.sections || []).map((section) =>
    el(
      "section",
      {},
      el("h2", {}, section.title),
      el("ul", { className: "checks" }, ...section.items.map((item) => el("li", {}, item))),
    ),
  );
  const who = extra.instructor;
  if (who) {
    blocks.push(
      el(
        "section",
        {},
        el("h2", {}, "Your instructor"),
        el(
          "div",
          { className: "person" },
          el("img", { src: `/${who.photo}`, alt: who.name, width: 128, height: 128, loading: "lazy" }),
          el("div", {}, el("h3", {}, who.name), el("p", { className: "role" }, who.role), el("p", {}, who.bio)),
        ),
      ),
    );
  }
  $("info").replaceChildren(about, ...blocks);
}

function showMissing(text) {
  $("checking").hidden = true;
  $("title").textContent = "Courses";
  document.title = "Course | Deckbyte Learn";
  $("missing-text").textContent = text;
  $("missing").hidden = false;
}

// Which lesson to open: the one in the address, then where the student stopped
// in this browser, then (on a new device) the first one not yet completed, then
// the free intro or the first lesson that is open to them.
function firstLesson() {
  const wanted = new URLSearchParams(location.search).get("lesson");
  const byId = (id) => lessons.findIndex((lesson) => String(lesson.id) === String(id));
  for (const id of [wanted, progress.last()]) {
    const index = id == null ? -1 : byId(id);
    if (index >= 0) return index;
  }
  if (lessons.some((lesson) => progress.isDone(lesson.id))) {
    const next = lessons.findIndex((lesson) => !isLocked(lesson) && !progress.isDone(lesson.id));
    if (next >= 0) return next;
  }
  const intro = lessons.findIndex((lesson) => lesson.is_free_preview);
  const open = intro >= 0 ? intro : lessons.findIndex((lesson) => !isLocked(lesson));
  return open >= 0 ? open : 0;
}

async function init() {
  const slug = courseSlug();
  if (!slug) {
    location.replace("/courses.html");
    return;
  }

  // Signing in is optional. A signed in student adds a phone number first.
  user = await getMe();
  if (user && !user.phone) {
    goToLogin();
    return;
  }

  try {
    const res = await api(`/api/courses/${encodeURIComponent(slug)}`);
    if (res.status === 401) {
      goToLogin();
      return;
    }
    if (res.status === 404) {
      showMissing("We could not find that course.");
      return;
    }
    if (!res.ok) throw new Error(res.status);
    course = await res.json();
  } catch {
    showMissing("We could not load the course. Refresh the page and try once more.");
    return;
  }

  const extra = CATALOG[course.slug] || {};
  lessons = [...course.lessons].sort((a, b) => a.position - b.position);
  progress = progressStore(user?.id, course.slug, lessons);

  document.title = `${course.title} | Deckbyte Learn`;
  $("title").textContent = course.title;

  const free = lessons.filter((lesson) => lesson.is_free_preview).length;
  const chips = [
    `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`,
    !course.has_access && free > 0 && `${free} free to watch`,
    extra.language,
    extra.duration,
    "Recorded video",
  ].filter(Boolean);

  $("lessons").replaceChildren(...lessons.map(lessonRow));
  lessons.forEach((_, index) => paintRow(index));
  paintProgress();
  renderAccess();
  renderInfo(extra, chips);

  $("prev").addEventListener("click", () => select(current - 1));
  $("next").addEventListener("click", () => select(current + 1));
  $("complete").addEventListener("click", toggleComplete);

  $("checking").hidden = true;
  $("learn").hidden = false;

  if (lessons.length) {
    select(firstLesson());
  } else {
    $("now-title").textContent = "No lessons yet";
    playerState(el("p", {}, "Lessons will show up here."));
  }
}

init();
