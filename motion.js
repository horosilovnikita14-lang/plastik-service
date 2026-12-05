(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const banner = document.querySelector('.panorama-window');
    if (banner) {
      gsap.from(banner, {
        opacity: 0, y: 26, duration: .64, ease: 'power2.out',
        scrollTrigger: {trigger: banner, start: 'top 96%', once: true}
      });
    }
  });
})();
document.body.classList.add('loaded');
