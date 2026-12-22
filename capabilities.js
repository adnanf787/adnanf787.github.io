(() => {
  const root = document.documentElement;
  const intro = document.querySelector(".intro");
  const main = document.querySelector("main");
  const footer = document.querySelector("footer");
  const events = new AbortController();
  const options = { signal: events.signal };

  function finishIntro(event) {
    if (root.classList.contains("opening")) {
      if (!location.hash) window.scrollTo({ top: 0, behavior: "instant" });
      history.scrollRestoration = "auto";
    }
    if (event?.animationName !== "close-press") root.classList.remove("entering");
    events.abort();
    intro.remove();
    root.classList.remove("opening");
    main.inert = footer.inert = false;
  }

  if (root.classList.contains("opening")) {
    main.inert = footer.inert = true;
    document.querySelector(".ink path").addEventListener("animationend", () => {
      root.classList.remove("entering");
    }, { once: true });
    intro.addEventListener("animationend", event => {
      if (event.target === intro) finishIntro(event);
    }, options);
    window.addEventListener("hashchange", finishIntro, options);
    window.addEventListener("pagehide", finishIntro, options);
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && intro.querySelector(".clock-help").hidden) finishIntro();
    }, { ...options, capture: true });
    intro.addEventListener("click", event => {
      if (!event.target.closest("a, button, .clock, .clock-help")) finishIntro();
    }, options);
    const timeout = setTimeout(finishIntro, 3500);
    events.signal.addEventListener("abort", () => clearTimeout(timeout));
  } else {
    finishIntro();
  }
})();

(() => {
  const work = document.querySelector(".work");
  const stage = work.querySelector(".showcase");
  const projects = [...stage.querySelectorAll(".project")];
  const buttons = [...work.querySelectorAll(".project-index button")];
  const counter = work.querySelector(".position span");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let current = 0;
  let transition;
  let backdrop;

  function select(index, direction = index - current) {
    const next = (index + projects.length) % projects.length;
    if (current === next && work.classList.contains("interactive")) return;
    transition?.cancel();
    backdrop?.cancel();
    const previous = projects[current];
    current = next;
    projects.forEach((project, i) => {
      project.classList.toggle("active", i === next);
      project.inert = i !== next;
      buttons[i].setAttribute("aria-pressed", i === next);
    });
    counter.textContent = String(next + 1).padStart(2, "0");
    if (!motion.matches || previous === projects[next]) return;

    // Keep the outgoing print visible beneath the moving edge.
    const oldPreview = previous.querySelector(".preview");
    backdrop = oldPreview.animate([{ visibility: "visible" }, { visibility: "visible" }], 720);
    const clipPath = direction > 0
      ? "polygon(100% 0, 100% 0, 100% 100%, 108% 100%)"
      : "polygon(0 0, 0 0, -8% 100%, 0 100%)";
    transition = projects[next].querySelector(".preview").animate(
      [{ clipPath }, { clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" }],
      { duration: 720, easing: "cubic-bezier(.76,0,.16,1)" }
    );
  }

  select(0);
  work.classList.add("interactive");
  buttons.forEach((button, index) => {
    const thumbnail = document.createElement("span");
    thumbnail.className = "mini";
    thumbnail.style.setProperty("--band", index * 25 + "%");
    const screen = projects[index].querySelector(".monitor img").cloneNode();
    screen.alt = "";
    thumbnail.append(screen);
    const label = document.createElement("span");
    label.textContent = button.textContent;
    button.setAttribute("aria-label", label.textContent);
    button.replaceChildren(thumbnail, label);
    button.addEventListener("click", () => select(index));
  });
  for (const button of work.querySelectorAll("[data-step]")) {
    const step = Number(button.dataset.step);
    button.addEventListener("click", () => select(current + step, step));
  }
  work.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    select(current + step, step);
    if (buttons.includes(event.target)) buttons[current].focus({ preventScroll: true });
    if (stage.contains(event.target)) {
      projects[current].querySelector(event.target.closest(".visit") ? ".visit" : ".preview")
        .focus({ preventScroll: true });
    }
  });

  const reveal = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    work.classList.add("reveal");
    reveal.disconnect();
  });
  reveal.observe(stage);

  let start;
  stage.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stage.addEventListener("touchend", event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const distance = start.clientX - end.clientX;
    if (Math.abs(distance) > Math.max(48, Math.abs(start.clientY - end.clientY) * 1.5)) {
      event.preventDefault();
      const step = Math.sign(distance);
      select(current + step, step);
    }
    start = null;
  });

  for (const preview of stage.querySelectorAll(".preview")) {
    preview.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || !motion.matches) return;
      const box = preview.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - .5;
      const y = (event.clientY - box.top) / box.height - .5;
      preview.style.setProperty("--x", x * 4 + "%");
      preview.style.setProperty("--y", y * 4 + "%");
    });
  }
})();
