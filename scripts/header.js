// Site header: a fixed-height art-deco bar pinned to the top of the page.
// Dropdowns float over the page (they never push content), and below 1100px
// the nav becomes a drawer that slides in from the right.

// Bump when styles/header.css changes, so browsers don't serve a stale copy.
const HEADER_CSS_VERSION = "2026-10-22c";

(function loadHeaderStyles() {
  if (document.querySelector('link[data-deco-header]')) return;

  const fonts = document.createElement("link");
  fonts.rel = "stylesheet";
  fonts.href = "https://fonts.googleapis.com/css2?family=Limelight&family=Josefin+Sans:wght@600;700&display=swap";
  document.head.appendChild(fonts);

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "styles/header.css?v=" + HEADER_CSS_VERSION;
  css.dataset.decoHeader = "";
  document.head.appendChild(css);
})();

// Start the download now; don't wait for DOMContentLoaded, which only fires
// after every other deferred script on the page has loaded and run.
const headerHtml = fetch("components/header.html").then(res => res.text());

whenDomReady(() => {
  const placeholder = document.getElementById("header-placeholder");
  if (!placeholder) return;

  headerHtml
    .then(html => {
      placeholder.innerHTML = html;

      const title = document.body.dataset.pageTitle;
      if (title) {
        const titleEl = placeholder.querySelector(".header-title");
        if (titleEl) titleEl.textContent = title;
      }

      wireHeader(placeholder.querySelector(".deco-bar"));
    });
});

function whenDomReady(fn) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
  else fn();
}

function wireHeader(bar) {
  if (!bar) return;
  const menus = [...bar.querySelectorAll(".deco-menu")];
  const burger = bar.querySelector(".deco-burger");
  const drawerQuery = window.matchMedia("(max-width: 1100px)");

  // Mark the current page, and the tab it lives under.
  const here = location.pathname.split("/").pop() || "index.html";
  bar.querySelectorAll(".deco-nav a").forEach(a => {
    if (a.getAttribute("href") === here) {
      a.setAttribute("aria-current", "page");
      a.closest(".deco-menu")?.classList.add("is-current");
    }
  });

  const closeMenus = except => menus.forEach(m => { if (m !== except) m.open = false; });

  // Only one dropdown open at a time on the bar.
  menus.forEach(menu => {
    menu.addEventListener("toggle", () => {
      if (menu.open && !drawerQuery.matches) closeMenus(menu);
    });
    // Menu-bar behaviour: once one is open, hovering another switches to it.
    menu.querySelector("summary").addEventListener("mouseenter", () => {
      if (drawerQuery.matches) return;
      if (menus.some(m => m.open && m !== menu)) {
        closeMenus(menu);
        menu.open = true;
      }
    });
  });

  const setDrawer = open => {
    bar.classList.toggle("is-drawer-open", open);
    document.body.classList.toggle("deco-drawer-lock", open);
    burger.setAttribute("aria-expanded", String(open));
  };

  burger.addEventListener("click", () => setDrawer(!bar.classList.contains("is-drawer-open")));
  bar.querySelector(".deco-close").addEventListener("click", () => setDrawer(false));
  bar.querySelector(".deco-scrim").addEventListener("click", () => setDrawer(false));

  document.addEventListener("click", e => {
    if (!drawerQuery.matches && !bar.contains(e.target)) closeMenus();
  });

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    closeMenus();
    setDrawer(false);
  });

  drawerQuery.addEventListener("change", () => { closeMenus(); setDrawer(false); });

  wireRailButton(bar);
}

// Phones: the sidebar rail is tucked off-screen (styles/header.css); this
// header button slides it in and out. Desktop never shows the button.
function wireRailButton(bar) {
  const btn = bar.querySelector(".deco-railbtn");
  if (!btn) return;
  if (!document.getElementById("sidebar-placeholder")) { btn.remove(); return; }

  const setRail = open => {
    document.body.classList.toggle("rail-open", open);
    btn.setAttribute("aria-expanded", String(open));
  };

  btn.addEventListener("click", e => {
    e.stopPropagation();
    setRail(!document.body.classList.contains("rail-open"));
  });

  // a tap anywhere else on the page puts it away again
  document.addEventListener("click", e => {
    if (!document.body.classList.contains("rail-open")) return;
    if (e.target.closest("#sidebar-strip, #sidebar")) return;
    setRail(false);
  });

  document.addEventListener("keydown", e => { if (e.key === "Escape") setRail(false); });
}
