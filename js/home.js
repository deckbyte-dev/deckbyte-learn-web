// Home page: the courses come from the API, so a new course appears without
// touching the site. Until then, and if the API does not answer, the cards
// from content/home/featured-courses/ stay. Needs catalog.js (card).
(async function () {
  const list = document.querySelector("[data-home-courses]");
  if (!list) return;
  try {
    const res = await api("/api/courses");
    if (!res.ok) return;
    const courses = await res.json();
    if (courses.length) list.replaceChildren(...courses.slice(0, 6).map(card));
  } catch {
    // keep the cards built into the page
  }
})();
