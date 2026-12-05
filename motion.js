const page = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const desktop = window.matchMedia('(min-width: 801px)');
const heroPhoto = document.querySelector('.hero-photo');
const heroImage = heroPhoto.querySelector('.hero-image');

const projection = page.classList.contains('plastic')
  ? {
    side: 'left',
    anchor: 191,
    bleed: 48,
    outline: [[194,20],[204,14],[234,26],[445,180],[450,706],[237,812],[192,829],[189,814]]
  }
  : {
    side: 'right',
    anchor: 1446,
    bleed: 33,
    outline: [[1180,974],[1447,1048],[1447,1085],[1180,1032]]
  };

function fitHeroPhoto() {
  const width = heroPhoto.clientWidth;
  const height = heroPhoto.clientHeight;
  const imageWidth = heroImage.naturalWidth;
  const imageHeight = heroImage.naturalHeight;
  if (!width || !height || !imageWidth) return;

  if (!desktop.matches) {
    heroPhoto.removeAttribute('style');
    heroPhoto.classList.remove('has-edge');
    return;
  }

  const bleed = Math.min(projection.bleed, width * .074);
  const isLeft = projection.side === 'left';
  const visibleSourceWidth = isLeft ? imageWidth - projection.anchor : projection.anchor;
  const scale = Math.max(height / imageHeight, (width + bleed) / visibleSourceWidth);
  const imageX = isLeft ? -bleed - projection.anchor * scale : width + bleed - projection.anchor * scale;
  const imageY = (height - imageHeight * scale) * .5;

  heroPhoto.style.setProperty('--img-w', imageWidth * scale + 'px');
  heroPhoto.style.setProperty('--img-h', imageHeight * scale + 'px');
  heroPhoto.style.setProperty('--img-x', imageX + 'px');
  heroPhoto.style.setProperty('--img-y', imageY + 'px');

  const polygon = projection.outline.map(([x, y]) => (x * scale) + 'px ' + (y * scale) + 'px');
  heroPhoto.style.setProperty('--edge-path', 'polygon(' + polygon.join(', ') + ')');
  heroPhoto.classList.add('has-edge');
}

if (typeof ResizeObserver === 'function') new ResizeObserver(fitHeroPhoto).observe(heroPhoto);
heroImage.addEventListener('load', fitHeroPhoto);
desktop.addEventListener('change', fitHeroPhoto);
if (heroImage.complete) fitHeroPhoto();

// Homepage entrance from the CSN banner and service heading.
if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    document.querySelectorAll('[data-csn-reveal]').forEach(el => {
      gsap.fromTo(el, {autoAlpha: 0}, {
        autoAlpha: 1, duration: .8, ease: 'power2.out',
        clearProps: 'opacity,visibility,transform',
        scrollTrigger: {trigger: el, start: 'top 92%', once: true}
      });
    });
  });
}
document.body.classList.add('loaded');
