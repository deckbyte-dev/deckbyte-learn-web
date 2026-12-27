// Helpers for the course pages. CATALOG itself is in data.js, written by the build.

// Small DOM helper: el("p", { id: "x" }, "text", child)
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

// Shown when a course has no thumbnail, or it does not load.
const placeholder = () =>
  el("img", { src: "/static/images/art/canvas-wide.svg", alt: "", width: 400, height: 225 });

function thumbnail(course) {
  if (!course.thumbnail_url) return placeholder();
  const image = el("img", { src: course.thumbnail_url, alt: "", width: 1280, height: 720, loading: "lazy" });
  image.addEventListener("error", () => image.replaceWith(placeholder()));
  return image;
}

// One course in a grid (home and courses pages). The bullet list is shown only
// when the course stands alone (css/site.css).
function card(course) {
  const extra = CATALOG[course.slug] || {};
  const learn = extra.sections?.[0]?.items.slice(0, 3) || [];
  const link = el("a", { href: courseUrl(course.slug) }, course.title);
  return el(
    "li",
    { className: "course" },
    el("div", { className: "thumb" }, thumbnail(course)),
    el(
      "div",
      { className: "course-body" },
      el("h3", {}, link),
      el("p", {}, course.description || extra.summary || ""),
      learn.length > 0 && el("ul", { className: "course-learn" }, ...learn.map((item) => el("li", {}, item))),
      el(
        "div",
        { className: "course-meta" },
        el("span", { className: "price" }, course.price > 0 ? rupees(course.price) : "Free"),
        el("span", { className: "course-go", ariaHidden: "true" }, "View course →"),
      ),
    ),
  );
}
