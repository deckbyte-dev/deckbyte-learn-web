// Shown when a course has no thumbnail, or it does not load.
const placeholder = () =>
  el("img", { src: "static/images/brand/icon.svg", alt: "", width: 80, height: 80, className: "mark" });

function thumbnail(course) {
  if (!course.thumbnail_url) return placeholder();
  const image = el("img", { src: course.thumbnail_url, alt: "", width: 1280, height: 720, loading: "lazy" });
  image.addEventListener("error", () => image.replaceWith(placeholder()));
  return image;
}

function card(course) {
  const extra = CATALOG[course.slug] || {};
  const link = el("a", { href: `course.html?slug=${encodeURIComponent(course.slug)}` }, course.title);
  const item = el(
    "li",
    { className: "course" },
    el("div", { className: "thumb" }, thumbnail(course)),
    el(
      "div",
      { className: "course-body" },
      el("h2", {}, link),
      el("p", {}, course.description || extra.summary || ""),
      el(
        "div",
        { className: "course-meta" },
        course.price > 0 && el("span", {}, rupees(course.price)),
        el("span", { ariaHidden: "true" }, "View course →"),
      ),
    ),
  );
  return item;
}

function showStatus(text) {
  document.getElementById("courses").replaceChildren();
  const status = document.getElementById("status");
  status.textContent = text;
  status.hidden = false;
}

async function init() {
  const list = document.getElementById("courses");
  try {
    const res = await api("/api/courses");
    if (!res.ok) throw new Error(res.status);
    const courses = await res.json();
    if (!courses.length) showStatus("New courses will show up here.");
    else list.replaceChildren(...courses.map(card));
  } catch {
    showStatus("We could not load the courses. Refresh the page and try once more.");
  }
  list.setAttribute("aria-busy", "false");
}

init();
