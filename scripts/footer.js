// Download starts now, not at DOMContentLoaded (see header.js).
const footerHtml = fetch("components/footer.html").then(res => res.text());

const insertFooter = () => {
  footerHtml
    .then(html => {
      const target = document.getElementById("footer-placeholder");
      if (!target) return;
      target.innerHTML = html;
      const yearEl = document.getElementById("footer-year");
      if (yearEl) yearEl.textContent = new Date().getFullYear();
    });
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", insertFooter);
else insertFooter();
