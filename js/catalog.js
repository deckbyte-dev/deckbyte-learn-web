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
  el("img", { src: "/static/images/brand/icon.svg", alt: "", width: 80, height: 80, className: "mark" });

function thumbnail(course) {
  if (!course.thumbnail_url) return placeholder();
  const image = el("img", { src: course.thumbnail_url, alt: "", width: 1280, height: 720, loading: "lazy" });
  image.addEventListener("error", () => image.replaceWith(placeholder()));
  return image;
}
