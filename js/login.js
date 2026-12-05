const LOGIN_FAILED = "We could not sign you in. Please try again.";

function showError() {
  document.getElementById("error").textContent = LOGIN_FAILED;
}

async function onCredential(response) {
  try {
    const res = await api("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_token: response.credential }),
    });
    if (res.ok) {
      location.href = afterLoginUrl();
      return;
    }
  } catch {
    // network error, handled below
  }
  showError();
}

async function init() {
  if (await getMe()) {
    location.replace(afterLoginUrl());
    return;
  }
  if (!window.google) {
    showError();
    return;
  }
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: onCredential,
  });
  const box = document.getElementById("google-btn");
  google.accounts.id.renderButton(box, {
    theme: "outline",
    size: "large",
    shape: "square",
    width: Math.min(320, box.parentElement.clientWidth - 56),
  });
}

window.addEventListener("load", init);
