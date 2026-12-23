(() => {
  const preference = matchMedia("(prefers-reduced-motion: no-preference)");
  const root = document.documentElement;
  const cover = document.querySelector(".cover");
  const work = document.querySelector(".work");
  const tracks = [];
  let frame = 0;
  let needsMeasure = true;
  let viewport = 0;
  let scrollLimit = 0;
  let workTop = 0;
  let inkProgress;

  const clamp = value => Math.max(0, Math.min(1, value));
  const settle = value => 1 - (1 - value) ** 2.7;
  const retire = value => value ** 2.2;

  // Layout offsets ignore the translations applied by both scrubs and hover.
  function documentTop(element) {
    let top = element.offsetTop;
    for (let parent = element.offsetParent; parent; parent = parent.offsetParent) {
      top += parent.offsetTop + parent.clientTop;
    }
    return top;
  }

  function add(element, {
    anchor = element, from, rest = {}, to, start = 0, span = .19, end = false, coverExit
  }) {
    tracks.push({ element, anchor, from, rest, to, start, span, end, coverExit, time: null });
  }

  function addLines(selector, { distance, exit = "-12%", span, start = 0, stagger = .014, opacity = 0 }) {
    for (const line of document.querySelectorAll(selector)) {
      const mask = line.parentElement;
      const order = Math.min(Number(mask.style.getPropertyValue("--line-i")), 5);
      add(line, {
        anchor: mask,
        from: { translate: distance, opacity },
        rest: { translate: "0 0", opacity: 1 },
        to: { translate: `0 ${exit}`, opacity: 0 },
        start: start + order * stagger,
        span
      });
    }
  }

  function measure() {
    needsMeasure = false;
    viewport = root.clientHeight;
    scrollLimit = Math.max(0, root.scrollHeight - viewport);
    workTop = documentTop(work);
    for (const track of tracks) {
      track.top = documentTop(track.anchor);
      track.height = track.anchor.offsetHeight;
    }
  }

  function rebuild() {
    for (const track of tracks) track.animation?.cancel();
    tracks.length = 0;

    // Cover elements recede at different rates as the next page comes over the fold.
    function coverTrack(element, range, distance, opacity = 0) {
      add(element, {
        anchor: cover,
        rest: { translate: "0 0", opacity: 1 },
        to: { translate: distance, opacity },
        coverExit: range
      });
    }
    coverTrack(cover.querySelector("header"), [.03, .49], "0 -17px");
    coverTrack(cover.querySelector(".first span"), [.1, .69], "0 -104%", .24);
    coverTrack(cover.querySelector(".last span"), [.16, .78], "0 -102%", .2);
    coverTrack(cover.querySelector(".explore"), [.05, .42], "0 -13px");
    coverTrack(cover.querySelector(".ink"), [.17, .62], "0 0");
    cover.querySelectorAll(".role .t-line").forEach((line, index) =>
      coverTrack(line, [.057 + index * .035, .52 + index * .035], "0 -105%")
    );

    // Selected Work opens the print with a shallow mat. The carousel wipes live inside it.
    add(work.querySelector(".showcase"), {
      anchor: work.querySelector(".preview"),
      from: { clipPath: "inset(5% 8% 9%)", opacity: .35 },
      rest: { clipPath: "inset(0 var(--bleed, 0))", opacity: 1 },
      span: .27
    });
    addLines(".work-heading .t-line", { distance: "0 91%", exit: "-78%", span: .18 });
    addLines(".caption h3 .t-line", { distance: "0 83%", exit: "-72%", span: .16 });
    addLines(".caption .copy .t-line", { distance: "0 10px", span: .13, opacity: .18 });
    work.querySelectorAll(".controls, .visit, .project-index button > span:last-child").forEach((element, index) => {
      add(element, {
        from: { translate: "0 9px", opacity: .18 },
        rest: { translate: "0 0", opacity: 1 },
        start: (index % 5) * .009,
        span: .13
      });
    });

    // The InfraFlow mark scans into view before the chart glimpse rises behind it.
    const teaser = document.querySelector(".flow-stage");
    add(teaser.querySelector(".flow-logo"), {
      anchor: teaser,
      from: { clipPath: "inset(0 100% 0 0)", opacity: .32 },
      rest: { clipPath: "inset(0)", opacity: 1 },
      start: .035,
      span: .28
    });
    add(teaser.querySelector(".flow-window"), {
      anchor: teaser,
      from: { translate: "0 25%", clipPath: "inset(16% 0 9%)", opacity: 0 },
      rest: { translate: "0 -4%", clipPath: "inset(0)", opacity: 1 },
      start: .095,
      span: .37
    });
    add(document.querySelector(".flow-status"), {
      from: { translate: "0 8px", opacity: 0 },
      rest: { translate: "0 0", opacity: 1 },
      span: .13
    });
    addLines(".flow h2 .t-line", { distance: "-.12em 72%", exit: "-65%", span: .22, stagger: .024 });
    addLines(".flow-lead .t-line", { distance: "0 9px", span: .17, start: .025, opacity: .15 });

    // The Tools title and logos keep separate tracks from the interactive white glow.
    for (const anchor of document.querySelectorAll(".trade-line, .trade h3, .trade li")) {
      const title = anchor.matches(".trade-line");
      const logo = anchor.matches("li");
      const order = [...anchor.parentElement.children].indexOf(anchor);
      add(anchor.firstElementChild, {
        anchor,
        from: { translate: title ? "0 106%" : "0 32%", opacity: 0 },
        rest: { translate: "0 0", opacity: 1 },
        to: { translate: title ? "0 -78%" : "0 -23%", opacity: 0 },
        start: order * .029 + (logo ? .031 : 0),
        span: title ? .28 : .23
      });
    }

    const portrait = document.querySelector(".portrait");
    add(portrait.querySelector("img"), {
      anchor: portrait,
      from: { translate: "0 5%", opacity: .3 },
      rest: { translate: "0 0", opacity: 1 },
      to: { translate: "0 -3%", opacity: .46 },
      span: .31
    });
    addLines(".profile h2 .t-line", { distance: "0 86%", exit: "-74%", span: .21 });
    for (const word of document.querySelectorAll(".work-heading h2 em, .profile h2 em")) {
      add(word, { anchor: word.closest(".t-mask"), from: { opacity: 0 }, rest: { opacity: 1 }, start: .045, span: .20 });
    }
    addLines(".profile p .t-line", { distance: "0 12px", span: .16, start: .018, stagger: .008, opacity: .14 });

    const closingWords = document.querySelectorAll("footer h2 b, footer h2 em");
    closingWords.forEach((word, index) => add(word, {
      anchor: word.parentElement,
      from: { translate: index ? ".16em 84%" : "-.09em 102%", opacity: 0 },
      rest: { translate: "0 0", opacity: 1 },
      start: index * .035,
      span: index ? .26 : .22,
      end: true
    }));
    document.querySelectorAll(".signature, .signoff address a, .return").forEach((element, index) => {
      add(element, {
        from: { translate: "0 11px", opacity: 0 },
        rest: { translate: "0 0", opacity: 1 },
        start: index * .018,
        span: .13,
        end: true
      });
    });
    invalidate();
  }

  function setTime(track, time) {
    if (track.time === time) return;
    track.time = time;
    if (time === null) {
      track.animation?.cancel();
      track.animation = null;
      return;
    }
    if (!track.animation) {
      // The midpoint is the exact settled pose. Drop the effect there to release the element for interaction.
      track.animation = new Animation(new KeyframeEffect(
        track.element,
        [
          { ...(track.from ?? track.rest), offset: 0 },
          { ...track.rest, offset: .5 },
          { ...(track.to ?? track.rest), offset: 1 }
        ],
        { duration: 1000, fill: "both" }
      ), document.timeline);
    }
    track.animation.currentTime = time;
  }

  function update() {
    frame = 0;
    if (!preference.matches) return;
    if (needsMeasure) measure();

    const scroll = window.scrollY;
    const bottom = scroll + viewport;
    const focus = document.querySelector(":focus-visible");
    const entering = root.matches(".opening, .entering");
    const ink = settle(clamp((bottom - workTop) / (viewport * .48))).toFixed(3);
    if (ink !== inkProgress) {
      inkProgress = ink;
      work.style.setProperty("--ink-progress", ink);
    }

    for (const track of tracks) {
      const { top, height, start, span, coverExit, element } = track;
      if (!height || top + height < scroll - 12 || top > bottom + 12 ||
        (focus && element.contains(focus))) {
        setTime(track, null);
        continue;
      }

      let progress;
      if (coverExit) {
        const [begin, end] = coverExit;
        const exit = clamp(((scroll - top) / height - begin) / (end - begin));
        progress = entering ? .5 : .5 + retire(exit) * .5;
      } else {
        const first = top - viewport + start * viewport;
        const normalEnd = first + span * viewport;
        const ready = track.end ? Math.min(normalEnd, scrollLimit) : normalEnd;
        const entry = clamp((scroll - first) / Math.max(1, ready - first));
        const exit = track.to ? clamp((scroll - top - height * .12) / (height * .83)) : 0;
        progress = .5 * (settle(entry) + retire(exit));
        if (track.end && scroll >= scrollLimit) progress = .5;
      }
      const time = Math.round(progress * 1000);
      setTime(track, time === 500 ? null : time);
    }
  }

  function schedule() {
    if (!frame && preference.matches) frame = requestAnimationFrame(update);
  }

  function invalidate() {
    needsMeasure = true;
    schedule();
  }

  function syncPreference() {
    if (preference.matches) {
      window.addEventListener("scroll", schedule, { passive: true });
      rebuild();
    } else {
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
      frame = 0;
      for (const track of tracks) setTime(track, null);
      work.style.removeProperty("--ink-progress");
      inkProgress = undefined;
    }
  }

  document.addEventListener("portfoliolayout", () => {
    if (preference.matches) rebuild();
  });
  document.addEventListener("focusin", schedule);
  document.addEventListener("focusout", schedule);
  window.addEventListener("resize", invalidate, { passive: true });
  window.addEventListener("load", invalidate);
  const sizes = new ResizeObserver(invalidate);
  for (const section of document.querySelectorAll("main > section, footer")) sizes.observe(section);
  new MutationObserver(schedule).observe(root, { attributes: true, attributeFilter: ["class"] });
  preference.addEventListener("change", syncPreference);
  syncPreference();
})();
