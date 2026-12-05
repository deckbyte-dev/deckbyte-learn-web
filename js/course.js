const LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';

// The shackle is its own path so CSS can swing it open.
const BIG_LOCK =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="shackle" d="M21 30v-8a11 11 0 0 1 22 0v8"/><rect class="body" x="14" y="29" width="36" height="26" rx="7"/><path class="hole" d="M32 39v6"/></svg>';
const BUY_LABEL = "Get full access";

const $ = (id) => document.getElementById(id);

let course = null;
let user = null;
let lessons = [];
let current = -1;
let request = 0; // ignore answers for a lesson the student has already left

const isLocked = (lesson) => !course.has_access && !lesson.is_free_preview;

function whatsappButton(extra = "") {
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
        el("p", {}, `\u201c${lesson.title}\u201d is part of the full course. ${count} once you join.`),
        whatsappButton(),
        el("small", {}, "We reply on WhatsApp. You pay by UPI."),
      ),
    ),
  );
}

function showFailed() {
  const retry = el("button", { type: "button", className: "btn", textContent: "Try again" });
  retry.addEventListener("click", () => select(current));
  playerState(el("p", {}, "The video did not load. Refresh the page and try once more."), retry);
}

async function select(index, { reveal = false } = {}) {
  const lesson = lessons[index];
  if (!lesson) return;
  current = index;
  const mine = ++request;

  document.querySelectorAll(".lesson").forEach((button, i) => {
    if (i === index) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
  $("now-count").textContent = `Lesson ${index + 1} of ${lessons.length}`;
  $("now-title").textContent = lesson.title;
  $("prev").disabled = index === 0;
  $("next").disabled = index === lessons.length - 1;

  if (reveal && $("stage").getBoundingClientRect().top < 0) $("stage").scrollIntoView();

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
    $("player").replaceChildren(
      el("iframe", {
        src: data.embed_url,
        title: lesson.title,
        allow: "fullscreen; picture-in-picture",
        allowFullscreen: true,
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
    el("span", { className: `lesson-icon ${locked ? "is-locked" : "is-play"}`, innerHTML: locked ? LOCK : PLAY }),
    el("span", {}, lesson.title),
    free ? el("span", { className: "tag" }, "Free") : el("span"),
  );
  if (locked) button.setAttribute("aria-label", `${lesson.title}, locked`);
  button.addEventListener("click", () => select(index, { reveal: true }));
  return el("li", {}, button);
}

function renderAccess() {
  if (course.has_access) {
    $("access").replaceWith(el("p", { className: "owned", id: "access" }, "You have access to all lessons"));
    return;
  }
  const price = course.price > 0 ? rupees(course.price) : "";
  const steps = ["Message us on WhatsApp", "Pay by UPI", "We open the course for your email"];
  $("access").replaceWith(
    el(
      "div",
      { className: "buy", id: "access" },
      el("p", { className: "buy-title" }, "Full course"),
      price && el("div", { className: "buy-price" }, price),
      whatsappButton(),
      el("ol", { className: "buy-steps" }, ...steps.map((step) => el("li", {}, step))),
      el("p", { className: "buy-email" }, "Signed in as ", el("strong", {}, user.email)),
      el("a", {
        className: "paid",
        href: whatsappLink(`Hi, I have paid for ${course.title}. My Google email is: ${user.email}`),
        target: "_blank",
        rel: "noopener",
        textContent: "Already paid? Send us your email",
      }),
    ),
  );
  const bar = $("buybar");
  bar.replaceChildren(el("span", {}, price), whatsappButton("btn-small"));
  bar.hidden = false;
}

function renderInfo(extra) {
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
          el("img", { src: who.photo, alt: who.name, width: 128, height: 128, loading: "lazy" }),
          el("div", {}, el("h3", {}, who.name), el("p", { className: "role" }, who.role), el("p", {}, who.bio)),
        ),
      ),
    );
  }
  $("info").replaceChildren(...blocks);
}

function showMissing(text) {
  $("title").textContent = "Courses";
  $("learn").hidden = true;
  $("missing-text").textContent = text;
  $("missing").hidden = false;
}

async function init() {
  user = await requireLogin();
  if (!user) return;
  $("checking").hidden = true;
  $("view").hidden = false;

  const slug = new URLSearchParams(location.search).get("slug");
  if (!slug) {
    location.replace("courses.html");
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

  document.title = `${course.title} | Deckbyte Learn`;
  $("title").textContent = course.title;
  $("description").textContent = course.description || extra.summary || "";

  const free = lessons.filter((lesson) => lesson.is_free_preview).length;
  const chips = [
    `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`,
    !course.has_access && free > 0 && `${free} free to watch`,
    extra.language,
    extra.duration,
    "Recorded video",
  ].filter(Boolean);
  $("chips").replaceChildren(...chips.map((chip) => el("li", {}, chip)));

  $("lesson-count").textContent = `${lessons.length} total`;
  $("lessons").replaceChildren(...lessons.map(lessonRow));
  renderAccess();
  renderInfo(extra);

  $("prev").addEventListener("click", () => select(current - 1));
  $("next").addEventListener("click", () => select(current + 1));

  // Start on the free intro, or the first lesson the student can open.
  const intro = lessons.findIndex((lesson) => lesson.is_free_preview);
  const first = intro >= 0 ? intro : lessons.findIndex((lesson) => !isLocked(lesson));
  if (lessons.length) {
    select(first >= 0 ? first : 0);
  } else {
    $("now-title").textContent = "No lessons yet";
    playerState(el("p", {}, "Lessons will show up here."));
  }
}

init();
