let currentCourse = null;

function showBuyMessage() {
  const message = document.getElementById("message");
  const text = encodeURIComponent(`Hi, I want to join: ${currentCourse.title}`);
  const link = document.createElement("a");
  link.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Buy on WhatsApp";
  message.replaceChildren("This lesson is locked. ", link);
}

async function playLesson(lessonId) {
  const message = document.getElementById("message");
  const player = document.getElementById("player");
  message.textContent = "";

  const res = await api(`/api/lessons/${lessonId}/play`);
  if (res.status === 401) {
    location.href = "index.html";
    return;
  }
  if (res.status === 403) {
    player.replaceChildren();
    showBuyMessage();
    return;
  }
  if (!res.ok) {
    player.replaceChildren();
    message.textContent = "Could not load the video.";
    return;
  }

  const data = await res.json();
  const iframe = document.createElement("iframe");
  iframe.src = data.embed_url;
  iframe.width = "800";
  iframe.height = "450";
  iframe.allow = "fullscreen; picture-in-picture";
  iframe.allowFullscreen = true;
  player.replaceChildren(iframe);
}

async function init() {
  const user = await requireLogin();
  if (!user) return;

  const slug = new URLSearchParams(location.search).get("slug");
  if (!slug) {
    location.href = "courses.html";
    return;
  }

  const res = await api(`/api/courses/${encodeURIComponent(slug)}`);
  if (!res.ok) {
    document.getElementById("message").textContent = "Course not found.";
    return;
  }
  const course = await res.json();
  currentCourse = course;
  document.title = `${course.title} | Deckbyte Learn`;
  document.getElementById("title").textContent = course.title;
  document.getElementById("description").textContent = course.description || "";

  const lessons = [...course.lessons].sort((a, b) => a.position - b.position);
  const isLocked = (lesson) => !course.has_access && !lesson.is_free_preview;

  const list = document.getElementById("lessons");
  for (const lesson of lessons) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    let label = lesson.title;
    if (isLocked(lesson)) label = `🔒 ${label}`;
    else if (lesson.is_free_preview) label = `${label} (free)`;
    btn.textContent = label;
    btn.addEventListener("click", () => {
      if (isLocked(lesson)) {
        document.getElementById("player").replaceChildren();
        showBuyMessage();
      } else {
        playLesson(lesson.id);
      }
    });
    li.appendChild(btn);
    list.appendChild(li);
  }

  const intro =
    lessons.find((lesson) => lesson.is_free_preview) ||
    lessons.find((lesson) => !isLocked(lesson));
  if (intro) {
    playLesson(intro.id);
  } else {
    showBuyMessage();
  }
}

init();
