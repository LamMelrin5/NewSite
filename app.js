(() => {
  const header = document.querySelector('header');
  const nav = document.querySelector('.nav');
  const toggle = document.querySelector('.mobile-toggle');
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', nav.classList.contains('open') ? 'true' : 'false');
  });

  // Close menu on navigation
  document.querySelectorAll('.navlinks a').forEach(a => {
    a.addEventListener('click', () => nav.classList.remove('open'));
  });

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!nav.contains(e.target) && nav.classList.contains('open')) nav.classList.remove('open');
  });


  // Parallax banners (lightweight, no libraries)
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) {
    const banners = Array.from(document.querySelectorAll('[data-parallax]'));
    if (banners.length) {
      let ticking = false;

      const updateParallax = () => {
        ticking = false;
        const vh = window.innerHeight || 800;

        for (const el of banners) {
          const media = el.querySelector('.banner-media');
          if (!media) continue;

          const rect = el.getBoundingClientRect();
          const progress = (vh - rect.top) / (vh + rect.height); // ~0..1
          const clamped = Math.max(0, Math.min(1, progress));
          const shift = (clamped - 0.5) * 60; // px
          media.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
        }
      };

      const requestTick = () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateParallax);
        }
      };

      window.addEventListener('scroll', requestTick, { passive: true });
      window.addEventListener('resize', requestTick);
      requestTick();
    }
  }

})();