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
      const user = await res.json();
      // Without a phone number: load again, signed in, to show the phone form.
      if (user.phone) location.href = afterLoginUrl();
      else location.reload();
      return;
    }
  } catch {
    // network error, handled below
  }
  showError();
}

async function savePhone(event) {
  event.preventDefault();
  const button = event.target.querySelector("[type=submit]");
  const error = document.getElementById("error");
  error.textContent = "";
  button.disabled = true;
  let message = "We could not save your number. Please try again.";
  try {
    const res = await api("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: document.getElementById("phone").value }),
    });
    if (res.ok) {
      location.replace(afterLoginUrl());
      return;
    }
    if (res.status === 401) {
      location.reload(); // signed out meanwhile: show the Google button again
      return;
    }
    if (res.status === 422) {
      // the API's validator puts "Value error, " in front of its message
      message = (await res.json()).detail[0].msg.replace(/^Value error, /, "");
    }
  } catch {
    // network error, the general message is shown
  }
  error.textContent = message;
  button.disabled = false;
}

function askPhone() {
  const form = document.getElementById("phone-form");
  document.getElementById("signin").hidden = true;
  form.hidden = false;
  form.addEventListener("submit", savePhone);
  document.getElementById("phone-logout").addEventListener("click", logout);
  document.getElementById("phone").focus();
}

async function init() {
  const user = await getMe();
  if (user) {
    if (user.phone) location.replace(afterLoginUrl());
    else askPhone();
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
    theme: document.documentElement.dataset.theme === "dark" ? "filled_black" : "outline",
    size: "large",
    shape: "pill",
    width: Math.min(320, box.parentElement.clientWidth - 56),
  });
}

window.addEventListener("load", init);
