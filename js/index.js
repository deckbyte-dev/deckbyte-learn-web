async function onCredential(response) {
  const res = await api("/api/auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id_token: response.credential }),
  });
  if (res.ok) {
    location.href = "courses.html";
  } else {
    document.getElementById("error").textContent = "Login failed";
  }
}

async function init() {
  if (await getMe()) {
    location.href = "courses.html";
    return;
  }
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: onCredential,
  });
  google.accounts.id.renderButton(document.getElementById("google-btn"), {
    theme: "outline",
    size: "large",
  });
}

window.addEventListener("load", init);
