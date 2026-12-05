// Map each word's position in the text to the same scroll interval as the CSN letter reveal.
(() => {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set();
  const lengths = new Map();
  let frame = 0;
  const selector = '.hero-content h1, .hero-content p, .product-banner-copy h2, .product-banner-copy p, .mosaic-heading h2, .mosaic-copy h3, .mosaic-copy p, #compare-title, .model-description h3, .model-description p';
  function prepare(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let offset = 0;
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      for (const part of node.data.split(/(\s+)/u)) {
        if (!part.trim()) { fragment.append(part); continue; }
        const word = document.createElement('span');
        word.className = 'read-word';
        word.style.setProperty('--start', offset);
        word.style.setProperty('--length', part.length);
        word.textContent = part;
        offset += part.length;
        fragment.append(word);
      }
      node.replaceWith(fragment);
    }
    lengths.set(el,offset);
  }
  function draw() {
    frame = 0;
    const h = document.documentElement.clientHeight;
    const bottomRatio = innerWidth <= 700 ? .72 : .48;
    for (const el of active) {
      const box = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (.9*h-box.top) / (box.height + (.9-bottomRatio)*h)));
      el.style.setProperty('--read', (lengths.get(el) * p).toFixed(2));
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
  const visible = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) active.add(target);
      else active.delete(target);
    }
    schedule();
  }, {rootMargin:'15% 0px'});
  const elements = [...document.querySelectorAll(selector)];
  for (const el of elements) {
    prepare(el);
    visible.observe(el);
  }
  // The comparison selects a model by replacing these text nodes.
  const updates = new MutationObserver(records => {
    for (const el of new Set(records.map(r => r.target))) {
      if (!el.querySelector('.read-word')) prepare(el);
    }
    schedule();
  });
  document.querySelectorAll('.model-description h3, .model-description p').forEach(el => updates.observe(el,{childList:true}));
  document.fonts.ready.then(schedule);
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('resize', schedule);
  preference.addEventListener('change', schedule);
})();