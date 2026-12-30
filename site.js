"use strict";

const select = (query, root = document) => root.querySelector(query);
const all = (query, root = document) => [...root.querySelectorAll(query)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Keep ordinary anchor links available if JavaScript is disabled.
function navigation() {
  const mast = select(".mast");
  const menu = select(".menu");
  const nav = select("nav");
  const narrow = matchMedia("(max-width: 720px)");
  function expand(value) {
    mast.classList.toggle("open", value);
    menu.setAttribute("aria-expanded", String(value));
    menu.setAttribute("aria-label", value ? "Close menu" : "Open menu");
  }
  function resize() {
    expand(false);
    menu.hidden = !narrow.matches;
    if (narrow.matches) mast.append(nav);
    else mast.insertBefore(nav, select(".mast-actions"));
  }
  mast.classList.add("enhanced");
  resize();
  narrow.addEventListener("change", resize);
  menu.addEventListener("click", () => expand(!mast.classList.contains("open")));
  mast.addEventListener("click", event => {
    if (event.target.closest("a")) expand(false);
  });
  document.addEventListener("click", event => {
    if (!mast.contains(event.target)) expand(false);
  });
  mast.addEventListener("focusout", event => {
    if (event.relatedTarget && !mast.contains(event.relatedTarget)) expand(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && mast.classList.contains("open")) {
      expand(false);
      menu.focus();
    }
  });
  function openTarget() {
    if (location.hash === "#limits") select("#limits").open = true;
  }
  openTarget();
  window.addEventListener("hashchange", openTarget);
  select(".text-link").addEventListener("click", () => { select("#limits").open = true; });
}

const steps = all(".steps details");
const original = select(".stage .product");

function showScreen(picture, step) {
  const image = select("img", picture);
  const path = "assets/" + step.dataset.image;
  select("source", picture).srcset = path + "-compact.png";
  image.alt = step.dataset.alt;
  image.src = path + ".png";
  picture.dataset.screen = step.dataset.image;
}

function transition(element) {
  element.classList.remove("change");
  if (reduced.matches) return;
  void element.offsetWidth;
  element.classList.add("change");
}

function walkthrough() {
  for (const step of steps) {
    step.addEventListener("toggle", () => {
      if (!step.open) return;
      for (const other of steps) if (other !== step) other.open = false;
      showScreen(original, step);
      transition(original);
    });
  }
}

// The tour and the static guide share one source of truth for screenshots and captions.
function tour() {
  const modal = select(".tour");
  if (typeof modal.showModal !== "function") return;
  const watch = select(".watch");
  const play = select(".toggle", modal);
  const back = select(".previous", modal);
  const next = select(".next", modal);
  const caption = select(".tour-caption", modal);
  const title = select(".tour-title", modal);
  const description = select(".description", modal);
  const counter = select(".counter", modal);
  const segments = steps.map(() => document.createElement("div"));
  select(".timeline", modal).append(...segments);
  const screen = original.cloneNode(true);
  select("img", screen).loading = "lazy";
  select(".tour-visual", modal).append(screen);

  const duration = 7200;
  let index = 0;
  let elapsed = 0;
  let playing = false;
  let previousTime = 0;
  let frame = 0;
  const finished = () => index === steps.length - 1 && elapsed >= duration;

  function progress() {
    for (let n = 0; n < segments.length; n++) {
      const fill = n < index ? 1 : n > index ? 0 : elapsed / duration;
      segments[n].style.setProperty("--filled", fill.toFixed(4));
    }
  }
  function scene(number) {
    if (number < 0 || number >= steps.length) return;
    index = number;
    elapsed = 0;
    const step = steps[index];
    const name = select("summary span:nth-child(2)", step).textContent;
    title.textContent = name;
    description.replaceChildren(...Array.from(select("p", step).childNodes, node => node.cloneNode(true)));
    counter.textContent = (index + 1) + " / " + steps.length;
    back.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    showScreen(screen, step);
    transition(screen);
    transition(caption);
    progress();
  }
  function tick(now) {
    if (!playing || !modal.open) return;
    elapsed = Math.min(duration, elapsed + Math.max(0, now - previousTime));
    previousTime = now;
    progress();
    if (finished()) return setPlaying(false);
    if (elapsed >= duration) scene(index + 1);
    frame = requestAnimationFrame(tick);
  }
  function setPlaying(value) {
    cancelAnimationFrame(frame);
    playing = value;
    if (playing && finished()) scene(0);
    previousTime = performance.now();
    play.setAttribute("aria-label", playing ? "Pause tour" : finished() ? "Replay tour" : "Play tour");
    caption.setAttribute("aria-live", playing ? "off" : "polite");
    if (playing) frame = requestAnimationFrame(tick);
  }
  function seek(delta) {
    if (index + delta < 0 || index + delta >= steps.length) return;
    const current = document.activeElement;
    caption.setAttribute("aria-live", "polite");
    scene(index + delta);
    setPlaying(false);
    if (back.disabled && current === back) next.focus();
    if (next.disabled && current === next) back.focus();
  }
  select(".watch-label").textContent = "Watch the tour";
  watch.setAttribute("aria-haspopup", "dialog");
  watch.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select("img", screen).loading = "eager";
    const scrollSpace = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    document.documentElement.style.setProperty("--scroll-space", scrollSpace + "px");
    modal.showModal();
    modal.scrollTop = 0;
    scene(0);
    setPlaying(!reduced.matches);
  });
  play.addEventListener("click", () => setPlaying(!playing));
  back.addEventListener("click", () => seek(-1));
  next.addEventListener("click", () => seek(1));
  select(".dismiss", modal).addEventListener("click", () => modal.close());
  modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
  modal.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      seek(event.key === "Home" ? -index : steps.length - 1 - index);
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      seek(event.key === "ArrowRight" ? 1 : -1);
    } else if (event.key === " " && event.target.tagName !== "BUTTON") {
      event.preventDefault();
      setPlaying(!playing);
    }
  });
  modal.addEventListener("close", () => {
    setPlaying(false);
    document.documentElement.style.removeProperty("--scroll-space");
    watch.focus({ preventScroll: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && modal.open) setPlaying(false);
  });
  reduced.addEventListener("change", () => {
    if (reduced.matches && modal.open) setPlaying(false);
  });
}

// Redraw the desktop app's two interwoven ribbons as a short, one-time connection.
// The two passes for the copper band put one crossing above and one below its peer.
function ribbons() {
  const canvas = select(".art canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.parentElement.hidden = false;
  const half = Math.PI / 2;
  const count = 38;
  const arc = 4 / 3 * Math.tan(Math.PI / 8);
  const length = 3300;
  let start;
  let frame;
  let last = 0;
  let progress = 0;
  let visible = false;

  function draw(t) {
    const travel = 1 - Math.pow(1 - t, 4);
    const tilt = Math.sin(t * Math.PI);
    ctx.setTransform(canvas.width / 380, 0, 0, canvas.height / 304, 0, 0);
    ctx.clearRect(0, 0, 380, 304);
    ctx.translate(190, 152);
    ctx.rotate((-19 - tilt * 3) * Math.PI / 180);
    ctx.translate(-190, -152);
    ctx.lineWidth = .69;
    ctx.lineCap = "round";

    function ribbon(copper, from, to) {
      ctx.save();
      const spread = 24 * (1 - travel);
      ctx.translate(copper ? 147 - spread : 233 + spread, copper ? 168 + spread * .4 : 136 - spread * .4);
      ctx.rotate((copper ? .25 : -.27) + (copper ? -1 : 1) * ((1 - travel) * .5 + tilt * .08));
      ctx.strokeStyle = copper ? "#ffa46e" : "#f4eadc";
      for (let n = 0; n < count; n++) {
        const ratio = n / (count - 1);
        const z = ratio - .5;
        const curl = tilt * Math.sin(ratio * Math.PI) * 6;
        function point(q, offset = 0) {
          const a = q * half;
          const x = Math.cos(a) - offset * Math.sin(a);
          const y = Math.sin(a) + offset * Math.cos(a);
          return [(107 + 36 * z) * x + (15 * z + curl) * y,
                  (67 - 25 * z) * y + (18 * z - curl) * x];
        }
        ctx.globalAlpha = .32 + .66 * ratio;
        ctx.beginPath();
        ctx.moveTo(...point(from));
        for (let q = from; q < to; q++) {
          ctx.bezierCurveTo(...point(q, arc), ...point(q + 1, -arc), ...point(q + 1));
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    ribbon(true, 0, 3);
    ribbon(false, 0, 4);
    ribbon(true, 3, 4);
  }
  function animate(now) {
    if (start === undefined) start = now - progress * length;
    progress = Math.min(1, (now - start) / length);
    if (now - last >= 1000 / 45 || progress === 1) {
      draw(progress);
      last = now;
    }
    if (progress < 1) frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    start = undefined;
    if (reduced.matches) progress = 1;
    if (visible && !document.hidden && progress < 1) frame = requestAnimationFrame(animate);
    else draw(progress);
  }
  function fit() {
    const ratio = Math.min(devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(Math.max(380, canvas.clientWidth) * ratio);
    canvas.height = Math.round(canvas.width * .8);
    draw(progress);
  }
  fit();
  if (!("IntersectionObserver" in window)) {
    progress = 1;
    draw(1);
    return;
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }, { threshold: .15 }).observe(canvas);
  window.addEventListener("resize", fit, { passive: true });
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
}

navigation();
walkthrough();
tour();
ribbons();
