/* How To Play (reference.html): mark the section being read in the contents list. */
(function () {
    const links = [...document.querySelectorAll('#ref-toc a[href^="#"]')];
    const blocks = links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
    if (!blocks.length || !('IntersectionObserver' in window)) return;

    const setActive = id => links.forEach(a => a.classList.toggle('active', a.hash === '#' + id));

    /* A section counts as "being read" once its top passes the upper third of the screen. */
    const seen = new Set();
    const io = new IntersectionObserver(entries => {
        entries.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
        const first = blocks.find(b => seen.has(b));
        if (first) setActive(first.id);
    }, { rootMargin: '0px 0px -66% 0px' });

    blocks.forEach(b => io.observe(b));
})();
