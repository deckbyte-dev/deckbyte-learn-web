// Helpers for the course pages. CATALOG itself is in data.js, written by the build.

// Small DOM helper: el("p", { id: "x" }, "text", child)
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;
