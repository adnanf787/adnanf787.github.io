const clock = document.querySelector(".clock");
const clockTime = document.querySelector("#clock-time");
const clockStatus = document.querySelector("#clock-status");
const help = document.querySelector(".control--help");
const instructions = document.querySelector("#clock-instructions");
const reset = document.querySelector(".control--reset");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const units = {
  hour: { milliseconds: 3_600_000, degrees: 30 },
  minute: { milliseconds: 60_000, degrees: 6 },
  second: { milliseconds: 1_000, degrees: 6 },
};
const hands = [...clock.querySelectorAll(".clock__hand")].map((element) => ({
  element,
  unit: element.dataset.unit,
  length: -element.querySelector(".clock__tip").cy.baseVal.value,
  angle: 0,
}));
const readouts = Object.fromEntries(
  [...document.querySelectorAll("[data-readout]")].map((element) => [element.dataset.readout, element]),
);
const monthName = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const accessibleTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "long",
  timeStyle: "medium",
  timeZone: "UTC",
});

let mode = "live";
let displayedTime;
let lastRenderedSecond;
let animationFrame;
let tickTimer;
let drag;

function liveWallTime() {
  const now = new Date();
  // UTC fields act as a wall-clock calendar so manual adjustments don't skip
  // or repeat hours at local daylight-saving transitions.
  return now.getTime() - now.getTimezoneOffset() * 60_000;
}

function render(time) {
  displayedTime = time;
  const date = new Date(time);
  const values = {
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
  };
  const seconds = values.second + date.getUTCMilliseconds() / 1_000;
  const minutes = values.minute + seconds / 60;
  const angles = {
    hour: (values.hour % 12 + minutes / 60) * units.hour.degrees,
    minute: minutes * units.minute.degrees,
    second: seconds * units.second.degrees,
  };

  for (const hand of hands) {
    const angle = Math.round(angles[hand.unit] * 100) / 100;
    if (hand.angle !== angle || !hand.element.hasAttribute("transform")) {
      hand.angle = angle;
      hand.element.setAttribute("transform", "rotate(" + angle + ")");
    }
  }

  const wholeSecond = Math.floor(time / 1_000);
  if (wholeSecond === lastRenderedSecond) return;

  lastRenderedSecond = wholeSecond;
  const pad = (value) => String(value).padStart(2, "0");
  readouts.hour.textContent = pad(values.hour);
  readouts.minute.textContent = pad(values.minute);
  readouts.month.textContent = monthName.format(date).toUpperCase();
  readouts.day.textContent = pad(date.getUTCDate());
  clockTime.dateTime = date.toISOString().slice(0, 19);
  clockTime.textContent = accessibleTime.format(date);

  for (const hand of hands) {
    hand.element.setAttribute("aria-valuenow", values[hand.unit]);
  }
}

function stopLiveTicks() {
  cancelAnimationFrame(animationFrame);
  clearTimeout(tickTimer);
}

function tick() {
  if (!clock.isConnected || mode !== "live" || document.hidden) return;
  const now = liveWallTime();

  if (reducedMotion.matches) {
    render(Math.floor(now / 1_000) * 1_000);
    tickTimer = setTimeout(tick, 1_000 - now % 1_000);
  } else {
    render(now);
    animationFrame = requestAnimationFrame(tick);
  }
}

function refreshLiveTicks() {
  stopLiveTicks();
  tick();
}

function enterManual() {
  if (mode === "manual") return;
  stopLiveTicks();
  mode = "manual";
  clockStatus.textContent = "Manual time.";
}

function pointOnClock(event) {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(clock.getScreenCTM().inverse());
}

function closestHand(point) {
  let nearest;
  let nearestDistance = Infinity;

  for (const hand of hands) {
    const radians = hand.angle * Math.PI / 180;
    const distance = Math.hypot(
      point.x - hand.length * Math.sin(radians),
      point.y + hand.length * Math.cos(radians),
    );
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = hand;
    }
  }

  return nearest;
}

function pointerAngle(point) {
  return Math.atan2(point.x, -point.y) * 180 / Math.PI;
}

function moveHand(event) {
  if (drag?.id !== event.pointerId) return;
  const point = pointOnClock(event);
  if (Math.hypot(point.x, point.y) < 20) {
    drag.angle = null;
    return;
  }

  const angle = pointerAngle(point);
  if (drag.angle !== null) {
    // Use the shortest arc so passing twelve doesn't wrap the displayed time.
    const delta = (angle - drag.angle + 540) % 360 - 180;
    const unit = units[drag.hand.unit];
    drag.time += delta * unit.milliseconds / unit.degrees;
    render(drag.time);
  }
  drag.angle = angle;
}

function finishDrag(pointerId) {
  if (drag?.id !== pointerId) return;
  drag = undefined;
  delete clock.dataset.dragging;
  if (clock.hasPointerCapture(pointerId)) clock.releasePointerCapture(pointerId);
}

clock.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || drag || !event.target.matches(".clock__target")) return;

  const point = pointOnClock(event);
  const hand = closestHand(point);
  enterManual();
  hand.element.focus({ preventScroll: true });
  drag = { id: event.pointerId, hand, time: displayedTime, angle: pointerAngle(point) };
  clock.setPointerCapture(event.pointerId);
  clock.dataset.dragging = "";
  event.preventDefault();
});

clock.addEventListener("pointermove", moveHand);
clock.addEventListener("pointerup", (event) => {
  moveHand(event);
  finishDrag(event.pointerId);
});
clock.addEventListener("pointercancel", (event) => finishDrag(event.pointerId));
clock.addEventListener("lostpointercapture", (event) => finishDrag(event.pointerId));

for (const { element, unit } of hands) {
  element.addEventListener("keydown", (event) => {
    let amount;
    switch (event.key) {
      case "ArrowUp":
      case "ArrowRight":
        amount = 1;
        break;
      case "ArrowDown":
      case "ArrowLeft":
        amount = -1;
        break;
      case "Home":
        amount = -Number(element.getAttribute("aria-valuenow"));
        break;
      case "End":
        amount = Number(element.getAttribute("aria-valuemax")) - Number(element.getAttribute("aria-valuenow"));
        break;
      default:
        return;
    }

    event.preventDefault();
    if (drag) finishDrag(drag.id);
    enterManual();
    render(displayedTime + amount * units[unit].milliseconds);
  });
}

reset.addEventListener("click", () => {
  if (drag) finishDrag(drag.id);
  mode = "live";
  clockStatus.textContent = "Live local time.";
  refreshLiveTicks();
});

function setHelp(open) {
  instructions.hidden = !open;
  help.setAttribute("aria-expanded", String(open));
}

help.addEventListener("click", () => setHelp(instructions.hidden));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !instructions.hidden) {
    setHelp(false);
    help.focus();
  }
});

document.addEventListener("visibilitychange", refreshLiveTicks);
reducedMotion.addEventListener("change", refreshLiveTicks);
tick();
