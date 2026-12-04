async function api(path, options = {}) {
  return fetch(`${API_URL}${path}`, {
    credentials: "include",
    ...options,
  });
}

async function getMe() {
  const res = await api("/api/auth/me");
  if (!res.ok) return null;
  return res.json();
}

async function requireLogin() {
  const user = await getMe();
  if (!user) {
    location.href = "index.html";
    return null;
  }
  return user;
}

async function logout() {
  await api("/api/auth/logout", { method: "POST" });
  location.href = "index.html";
}
