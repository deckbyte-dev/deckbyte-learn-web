// Reveal on scroll, FAQ, hero dots and the custom cursor. Decoration only.
(function () {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting && entry.boundingClientRect.top >= 0) continue;
          entry.target.classList.add("in");
          seen.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -5% 0px" },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => seen.observe(el));
    root.classList.add("anim");
  }

  // FAQ answers open and close smoothly, one at a time.
  if (!still) {
    const items = [...document.querySelectorAll("details.faq")];
    const running = new Map();

    function slide(item, open) {
      const body = item.querySelector(":scope > div");
      const from = item.open ? body.getBoundingClientRect().height : 0;
      running.get(item)?.cancel();
      item.open = true;
      item.classList.toggle("closing", !open);
      const full = { height: `${body.scrollHeight}px`, paddingBottom: "1.5rem", opacity: 1 };
      const now = { height: `${from}px`, paddingBottom: from ? "1.5rem" : "0px", opacity: from ? 1 : 0 };
      const shut = { height: "0px", paddingBottom: "0px", opacity: 0 };
      const animation = body.animate([now, open ? full : shut], {
        duration: 420,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      });
      running.set(item, animation);
      animation.onfinish = () => {
        item.open = open;
        item.classList.remove("closing");
        running.delete(item);
      };
    }

    items.forEach((item) => {
      item.removeAttribute("name"); // closing the others is animated here
      item.querySelector("summary").addEventListener("click", (e) => {
        e.preventDefault();
        const open = !item.open || item.classList.contains("closing");
        if (open) items.filter((other) => other !== item && other.open).forEach((other) => slide(other, false));
        slide(item, open);
      });
    });
  }

  // Dots near the pointer turn green (the CSS reads --mx and --my). Delegated,
  // because the locked lesson screen is created later.
  let lit = null;
  const unlit = () => {
    lit?.style.removeProperty("--mx");
    lit?.style.removeProperty("--my");
    lit = null;
  };
  document.addEventListener("pointermove", (e) => {
    const area = e.target.closest?.(".hero-area, .locked");
    if (area !== lit) unlit();
    if (!area) return;
    lit = area;
    const box = area.getBoundingClientRect();
    area.style.setProperty("--mx", `${e.clientX - box.left}px`);
    area.style.setProperty("--my", `${e.clientY - box.top}px`);
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", unlit);

  // Mouse users only. Touch screens keep their normal behaviour.
  if (still || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  // The round button leans a little towards the pointer.
  document.querySelectorAll(".round").forEach((button) => {
    button.addEventListener("pointermove", (e) => {
      const box = button.getBoundingClientRect();
      button.style.setProperty("--dx", `${(e.clientX - box.left - box.width / 2) * 0.18}px`);
      button.style.setProperty("--dy", `${(e.clientY - box.top - box.height / 2) * 0.18}px`);
    });
    button.addEventListener("pointerleave", () => {
      button.style.removeProperty("--dx");
      button.style.removeProperty("--dy");
    });
  });

  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.append(dot);

  const show = (on) => {
    root.classList.toggle("cursor-on", on);
    root.classList.toggle("has-cursor", on);
  };

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    dot.style.translate = `${e.clientX}px ${e.clientY}px`;
    show(true);
  }, { passive: true });

  document.addEventListener("pointerover", (e) => {
    // Inside a video or the Google button we get no events: hand back the real cursor.
    if (e.target.closest("iframe, #google-btn")) return show(false);
    // The dot grows over anything that can be clicked.
    root.classList.toggle("cursor-link", !!e.target.closest("a, button:not(:disabled), summary"));
  });
  root.addEventListener("mouseleave", () => show(false));
})();
