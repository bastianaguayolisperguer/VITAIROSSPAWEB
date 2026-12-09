(() => {
  "use strict";

  document.documentElement.classList.remove("no-js");

  const header = document.querySelector("#siteHeader");
  const menuButton = document.querySelector("#menuButton");
  const mobileMenu = document.querySelector("#mobileMenu");
  const progress = document.querySelector("#readingProgress");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const backgroundRegions = [document.querySelector("main"), document.querySelector("footer")].filter(Boolean);
  let menuReturnFocus = null;

  const focusableMenuItems = () =>
    mobileMenu
      ? [...mobileMenu.querySelectorAll("a[href], button:not([disabled])")]
      : [];

  const closeMenu = ({ restoreFocus = false } = {}) => {
    if (!menuButton || !mobileMenu) return;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Abrir menú");
    mobileMenu.hidden = true;
    document.body.classList.remove("menu-open");
    backgroundRegions.forEach((region) => { region.inert = false; });
    if (restoreFocus && menuReturnFocus instanceof HTMLElement) {
      menuReturnFocus.focus();
    }
  };

  const openMenu = () => {
    if (!menuButton || !mobileMenu) return;
    menuReturnFocus = document.activeElement;
    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Cerrar menú");
    mobileMenu.hidden = false;
    document.body.classList.add("menu-open");
    backgroundRegions.forEach((region) => { region.inert = true; });
    focusableMenuItems()[0]?.focus();
  };

  menuButton?.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    if (isOpen) closeMenu({ restoreFocus: true });
    else openMenu();
  });

  mobileMenu?.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (!mobileMenu || mobileMenu.hidden) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu({ restoreFocus: true });
      return;
    }

    if (event.key !== "Tab") return;
    const items = focusableMenuItems();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const updateViewportState = () => {
    const y = window.scrollY;
    header?.classList.toggle("is-scrolled", y > 24);

    if (progress) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, y / scrollable)) : 0;
      progress.style.width = `${(ratio * 100).toFixed(2)}%`;
    }
  };

  let frameRequested = false;
  const requestViewportUpdate = () => {
    if (frameRequested) return;
    frameRequested = true;
    window.requestAnimationFrame(() => {
      updateViewportState();
      frameRequested = false;
    });
  };

  window.addEventListener("scroll", requestViewportUpdate, { passive: true });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 980) closeMenu();
    requestViewportUpdate();
  });
  updateViewportState();

  const revealItems = [...document.querySelectorAll("[data-reveal]")];
  const revealAll = () => revealItems.forEach((item) => item.classList.add("is-visible"));

  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    revealAll();
  } else {
    const observer = new IntersectionObserver(
      (entries, activeObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          activeObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8%", threshold: 0.08 }
    );
    revealItems.forEach((item) => observer.observe(item));
  }

  reduceMotion.addEventListener?.("change", (event) => {
    if (event.matches) revealAll();
  });
})();
