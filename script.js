/* ============================================================
   ALMA — script.js
   Lenis smooth scroll + GSAP ScrollTrigger cinematic sequencing.
   ============================================================ */

(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Fix mobile viewport height (100vh jumpiness on iOS)
  function setVH() {
    document.documentElement.style.setProperty("--vh", `${window.innerHeight * 0.01}px`);
  }
  setVH();
  window.addEventListener("resize", setVH);

  /* ============ LENIS SMOOTH SCROLL ============ */
  let lenis;
  if (!reduceMotion && window.Lenis) {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    lenis.on("scroll", ScrollTrigger.update);
  }

  gsap.registerPlugin(ScrollTrigger);

  if (lenis) {
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ============ LAZY-LOAD BACKGROUND IMAGES ============
     Background images set via CSS custom properties are fetched by the
     browser as soon as the property has a value — even for sections far
     below the fold — because native `loading="lazy"` only applies to
     <img> elements. Sections below the first two scenes instead carry
     the URL in data-lazy-src and only receive the actual CSS variable
     (triggering the real fetch) once they're near the viewport. */
  function initLazyBackgrounds() {
    const targets = document.querySelectorAll("[data-lazy-bg]");
    if (!targets.length) return;

    if (!window.IntersectionObserver) {
      // No IO support: just load everything immediately rather than
      // leaving images permanently missing.
      targets.forEach((el) => {
        el.style.setProperty(el.dataset.lazyVar, `url("${el.dataset.lazySrc}")`);
      });
      return;
    }

    const io = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.style.setProperty(el.dataset.lazyVar, `url("${el.dataset.lazySrc}")`);
          observer.unobserve(el);
        });
      },
      { rootMargin: "600px 0px 600px 0px" }
    );

    targets.forEach((el) => io.observe(el));
  }
  initLazyBackgrounds();

  /* ============ NAV BEHAVIOR ============ */
  const nav = document.querySelector("[data-nav]");
  const navToggle = document.querySelector("[data-nav-toggle]");
  const navMenu = document.querySelector("[data-nav-menu]");
  const navLinks = document.querySelectorAll("[data-nav-link]");

  ScrollTrigger.create({
    start: 100,
    end: 99999,
    onUpdate: (self) => {
      nav.classList.toggle("is-compact", self.scroll() > 100);
    },
  });

  if (navToggle) {
    navToggle.addEventListener("click", () => {
      const isOpen = navMenu.classList.toggle("is-open");
      navToggle.classList.toggle("is-open", isOpen);
      navToggle.setAttribute("aria-expanded", isOpen);
    });
    navLinks.forEach((link) =>
      link.addEventListener("click", () => {
        navMenu.classList.remove("is-open");
        navToggle.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      })
    );
  }

  /* ============ CURSOR SYSTEM: LANTERN + MINIMAL, TOGGLEABLE ============
     Two cursor modes share one mousemove/hover-tracking loop so only one
     rAF is ever running. The active mode is remembered in localStorage
     and can be switched instantly via the floating toggle button. On
     touch devices / reduced motion, both custom cursors stay fully off
     (native cursor / tap targets are used instead). */
  const cursorLantern = document.querySelector("[data-cursor]");
  const veil = document.querySelector("[data-corridor-veil]");
  const cursorMinimal = document.querySelector("[data-cursor-minimal]");
  const cursorToggle = document.querySelector("[data-cursor-toggle]");
  const cursorToggleLabel = document.querySelector("[data-cursor-toggle-label]");
  const CURSOR_STORAGE_KEY = "alma-cursor-mode";
  const canUseCustomCursor =
    !reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (canUseCustomCursor && cursorLantern && cursorMinimal) {
    document.documentElement.classList.add("custom-cursor-active");
    let mode = localStorage.getItem(CURSOR_STORAGE_KEY) === "minimal" ? "minimal" : "lantern";

    function applyMode(next) {
      mode = next;
      const isLantern = mode === "lantern";
      cursorLantern.classList.toggle("is-hidden", !isLantern);
      if (veil) veil.classList.toggle("is-active", isLantern);
      cursorMinimal.classList.toggle("is-visible", !isLantern);
      if (cursorToggle) {
        cursorToggle.setAttribute("data-mode", mode);
        cursorToggle.setAttribute(
          "aria-label",
          isLantern ? "Switch to minimal cursor" : "Switch to lantern cursor"
        );
      }
      if (cursorToggleLabel) {
        cursorToggleLabel.textContent = isLantern ? "Lantern" : "Minimal";
      }
      localStorage.setItem(CURSOR_STORAGE_KEY, mode);
    }
    applyMode(mode);

    if (cursorToggle) {
      cursorToggle.addEventListener("click", () => {
        applyMode(mode === "lantern" ? "minimal" : "lantern");
      });
    }

    let cx = window.innerWidth / 2;
    let cy = window.innerHeight / 2;
    let glowX = cx;
    let glowY = cy;

    window.addEventListener("mousemove", (e) => {
      cx = e.clientX;
      cy = e.clientY;
      cursorLantern.classList.remove("is-hidden");
      cursorMinimal.classList.remove("is-hidden");
      if (veil && mode === "lantern") veil.classList.add("is-active");
    });
    document.addEventListener("mouseleave", () => {
      cursorLantern.classList.add("is-hidden");
      cursorMinimal.classList.add("is-hidden");
      if (veil) veil.classList.remove("is-active");
    });

    const flame = cursorLantern.querySelector(".cursor__ring");
    const glow = cursorLantern.querySelector(".cursor__dot");
    const minimalDot = cursorMinimal.querySelector(".cursor-minimal__dot");
    const minimalRing = cursorMinimal.querySelector(".cursor-minimal__ring");

    function raf() {
      if (mode === "lantern") {
        // The glow trails slightly behind the flame point for a lantern-swing feel
        glowX += (cx - glowX) * 0.12;
        glowY += (cy - glowY) * 0.12;
        flame.style.transform = `translate(${cx}px, ${cy}px)`;
        glow.style.transform = `translate(${glowX}px, ${glowY}px)`;
        if (veil) {
          veil.style.setProperty("--lantern-x", `${cx}px`);
          veil.style.setProperty("--lantern-y", `${cy}px`);
        }
      } else {
        // Minimal mode: ring trails softly, dot tracks exactly — smooth,
        // restrained movement, no lighting FX at all.
        glowX += (cx - glowX) * 0.25;
        glowY += (cy - glowY) * 0.25;
        minimalDot.style.transform = `translate(${cx}px, ${cy}px)`;
        minimalRing.style.transform = `translate(${glowX}px, ${glowY}px)`;
      }
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    const interactiveSelector =
      "a, button, input, select, summary, .reel__frame, .room-card, [data-cursor-hover]";
    document.addEventListener("mouseover", (e) => {
      if (e.target.closest(interactiveSelector)) {
        cursorLantern.classList.add("is-active");
        cursorMinimal.classList.add("is-active");
      }
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest(interactiveSelector)) {
        cursorLantern.classList.remove("is-active");
        cursorMinimal.classList.remove("is-active");
      }
    });
  } else {
    if (cursorLantern) cursorLantern.style.display = "none";
    if (cursorMinimal) cursorMinimal.style.display = "none";
    if (veil) veil.style.display = "none";
    if (cursorToggle) cursorToggle.style.display = "none";
  }

  /* ============ SIGNATURE ELEMENT: LIGHT SHAFT SCROLL PROGRESS ============
     Fills top-to-bottom with overall scroll progress, and shifts its
     gradient hue based on which scene is active (cold dawn -> warm gold
     -> deep night), tying the whole "one day" narrative into one thread. */
  const shaftCore = document.querySelector(".lightshaft__core");
  const sceneColors = {
    threshold: ["#8A9A93", "#B08D57"],
    lobby: ["#B08D57", "#C9A876"],
    reception: ["#B08D57", "#C9A876"],
    room: ["#C9A876", "#ffcf6b"],
    balcony: ["#a9c1c9", "#d9c9a8"],
    pool: ["#8A9A93", "#C9A876"],
    restaurant: ["#B08D57", "#ffcf6b"],
    spa: ["#8A9A93", "#B08D57"],
    gallery: ["#B08D57", "#C9A876"],
    night: ["#1B2A2E", "#C9A876"],
    testimonials: ["#1B2A2E", "#8A9A93"],
    final: ["#1B2A2E", "#B08D57"],
  };

  gsap.to(shaftCore, {
    height: "100%",
    ease: "none",
    scrollTrigger: {
      trigger: document.body,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.3,
    },
  });

  document.querySelectorAll("[data-scene]").forEach((scene) => {
    ScrollTrigger.create({
      trigger: scene,
      start: "top 60%",
      end: "bottom 40%",
      onEnter: () => setShaftColor(scene.dataset.scene),
      onEnterBack: () => setShaftColor(scene.dataset.scene),
    });
  });

  function setShaftColor(key) {
    const colors = sceneColors[key];
    if (!colors) return;
    gsap.to(shaftCore, {
      duration: 0.8,
      ease: "power2.out",
      onUpdate: function () {},
    });
    shaftCore.style.background = `linear-gradient(180deg, ${colors[0]}, ${colors[1]})`;
  }

  /* ============ SCENE-TO-SCENE TRANSITIONS ============
     Ties adjacent scenes together so scrolling reads as one continuous
     film rather than independent sections snapping in: right at each
     seam, the outgoing scene softly darkens + scales down (like a
     camera pulling back into shadow) while the incoming scene
     brightens + settles into place. Deliberately subtle — this rides
     alongside each scene's own pinned/parallax timeline rather than
     replacing it, so nothing already built gets restructured. */
  const allScenes = gsap.utils.toArray("[data-scene]");
  allScenes.forEach((scene, i) => {
    const next = allScenes[i + 1];
    if (!next) return;

    gsap.fromTo(
      scene,
      { filter: "brightness(1)", scale: 1 },
      {
        filter: "brightness(0.55)",
        scale: 0.97,
        ease: "none",
        scrollTrigger: {
          trigger: next,
          start: "top bottom",
          end: "top 55%",
          scrub: true,
        },
      }
    );
    gsap.fromTo(
      next,
      { filter: "brightness(0.7)" },
      {
        filter: "brightness(1)",
        ease: "none",
        scrollTrigger: {
          trigger: next,
          start: "top bottom",
          end: "top 40%",
          scrub: true,
        },
      }
    );
  });

  /* ============================================================
     UNIFIED SCENE TIMELINE ENGINE
     Every [data-scene-anim] section gets exactly one GSAP timeline,
     built once and triggered once when the section crosses ~75%
     into the viewport (start: "top 75%"). The timeline always
     resolves its children in this fixed order, skipping any step
     whose elements don't exist in that particular section:
       1. background   2. heading   3. underline
       4. paragraph copy (line by line)
       5. buttons   6. images   7. cards   8. decorative elements
     Nothing here uses simple opacity fades — every step has its
     own handcrafted luxury motion (mask reveals, character rises,
     clip-path wipes, depth/perspective on cards, a real underline
     draw). Timing is deliberately slow: this is meant to read like
     a sequence of film beats, not a snappy UI transition.
     ============================================================ */

  const LUXURY_EASE = "power4.out";
  const LUXURY_EASE_SOFT = "power2.out";

  function buildSceneTimeline(scene, options = {}) {
    const { immediate = false } = options;
    const tl = gsap.timeline({
      scrollTrigger: immediate
        ? undefined
        : {
            trigger: scene,
            start: "top 55%",
            once: true,
          },
      paused: immediate,
      defaults: { ease: LUXURY_EASE },
    });

    // --- STEP 1: BACKGROUND MOVEMENT ---
    const bg = scene.querySelectorAll('[data-anim="bg"]');
    if (bg.length) {
      tl.to(
        bg,
        { opacity: 1, scale: 1, duration: 1.6, ease: LUXURY_EASE_SOFT },
        0
      );
    }

    // --- STEP 2: HEADING REVEAL — LIQUID GOLD FILL ---
    // Each character starts hollow (transparent fill, thin gold outline,
    // set in CSS) and a molten-gold gradient rises from the baseline to
    // fill it, character by character, rather than simply rising into
    // place — a slower, more ceremonial reveal that suits the "premium,
    // cinematic" brief better than a generic slide-up.
    const headings = scene.querySelectorAll("[data-split-chars]");
    const headingSplits = [];
    headings.forEach((el) => {
      if (!window.SplitType) return;
      const split = new SplitType(el, { types: "words, chars", wordClass: "word", charClass: "split-char" });
      headingSplits.push(split);
      // Also give each char a very slight rise + blur so the fill isn't
      // the only thing happening — characters settle into sharp focus
      // as they fill, rather than simply sitting static and coloring in.
      gsap.set(split.chars, { "--gold-fill-level": 0, y: 10, filter: "blur(3px)" });
    });
    if (headingSplits.length) {
      headingSplits.forEach((split) => {
        tl.add(() => split.chars.forEach((c) => c.classList.add("is-filled")), bg.length ? 0.5 : 0);
        tl.to(
          split.chars,
          {
            "--gold-fill-level": 1,
            y: 0,
            filter: "blur(0px)",
            duration: 1.1,
            stagger: 0.045,
            ease: "power2.inOut",
          },
          bg.length ? 0.5 : 0
        );
      });
    }

    // --- STEP 3: ANIMATED UNDERLINE (draws left-to-right after heading) ---
    // GSAP can tween a pseudo-element directly by targeting "selector::after"
    // — no plugin needed — so the underline's ::after scaleX is animated
    // for real, in sync with the timeline, instead of just toggling a CSS
    // class and hoping a transition lines up with the same timing.
    const underlines = scene.querySelectorAll("[data-anim-underline]");
    if (underlines.length) {
      underlines.forEach((el) => {
        tl.to(
          el,
          { "--underline-scale": 1, duration: 0.7, ease: "power2.inOut" },
          ">-0.3"
        );
      });
    }

    // --- STEP 4: PARAGRAPH REVEAL, LINE BY LINE ---
    const paragraphs = scene.querySelectorAll("[data-split-lines]");
    const paraSplits = [];
    paragraphs.forEach((el) => {
      if (!window.SplitType) return;
      const split = new SplitType(el, { types: "lines", lineClass: "split-line" });
      paraSplits.push(split);
      gsap.set(split.lines, { yPercent: 115, opacity: 0 });
    });
    if (paraSplits.length) {
      paraSplits.forEach((split) => {
        tl.to(
          split.lines,
          { yPercent: 0, opacity: 1, duration: 0.9, stagger: 0.07, ease: "power3.out" },
          ">-0.35"
        );
      });
    }

    // --- STEP 5: BUTTONS (only after text finishes) ---
    const buttons = scene.querySelectorAll('[data-anim="button"]');
    if (buttons.length) {
      tl.to(
        buttons,
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.75,
          stagger: 0.08,
          ease: "back.out(1.6)",
        },
        ">-0.15"
      );
    }

    // --- STEP 6: IMAGES (clip-path reveal, never opacity-only) ---
    // const images = scene.querySelectorAll('[data-anim="image"]');
    // if (images.length) {
    //   tl.to(
    //     images,
    //     {
    //       clipPath: "inset(0 0 0% 0)",
    //       duration: 1.3,
    //       stagger: 0.12,
    //       ease: "power4.inOut",
    //     },
    //     buttons.length ? ">-0.4" : ">-0.2"
    //   );
    // }
    // --- STEP 6: IMAGES (clip-path reveal, never opacity-only) ---
    const images = scene.querySelectorAll('[data-anim="image"]');
    if (images.length) {
      tl.to(
        images,
        {
          clipPath: "inset(0 0 0% 0)",
          duration: 0.8,
          stagger: 0.12,
          ease: "power4.inOut",
        },
        0.15 // ab ye bg/heading ke SATH hi jald start hoga, paragraph/buttons ke khatam hone ka wait nahi karega
      );
    }

    // --- STEP 7: CARDS (depth, scale, perspective) ---
    const cards = scene.querySelectorAll('[data-anim="card"]');
    if (cards.length) {
      cards.forEach((card, i) => {
        tl.to(
          card,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            rotateX: 0,
            duration: 1,
            ease: "power3.out",
          },
          i === 0 ? ">-0.3" : "<0.14"
        );
      });
      // Fire any per-card follow-up (e.g. testimonial typewriter) once
      // each card has settled, not before.
      tl.add(() => {
        cards.forEach((card, i) => {
          const typewriterEl = card.querySelector("[data-typewriter]");
          if (typewriterEl) runTypewriter(typewriterEl, i * 150);
        });
      }, ">-0.5");
    }

    // --- STEP 8: DECORATIVE ELEMENTS (last, quiet drift-in) ---
    const deco = scene.querySelectorAll('[data-anim="deco"]');
    if (deco.length) {
      tl.to(
        deco,
        { opacity: 1, y: 0, duration: 1, stagger: 0.1, ease: LUXURY_EASE_SOFT },
        ">-0.4"
      );
    }

    if (immediate) {
      tl.play(0);
    }

    return tl;
  }

  /* Typewriter reveal used for testimonial quotes (and reusable for any
     future [data-typewriter] element) — extracted as its own function so
     the card step above can trigger it precisely once its card has risen,
     rather than on its own independent scroll trigger. */
  function runTypewriter(el, delay) {
    if (el.dataset.typewriterDone) return;
    el.dataset.typewriterDone = "true";
    const fullText = el.textContent;
    el.textContent = "";
    const cursor = document.createElement("span");
    cursor.className = "typewriter-cursor";
    cursor.setAttribute("aria-hidden", "true");
    el.setAttribute("aria-label", fullText);

    if (reduceMotion) {
      el.textContent = fullText;
      return;
    }

    setTimeout(() => {
      el.appendChild(cursor);
      const chars = fullText.split("");
      let i = 0;
      const perChar = 28;
      const typeNext = () => {
        if (i < chars.length) {
          cursor.insertAdjacentText("beforebegin", chars[i]);
          i++;
          setTimeout(typeNext, perChar);
        } else {
          setTimeout(() => cursor.remove(), 700);
        }
      };
      typeNext();
    }, delay);
  }

  // Build one timeline per section — including sections that only have
  // some of the 8 steps (e.g. the footer only has "deco" elements, the
  // FAQ only has heading + cards). Every scene, including the very
  // first one, fires only once it's actually been scrolled to — the
  // Threshold scene is handled entirely by its own dedicated doorTl
  // below (door opening + post-open welcome reveal) rather than the
  // generic 8-step engine, so nothing in it plays on load either.
  const sceneTimelines = new Map();
  document.querySelectorAll("[data-scene-anim]").forEach((scene) => {
    sceneTimelines.set(scene, buildSceneTimeline(scene));
  });

  /* ============ THRESHOLD: DOORS + POST-OPEN WELCOME ============
     One continuous scroll-scrubbed timeline, entirely driven by the
     visitor's scroll position (scrub, no autoplay):
       0%  -> ~34%  doors swing open, revealing the background
       ~34% -> ~53% a held beat — doors are open, nothing moves yet
       ~53% -> 100% the WELCOME message performs its cinematic
                     blur -> fade -> upward-settle reveal
     Nothing here uses `immediate` or plays before the user scrolls —
     on load the doors sit fully closed and the welcome copy is
     invisible, exactly as their hidden CSS states define. */
  gsap.set(".threshold__welcome", { xPercent: -50, yPercent: -46 });

  const doorTl = gsap.timeline({
    scrollTrigger: {
      trigger: "#threshold",
      start: "top top",
      end: "+=140%",
      scrub: 1,
      pin: true,
      pinSpacing: true,
    },
  });
  doorTl
    .to(".threshold__content", { opacity: 0, scale: 0.94, duration: 0.22 }, 0)
    .to(".door__leaf--left", { xPercent: -100, duration: 0.3, ease: "power2.inOut" }, 0.05)
    .to(".door__leaf--right", { xPercent: 100, duration: 0.3, ease: "power2.inOut" }, 0.05)
    .to(
      ".threshold__welcome",
      { opacity: 1, filter: "blur(0px)", duration: 0.34, ease: "power2.out" },
      0.55
    )
    .to(
      ".threshold__welcome",
      { y: "-=18", duration: 0.34, ease: "power2.out" },
      0.55
    )
    .to(
      ".threshold__welcome-rule",
      { width: 120, duration: 0.25, ease: "power2.out" },
      0.78
    );

  gsap.to(".scroll-cue", {
    opacity: 0,
    scrollTrigger: { trigger: "#threshold", start: "top top", end: "15% top", scrub: true },
  });

  /* ============ SCENE 1 — LOBBY PARTICLES ============ */
  const particlesWrap = document.querySelector("[data-particles]");
  if (particlesWrap && !reduceMotion) {
    const count = window.innerWidth < 700 ? 18 : 34;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "particle";
      p.style.left = `${Math.random() * 100}%`;
      p.style.bottom = `${Math.random() * 20}%`;
      p.style.animationDuration = `${8 + Math.random() * 10}s`;
      p.style.animationDelay = `${Math.random() * 10}s`;
      particlesWrap.appendChild(p);
    }
  }

  gsap.fromTo(
    ".lobby__shaft",
    { opacity: 0.15 },
    {
      opacity: 0.6,
      stagger: 0.15,
      scrollTrigger: { trigger: "#lobby", start: "top 70%", end: "bottom top", scrub: 1 },
    }
  );

  /* ============ SCENE 2 — RECEPTION PARALLAX ============ */
  gsap.fromTo(
    ".reception__portrait-img",
    { scale: 1.15, yPercent: -6 },
    {
      scale: 1,
      yPercent: 6,
      ease: "none",
      scrollTrigger: {
        trigger: ".scene--reception",
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    }
  );

  /* ============ SCENE 3 — ROOM CURTAIN REVEAL ============
     Previously this was a scrub(1) timeline tied directly to scroll
     position across the whole pinned range — meaning the curtains kept
     opening/closing/re-opening as long as the user scrolled anywhere
     inside that pinned range, instead of opening once and staying
     open (this was the "door doesn't stop" bug). Fixed: the section
     still pins briefly on entry, but the curtain-open sequence now
     plays through exactly once, on its own fixed timing — not tied to
     scroll position — and the pin releases itself the moment the
     sequence finishes, handing scroll back to the visitor immediately
     rather than holding it hostage for an arbitrary scroll distance. */
  const roomPinEl = document.querySelector(".room__pin");
  if (roomPinEl) {
    const curtainTl = gsap.timeline({ paused: true })
      .to(".room__curtain--left", { xPercent: -100, duration: 1.4, ease: "power2.inOut" }, 0)
      .to(".room__curtain--right", { xPercent: 100, duration: 1.4, ease: "power2.inOut" }, 0)
      .fromTo(".room__backdrop", { scale: 1.25 }, { scale: 1, duration: 1.6, ease: "power2.out" }, 0)
      .to(".room__label", { opacity: 0, yPercent: -30, duration: 0.6 }, 0.85);

    let curtainHasPlayed = false;
    const roomPinTrigger = ScrollTrigger.create({
      trigger: roomPinEl,
      start: "top top",
      end: "+=100%",
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      onEnter: () => {
        if (curtainHasPlayed) return;
        curtainHasPlayed = true;
        curtainTl.eventCallback("onComplete", () => {
          // Sequence finished playing through on its own — release the
          // pin immediately instead of waiting for the visitor to
          // scroll through the rest of the reserved "+=100%" distance.
          roomPinTrigger.kill(false);
          ScrollTrigger.refresh();
        });
        curtainTl.play(0);
      },
      onLeaveBack: () => {
        // Scrolled back above the scene entirely before it played:
        // reset so it can still play cleanly if scrolled to again.
        curtainHasPlayed = false;
        curtainTl.pause(0);
      },
    });
  }

  /* Note: room-card entrance is handled by the master scene timeline's
     STEP 7 (cards) via [data-anim="card"] — a duplicate per-card
     scrollTrigger used to live here and would double-fire against it,
     so it's been removed. */

  /* ============ SCENE 4 — BALCONY PARALLAX ============ */
  gsap.to(".balcony__cloud--1", {
    x: 60,
    scrollTrigger: { trigger: "#experiences", start: "top bottom", end: "bottom top", scrub: 1 },
  });
  gsap.to(".balcony__cloud--3", {
    x: -80,
    scrollTrigger: { trigger: "#experiences", start: "top bottom", end: "bottom top", scrub: 1 },
  });
  gsap.fromTo(
    ".balcony__fog",
    { opacity: 0.3 },
    {
      opacity: 0.8,
      scrollTrigger: { trigger: "#experiences", start: "top 60%", end: "bottom top", scrub: 1 },
    }
  );

  /* Mouse parallax on balcony scene — only attached once that scene's own
     entrance timeline has finished, so the continuous mousemove-driven
     transform never fights the one-time deco entrance animation on the
     same element ([data-anim="deco"] on .balcony__sky). */
  const balconyScene = document.querySelector(".scene--balcony");
  if (balconyScene && !reduceMotion && window.matchMedia("(hover: hover)").matches) {
    const attachBalconyParallax = () => {
      balconyScene.addEventListener("mousemove", (e) => {
        const { innerWidth, innerHeight } = window;
        const xRatio = e.clientX / innerWidth - 0.5;
        const yRatio = e.clientY / innerHeight - 0.5;
        gsap.to(".balcony__sky", { x: xRatio * -20, y: yRatio * -10, duration: 1, ease: "power2.out" });
      });
    };
    const balconySceneAnimEl = balconyScene.hasAttribute("data-scene-anim")
      ? balconyScene
      : balconyScene.closest("[data-scene-anim]");
    const balconyTl = balconySceneAnimEl ? sceneTimelines.get(balconySceneAnimEl) : null;
    if (balconyTl) {
      balconyTl.eventCallback("onComplete", attachBalconyParallax);
    } else {
      attachBalconyParallax();
    }
  }

  /* ============ SCENE 5 — POOL CANVAS RIPPLE ============ */
  const poolCanvas = document.querySelector("[data-pool-canvas]");
  if (poolCanvas) {
    initPoolRipple(poolCanvas);
  }

  function initPoolRipple(canvas) {
    const ctx = canvas.getContext("2d");
    let w, h;
    const ripples = [];

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      w = canvas.width = rect.width;
      h = canvas.height = rect.height;
    }
    resize();
    window.addEventListener("resize", resize);

    function drawBaseWater(t) {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, "#123138");
      gradient.addColorStop(1, "#07171b");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // subtle animated wave lines
      ctx.strokeStyle = "rgba(201,168,118,0.08)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const yBase = (h / 7) * (i + 1);
        for (let x = 0; x <= w; x += 20) {
          const y = yBase + Math.sin(x * 0.01 + t * 0.001 + i) * 6;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    function drawRipples() {
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.radius += 1.6;
        r.alpha -= 0.012;
        if (r.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(246,241,231,${r.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    let lastMove = 0;
    canvas.addEventListener("pointermove", (e) => {
      const now = Date.now();
      if (now - lastMove < 60) return;
      lastMove = now;
      const rect = canvas.getBoundingClientRect();
      ripples.push({ x: e.clientX - rect.left, y: e.clientY - rect.top, radius: 2, alpha: 0.5 });
      if (ripples.length > 40) ripples.shift();
    });

    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      ripples.push({ x: e.clientX - rect.left, y: e.clientY - rect.top, radius: 2, alpha: 0.8 });
    });

    let poolInView = true;
    ScrollTrigger.create({
      trigger: canvas,
      start: "top bottom",
      end: "bottom top",
      onEnter: () => (poolInView = true),
      onLeave: () => (poolInView = false),
      onEnterBack: () => (poolInView = true),
      onLeaveBack: () => (poolInView = false),
    });

    function loop(t) {
      if (poolInView) {
        drawBaseWater(t);
        drawRipples();
      }
      requestAnimationFrame(loop);
    }
    if (!reduceMotion) requestAnimationFrame(loop);
    else drawBaseWater(0);
  }

  /* ============ SCENE 7 — SPA AMBIENT RIPPLE ============
     A slow, self-playing water-ring animation — no interaction required —
     that gives the stone-and-water spa scene a quiet sense of life. */
  const spaCanvas = document.querySelector("[data-spa-canvas]");
  if (spaCanvas) {
    initSpaRipple(spaCanvas);
  }

  function initSpaRipple(canvas) {
    const ctx = canvas.getContext("2d");
    let w, h;
    let rings = [];
    let lastSpawn = 0;

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      w = canvas.width = rect.width;
      h = canvas.height = rect.height;
    }
    resize();
    window.addEventListener("resize", resize);

    function spawnRing(t) {
      rings.push({
        x: w * (0.25 + Math.random() * 0.5),
        y: h * (0.55 + Math.random() * 0.35),
        radius: 2,
        alpha: 0.35,
        born: t,
      });
      if (rings.length > 6) rings.shift();
    }

    let spaInView = true;
    ScrollTrigger.create({
      trigger: canvas,
      start: "top bottom",
      end: "bottom top",
      onEnter: () => (spaInView = true),
      onLeave: () => (spaInView = false),
      onEnterBack: () => (spaInView = true),
      onLeaveBack: () => (spaInView = false),
    });

    function draw(t) {
      if (spaInView) {
        ctx.clearRect(0, 0, w, h);
        if (t - lastSpawn > 2600 + Math.random() * 1400) {
          spawnRing(t);
          lastSpawn = t;
        }
        rings = rings.filter((r) => r.alpha > 0);
        rings.forEach((r) => {
          r.radius += 0.35;
          r.alpha -= 0.0022;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(201,168,118,${Math.max(r.alpha, 0)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      }
      requestAnimationFrame(draw);
    }

    if (!reduceMotion) requestAnimationFrame(draw);
  }

  /* ============ SCENE 9 — NIGHT STARS ============ */
  const starsWrap = document.querySelector("[data-stars]");
  if (starsWrap) {
    const count = window.innerWidth < 700 ? 60 : 120;
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      s.className = "star";
      s.style.left = `${Math.random() * 100}%`;
      s.style.top = `${Math.random() * 70}%`;
      s.style.animationDelay = `${Math.random() * 3}s`;
      s.style.animationDuration = `${2 + Math.random() * 3}s`;
      starsWrap.appendChild(s);
    }
  }

  /* ============ TESTIMONIALS HORIZONTAL SCRUB ============ */
  const track = document.querySelector("[data-testimonial-track]");
  if (track) {
    const scrollAmount = () => track.scrollWidth - window.innerWidth + 200;
    gsap.to(track, {
      x: () => -scrollAmount(),
      ease: "none",
      scrollTrigger: {
        trigger: ".scene--testimonials",
        start: "top top",
        end: () => `+=${scrollAmount()}`,
        scrub: 1,
        pin: true,
        invalidateOnRefresh: true,
      },
    });
  }

  /* ============ LUXURY MEDIA COMPONENT (video w/ image fallback) ============ */
  initLuxuryMedia();

  function initLuxuryMedia() {
    document.querySelectorAll("[data-luxury-media]").forEach((wrap) => {
      const videoSrc = (wrap.dataset.videoSrc || "").trim();
      const posterSrc = (wrap.dataset.poster || "").trim();
      const videoEl = wrap.querySelector("[data-luxury-media-video]");
      const imgEl = wrap.querySelector("[data-luxury-media-img]");

      function showImageFallback() {
        if (videoEl) {
          videoEl.pause();
          videoEl.removeAttribute("src");
          videoEl.style.display = "none";
        }
        if (imgEl) {
          if (posterSrc) {
            imgEl.style.backgroundImage = `url("${posterSrc}")`;
          }
          // If there's no poster either, [data-luxury-media-img] simply
          // stays empty and the .scene--spa CSS background (--img-spa)
          // already sitting behind this component shows through as the
          // final fallback layer — no extra code needed for that case.
          wrap.classList.add("is-ready");
        }
      }

      // No video source provided at all: skip straight to the image
      // fallback, no need to touch the <video> element.
      if (!videoSrc) {
        showImageFallback();
        return;
      }

      if (!videoEl) {
        showImageFallback();
        return;
      }

      // Respect reduced-motion and save mobile bandwidth: still show the
      // fallback image rather than autoplaying video.
      if (reduceMotion) {
        showImageFallback();
        return;
      }

      videoEl.setAttribute("src", videoSrc);
      videoEl.addEventListener(
        "loadeddata",
        () => {
          videoEl.style.display = "";
          videoEl.play().catch(() => showImageFallback());
          wrap.classList.add("is-ready");
        },
        { once: true }
      );
      videoEl.addEventListener("error", showImageFallback, { once: true });

      // Only start loading the video once the component is actually
      // near the viewport, and pause it once scrolled far away — keeps
      // it from eating bandwidth/CPU on a scene the visitor hasn't
      // reached yet or has already passed (see performance section).
    ScrollTrigger.create({
        trigger: wrap,
        start: "top bottom",
        end: "bottom top",
        onEnter: () => {
          videoEl.load();
          videoEl.play().catch(() => {});
        },
        onLeave: () => videoEl.pause(),
        onEnterBack: () => videoEl.play().catch(() => {}),
        onLeaveBack: () => videoEl.pause(),
      });
    });
  }

  /* ============ ROOM CARD IMAGE LIGHTBOX ============ */
  initRoomLightbox();

  function initRoomLightbox() {
    const triggers = document.querySelectorAll("[data-room-frame]");
    const lightbox = document.querySelector("[data-room-lightbox]");
    if (!triggers.length || !lightbox) return;

    const imgEl = lightbox.querySelector("[data-room-lightbox-img]");
    const captionEl = lightbox.querySelector("[data-room-lightbox-caption]");
    const closeBtn = lightbox.querySelector("[data-room-lightbox-close]");

    function open(trigger) {
      let bg = getComputedStyle(trigger).backgroundImage;
      if (!bg || bg === "none") {
        const fallbackSrc = trigger.dataset.lazySrc;
        if (fallbackSrc) bg = `url("${fallbackSrc}")`;
      }
      imgEl.style.backgroundImage = bg;
      captionEl.textContent = trigger.dataset.caption || "";
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      if (lenis) lenis.stop();
    }
    function close() {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lenis) lenis.start();
    }

    triggers.forEach((t) => t.addEventListener("click", () => open(t)));
    closeBtn.addEventListener("click", close);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && lightbox.classList.contains("is-open")) close();
    });
  }

  /* ============ GALLERY GRID: lightbox wiring ============ */
  initGalleryLightbox();

  function initGalleryLightbox() {
    const frames = gsap.utils.toArray(".reel__frame");
    if (!frames.length) return;

    // Entrance animation for these frames is handled by the gallery
    // section's master scene timeline (STEP 7 — cards), so it isn't
    // duplicated here — this function only wires up the lightbox.

    // Lightbox
    const lightbox = document.querySelector("[data-lightbox]");
    const lightboxImg = document.querySelector("[data-lightbox-img]");
    const lightboxCaption = document.querySelector("[data-lightbox-caption]");
    const closeBtn = document.querySelector("[data-lightbox-close]");
    const prevBtn = document.querySelector("[data-lightbox-prev]");
    const nextBtn = document.querySelector("[data-lightbox-next]");
    let currentIndex = 0;

    function extractUrl(styleValue) {
      const match = /url\((['"]?)(.*?)\1\)/.exec(styleValue);
      return match ? match[2] : "";
    }

    function openLightbox(index) {
      currentIndex = (index + frames.length) % frames.length;
      const frame = frames[currentIndex];
      const url =
        extractUrl(frame.style.getPropertyValue("--img")) || frame.dataset.lazySrc || "";
      lightboxImg.src = url;
      lightboxImg.alt = frame.dataset.caption || "";
      lightboxCaption.textContent = frame.dataset.caption || "";
      frames.forEach((f) => f.classList.remove("is-active"));
      frame.classList.add("is-active");
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      if (lenis) lenis.stop();
    }

    function closeLightbox() {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lenis) lenis.start();
    }

    frames.forEach((frame, i) => {
      frame.addEventListener("click", () => openLightbox(i));
    });
    closeBtn.addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    prevBtn.addEventListener("click", () => openLightbox(currentIndex - 1));
    nextBtn.addEventListener("click", () => openLightbox(currentIndex + 1));
    document.addEventListener("keydown", (e) => {
      if (!lightbox.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") openLightbox(currentIndex - 1);
      if (e.key === "ArrowRight") openLightbox(currentIndex + 1);
    });
  }

  /* Magnetic button effect on booking submit + nav CTA */
  document.querySelectorAll(".booking__submit, .nav__cta").forEach((btn) => {
    if (reduceMotion || !window.matchMedia("(hover: hover)").matches) return;
    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      gsap.to(btn, { x: x * 0.25, y: y * 0.4, duration: 0.4, ease: "power2.out" });
    });
    btn.addEventListener("mouseleave", () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.5, ease: "elastic.out(1, 0.4)" });
    });
  });

  /* ============ BOOKING → WHATSAPP HANDOFF ============
     Builds a pre-filled WhatsApp message from the selected dates, guests,
     and room, then opens WhatsApp (app on mobile, web.whatsapp.com on
     desktop) with that message ready to send. Replace WHATSAPP_NUMBER
     with the hotel's real WhatsApp number in international format
     (no +, no spaces, e.g. "391234567890"). */
  const WHATSAPP_NUMBER = "391234567890";

  const whatsappSubmit = document.querySelector("[data-whatsapp-submit]");
  if (whatsappSubmit) {
    whatsappSubmit.addEventListener("click", () => {
      const checkin = document.getElementById("checkin")?.value;
      const checkout = document.getElementById("checkout")?.value;
      const guests = document.getElementById("guests")?.value || "";
      const room = document.getElementById("room")?.value || "";

      function formatDate(value) {
        if (!value) return "flexible dates";
        const d = new Date(value + "T00:00:00");
        if (Number.isNaN(d.getTime())) return value;
        return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      }

      const lines = [
        `Hello Alma, I'd like to check availability.`,
        `Room: ${room}`,
        `Arrival: ${formatDate(checkin)}`,
        `Departure: ${formatDate(checkout)}`,
        `Guests: ${guests}`,
      ];
      const message = encodeURIComponent(lines.join("\n"));

      whatsappSubmit.setAttribute("data-loading", "true");
      setTimeout(() => {
        whatsappSubmit.removeAttribute("data-loading");
      }, 1400);

      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`, "_blank", "noopener");
    });
  }

  ScrollTrigger.refresh();
})();
/* ============ GALLERY REEL — 100% SCROLL DRIVEN ============
   Time-based CSS animation ki jagah, ab reel ka movement seedha
   page scroll progress se linked hai (Lenis + ScrollTrigger).
   Top row left→right, bottom row right→left, poore page ke
   scroll ke sath sync. */
(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ltrTrack = document.querySelector(".gallery__row--ltr .gallery__row-track");
  const rtlTrack = document.querySelector(".gallery__row--rtl .gallery__row-track");
  if (!ltrTrack || !rtlTrack || reduceMotion || !window.gsap || !window.ScrollTrigger) return;

  function updateReel(self) {
    const half = ltrTrack.scrollWidth / 2;
    // 4 = poore page scroll me reel kitni baar loop kare, speed adjust karne ke liye ye number badlo/ghataao
    const shift = (self.progress * half * 4) % half;

    gsap.set(ltrTrack, { x: -half + shift }); // left -> right
    gsap.set(rtlTrack, { x: -shift });        // right -> left
  }

  ScrollTrigger.create({
    trigger: document.documentElement,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => updateReel(self),
    onRefresh: (self) => updateReel(self),
  });
})();
/* ============ CUSTOM LOCAL BACKGROUND UPLOAD (Balcony & Pool) ============ */
(function () {
  document.querySelectorAll("[data-bg-upload]").forEach((input) => {
    const scene = input.closest(".scene");
    if (!scene) return;

    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) return; // koi file select nahi ki -> purana bg jaisa hai waisa hi rahega

      const url = URL.createObjectURL(file);
      scene.style.backgroundImage = `url("${url}")`;
      scene.style.backgroundSize = "cover";
      scene.style.backgroundPosition = "center";
      scene.classList.add("has-custom-bg");
    });
  });
})();