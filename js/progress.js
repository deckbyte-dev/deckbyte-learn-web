// Where a student is in a course. Completed lessons are saved by the API, so
// they follow the student to any device. The lesson they were last on is only
// remembered in this browser.
function progressStore(userKey, slug, lessons) {
  const key = `learn-progress:${userKey}:${slug}`;
  const done = new Set(lessons.filter((lesson) => lesson.completed).map((lesson) => lesson.id));
  let last = null;
  try {
    last = JSON.parse(localStorage.getItem(key))?.last ?? null;
  } catch {
    // nothing saved yet, or storage is blocked
  }
  const mark = (id, completed) => (completed ? done.add(id) : done.delete(id));

  return {
    last: () => last,
    isDone: (id) => done.has(id),
    countDone: (ids) => ids.filter((id) => done.has(id)).length,
    setLast(id) {
      last = id;
      try {
        localStorage.setItem(key, JSON.stringify({ last }));
      } catch {
        // storage full or blocked: remembered for this visit only
      }
    },
    // Changes at once, so the page can show it. save() sends it to the API.
    mark,
    async save(id, completed) {
      const res = await api(`/api/lessons/${id}/progress`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
      if (res.status === 401) goToLogin();
      if (!res.ok) throw new Error(res.status);
    },
  };
}
