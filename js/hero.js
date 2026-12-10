// Home hero: the course index. Courses come from the API, so a
// new course appears here without touching the site. A preview of the course
// follows the pointer over a row. Needs catalog.js (el, thumbnail, rupees).
(function () {
  const stage = document.querySelector(".stage");
  if (!stage) return;

  // The rings turn a little more as the page scrolls.
  const orbit = stage.querySelector(".orbit");
  if (orbit && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    addEventListener("scroll", () => orbit.style.setProperty("--rot", (scrollY * 0.12).toFixed(1)), { passive: true });
  }

  const index = stage.querySelector("[data-index]");
  const list = index.querySelector(".index-list");
  const peek = stage.querySelector(".peek");
  const MAX = 5; // rows shown, the rest are behind "All courses"
  const pad = (n) => String(n).padStart(2, "0");

  function row(course, i) {
    return el(
      "li",
      { style: `--i:${i}` },
      el(
        "a",
        { className: "row", href: courseUrl(course.slug) },
        el("span", { className: "n" }, pad(i + 1)),
        el("span", { className: "t" }, course.title),
        el("span", { className: "p" }, course.price > 0 ? rupees(course.price) : "Free"),
        el("span", { className: "go", ariaHidden: "true" }, "↗"),
      ),
    );
  }

  function allRow(count, i) {
    return el(
      "li",
      { style: `--i:${i}` },
      el(
        "a",
        { className: "row row-all", href: "/courses.html" },
        el("span", { className: "n" }, "+"),
        el("span", { className: "t" }, count > MAX ? `All ${count} courses` : "All courses"),
        el("span", { className: "p" }, ""),
        el("span", { className: "go", ariaHidden: "true" }, "→"),
      ),
    );
  }

  // The preview follows the pointer with a little lag. Mouse users only.
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function follow(courses) {
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const move = () => {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      peek.style.transform = `translate(${x + 24}px, ${y - 60}px)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(move) : 0;
    };
    list.addEventListener("pointermove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!raf) raf = requestAnimationFrame(move);
    });
    list.addEventListener("pointerover", (e) => {
      const a = e.target.closest("a.row:not(.row-all)");
      if (!a) return peek.classList.remove("on");
      const course = courses[[...list.querySelectorAll("a.row")].indexOf(a)];
      if (!peek.classList.contains("on")) { x = tx = e.clientX; y = ty = e.clientY; }
      peek.replaceChildren(thumbnail(course));
      peek.classList.add("on");
    });
    list.addEventListener("pointerleave", () => peek.classList.remove("on"));
  }

  async function init() {
    try {
      const res = await api("/api/courses");
      if (!res.ok) return;
      const courses = await res.json();
      if (!courses.length) return;
      const shown = courses.slice(0, MAX);
      list.replaceChildren(...shown.map(row), allRow(courses.length, shown.length));
      index.querySelector("[data-count]").textContent = pad(courses.length);
      index.hidden = false;
      stage.querySelector(".stage-main").classList.add("has-index");
      if (mouse) follow(shown);
    } catch {
      // The index is extra: without the API the hero is just the title.
    }
  }

  init();
})();
