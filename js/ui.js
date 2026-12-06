// Header (menu, signed in state) and the footer clock. Loaded on every page.
(function () {
  const header = document.querySelector(".header");
  const toggle = header.querySelector(".menu-toggle");

  function menu(open) {
    header.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.textContent = open ? "Close" : "Menu";
  }
  toggle.addEventListener("click", () => menu(!header.classList.contains("open")));
  header.querySelector(".nav").addEventListener("click", (e) => {
    if (e.target.closest("a")) menu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && header.classList.contains("open")) {
      menu(false);
      toggle.focus();
    }
  });

  const scrolled = () => header.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", scrolled, { passive: true });
  scrolled();

  const signin = header.querySelector("[data-signin]");
  signin.addEventListener("click", () => sessionStorage.removeItem(RETURN_KEY));
  const out = header.querySelector("[data-logout]");
  out.addEventListener("click", logout);

  getMe().then((user) => {
    if (!user) return;
    const who = header.querySelector("[data-who]");
    who.textContent = user.name || user.email;
    who.hidden = false;
    out.hidden = false;
    signin.hidden = true;
  });

  const clock = document.querySelector("[data-clock]");
  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (clock) {
    const tick = () => (clock.textContent = time.format(new Date()));
    tick();
    setInterval(tick, 15000);
    clock.parentElement.hidden = false;
  }
})();
