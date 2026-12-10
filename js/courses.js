function card(course) {
  const extra = CATALOG[course.slug] || {};
  const link = el("a", { href: courseUrl(course.slug) }, course.title);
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
        el("span", { className: "price" }, course.price > 0 ? rupees(course.price) : "Free"),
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
    else {
      list.replaceChildren(...courses.map(card));
      const count = document.querySelector("[data-count]");
      count.textContent = `${String(courses.length).padStart(2, "0")} ${courses.length === 1 ? "course" : "courses"}`;
      count.hidden = false;
    }
  } catch {
    showStatus("We could not load the courses. Refresh the page and try once more.");
  }
  list.setAttribute("aria-busy", "false");
}

init();
