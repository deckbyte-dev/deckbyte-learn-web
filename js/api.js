async function api(path, options = {}) {
  return fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });
}

let mePromise = null;

// One request per page, shared by the header and the page script.
function getMe() {
  mePromise ??= api("/api/auth/me")
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
  return mePromise;
}

// The course a visitor tried to open, so sign in can bring them back to it.
const RETURN_KEY = "learn-return-course";

function goToLogin() {
  const slug = new URLSearchParams(location.search).get("slug");
  if (slug) sessionStorage.setItem(RETURN_KEY, slug);
  location.replace("login.html");
}

function afterLoginUrl() {
  const slug = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return slug ? `course.html?slug=${encodeURIComponent(slug)}` : "courses.html";
}

async function requireLogin() {
  const user = await getMe();
  if (!user) {
    goToLogin();
    return null;
  }
  return user;
}

async function logout() {
  await api("/api/auth/logout", { method: "POST" });
  location.href = "index.html";
}

function whatsappLink(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
