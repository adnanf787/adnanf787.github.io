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
  let depth;
  let captionAnims = [];

  function clearTransition() {
    transition?.cancel();
    backdrop?.cancel();
    depth?.cancel();
    captionAnims.forEach(anim => anim.cancel());
    captionAnims = [];
  }

  motion.addEventListener("change", clearTransition);

  function select(index, direction = index - current) {
    const next = (index + projects.length) % projects.length;
    const isInteractive = work.classList.contains("interactive");
    if (current === next && isInteractive) return;
    transition?.cancel();
    clearTransition();
    const previous = projects[current];
    current = next;
    projects.forEach((project, i) => {
      project.classList.toggle("active", i === next);
      project.inert = i !== next;
      buttons[i].setAttribute("aria-pressed", i === next);
    });
    counter.textContent = String(next + 1).padStart(2, "0");
    if (!motion.matches || previous === projects[next]) return;

    // The previous preview remains under the advancing edge until the print settles.
    const duration = 580;
    const easing = "cubic-bezier(.68,.05,.19,1)";
    const preview = projects[next].querySelector(".preview");
    const oldPreview = previous.querySelector(".preview");
    backdrop = oldPreview.animate([{ visibility: "visible" }, { visibility: "visible" }], duration);
    const clipPath = direction > 0
      ? "polygon(100% 0, 100% 0, 100% 100%, 108% 100%)"
      : "polygon(0 0, 0 0, -8% 100%, 0 100%)";
    transition = preview.animate(
      [{ clipPath }, { clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" }],
      { duration, easing }
    );
    depth = preview.querySelector(".studio").animate(
      [{ translate: `calc(-50% + ${direction > 0 ? 12 : -12}px) -50%` }, { translate: "-50% -50%" }],
      { duration: 690, easing: "cubic-bezier(.22,.72,.24,1)" }
    );

    if (isInteractive) {
      // Stagger incoming caption lines cleanly without interfering with outer scroll timelines.
      const captionLines = projects[next].querySelectorAll(".caption .t-switch");
      const captionTargets = captionLines.length
        ? [...captionLines]
        : [...projects[next].querySelectorAll(".caption > *")];
      const visit = projects[next].querySelector(".caption .visit");
      if (captionLines.length && visit) captionTargets.push(visit);
      captionAnims = captionTargets.map((el, i) =>
        el.animate(
          [
            { transform: `translateY(${el.closest("h3") ? "88%" : "12px"})`, opacity: 0 },
            { transform: "translate3d(0, 0, 0)", opacity: 1 }
          ],
          {
            duration: 440,
            delay: 85 + Math.min(i, 5) * 32,
            easing: "cubic-bezier(.18,.76,.22,1)",
            fill: "backwards"
          }
        )
      );
    }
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
    preview.addEventListener("pointerleave", () => {
      preview.style.removeProperty("--x");
      preview.style.removeProperty("--y");
    });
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

(() => {
  const originals = new WeakMap();
  const widths = new WeakMap();

  const flowTargets = [
    ...document.querySelectorAll("#work-title, .caption h3, .caption .copy strong, .caption .copy p, .flow-lead, .profile h2, .profile p")
  ];
  const roleEl = document.querySelector(".cover .role");
  const flowNameEl = document.querySelector("#flow-name");

  function makeLineMask(index, withSwitch) {
    const mask = document.createElement("span");
    mask.className = "t-mask";
    mask.style.setProperty("--line-i", index);
    const line = document.createElement("span");
    line.className = "t-line";
    if (withSwitch) {
      const sw = document.createElement("span");
      sw.className = "t-switch";
      line.append(sw);
    }
    mask.append(line);
    return { mask, target: withSwitch ? line.firstChild : line };
  }

  function collectTokens(node, wrapper, out) {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const re = /\S+|\s+/g;
        let match;
        while ((match = re.exec(child.nodeValue))) {
          out.push({
            node: child,
            start: match.index,
            end: match.index + match[0].length,
            text: match[0],
            space: /^\s+$/.test(match[0]),
            wrapper
          });
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.tagName === "BR") out.push({ br: true });
        else collectTokens(child, child, out);
      }
    }
  }

  function splitByLines(el, baseOffset = 0, withSwitch = false) {
    if (!originals.has(el)) originals.set(el, el.innerHTML);
    else el.innerHTML = originals.get(el);

    if (!el.clientWidth) return;
    const tokens = [];
    collectTokens(el, null, tokens);

    const lines = [];
    let currentLine = null;
    const range = document.createRange();

    for (const tok of tokens) {
      if (tok.br) {
        currentLine = null;
        continue;
      }
      if (tok.space) {
        if (currentLine) currentLine.tokens.push(tok);
        continue;
      }

      range.setStart(tok.node, tok.start);
      range.setEnd(tok.node, tok.end);
      const rect = range.getClientRects()[0];
      if (!rect || !rect.height) continue;

      const midY = rect.top + rect.height / 2;
      if (!currentLine || Math.abs(midY - currentLine.midY) > Math.max(8, Math.min(rect.height, currentLine.height) * 0.55)) {
        currentLine = { midY, height: rect.height, tokens: [] };
        lines.push(currentLine);
      }
      currentLine.tokens.push(tok);
    }

    if (!lines.length) return;

    const fragment = document.createDocumentFragment();
    lines.forEach((lineObj, idx) => {
      const toks = lineObj.tokens;
      while (toks.length && toks[0].space) toks.shift();
      while (toks.length && toks[toks.length - 1].space) toks.pop();
      if (!toks.length) return;

      const { mask, target } = makeLineMask(baseOffset + idx, withSwitch);
      let activeWrap = null;
      let activeClone = null;

      for (const tok of toks) {
        const text = tok.space ? " " : tok.text;
        if (tok.wrapper) {
          if (tok.wrapper !== activeWrap) {
            activeWrap = tok.wrapper;
            activeClone = tok.wrapper.cloneNode(false);
            target.append(activeClone);
          }
          activeClone.append(text);
        } else {
          activeWrap = null;
          activeClone = null;
          target.append(text);
        }
      }

      if (idx > 0) fragment.append(" ");
      fragment.append(mask);
    });

    el.replaceChildren(fragment);
  }

  function splitRole() {
    if (!roleEl) return;
    if (!originals.has(roleEl)) originals.set(roleEl, roleEl.innerHTML);
    else roleEl.innerHTML = originals.get(roleEl);

    const parts = originals.get(roleEl).split(/<br\s*\/?>/i);
    const fragment = document.createDocumentFragment();
    parts.forEach((part, idx) => {
      const { mask, target } = makeLineMask(idx, false);
      target.innerHTML = part.trim();
      if (idx > 0) fragment.append(document.createElement("br"), " ");
      fragment.append(mask);
    });
    roleEl.replaceChildren(fragment);
  }

  function splitFlowHeading() {
    if (!flowNameEl) return;
    if (!originals.has(flowNameEl)) originals.set(flowNameEl, flowNameEl.innerHTML);
    else flowNameEl.innerHTML = originals.get(flowNameEl);

    const em = flowNameEl.querySelector("em");
    if (!em) return;
    const leadText = [...flowNameEl.childNodes]
      .filter(n => n.nodeType === Node.TEXT_NODE)
      .map(n => n.nodeValue)
      .join("")
      .trim();
    const emText = em.textContent.trim();

    const m0 = makeLineMask(0, false);
    m0.target.textContent = leadText;
    const m1 = makeLineMask(1, false);
    m1.target.textContent = emText;
    const nextEm = em.cloneNode(false);
    nextEm.append(m1.mask);

    flowNameEl.replaceChildren(m0.mask, " ", nextEm);
  }

  function syncCaptionLineOffsets() {
    for (const caption of document.querySelectorAll(".work .caption")) {
      let idx = 0;
      for (const mask of caption.querySelectorAll(".t-mask")) {
        mask.style.setProperty("--line-i", idx++);
      }
    }
  }

  function splitAll(force = false) {
    let changed = false;
    for (const el of flowTargets) {
      const width = el.clientWidth;
      if (!force && widths.get(el) === width) continue;
      widths.set(el, width);
      const inCaption = Boolean(el.closest(".caption"));
      splitByLines(el, 0, inCaption);
      changed = true;
    }
    if (force || changed) syncCaptionLineOffsets();
  }

  splitRole();
  splitFlowHeading();
  splitAll(true);

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      splitAll(true);
      document.dispatchEvent(new Event("portfoliolayout"));
    });
  }

  let resizeFrame = 0;
  const ro = new ResizeObserver(() => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      splitAll(false);
      document.dispatchEvent(new Event("portfoliolayout"));
    });
  });
  ro.observe(document.documentElement);

})();
