async function init() {
  const user = await requireLogin();
  if (!user) return;
  document.getElementById("user").textContent = user.name || user.email;
  document.getElementById("logout").addEventListener("click", logout);

  const res = await api("/api/courses");
  const courses = await res.json();
  const list = document.getElementById("courses");
  for (const course of courses) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `course.html?slug=${encodeURIComponent(course.slug)}`;
    a.textContent = course.title;
    li.appendChild(a);
    list.appendChild(li);
  }
}

init();
