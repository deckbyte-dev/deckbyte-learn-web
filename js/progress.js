// Where a student is in a course: the lesson they were on and the lessons they
// marked complete. Saved in this browser, per account and course, so it does
// not follow them to another phone until the API stores it.
function progressStore(userKey, slug) {
  const key = `learn-progress:${userKey}:${slug}`;
  let data = { last: null, done: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.done)) data = { last: saved.last ?? null, done: saved.done };
  } catch {
    // nothing saved yet, or storage is blocked
  }
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // storage full or blocked: progress lasts for this visit only
    }
  };
  return {
    last: () => data.last,
    isDone: (id) => data.done.includes(id),
    countDone: (ids) => ids.filter((id) => data.done.includes(id)).length,
    setLast(id) {
      if (data.last === id) return;
      data.last = id;
      save();
    },
    toggleDone(id) {
      const done = !data.done.includes(id);
      data.done = done ? [...data.done, id] : data.done.filter((other) => other !== id);
      save();
      return done;
    },
  };
}
