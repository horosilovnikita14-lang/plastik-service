const siteNavigation = document.querySelector('.site-navigation');

if (siteNavigation) {
  const disclosures = [...siteNavigation.querySelectorAll('.site-navigation-dropdown, .site-navigation-menu')];

  function closeOutsideDisclosures(event) {
    disclosures.forEach(details => {
      if (details.open && !details.contains(event.target)) details.open = false;
    });
  }

  disclosures.forEach(details => {
    details.addEventListener('click', event => {
      if (event.target.closest('a,button')) details.open = false;
    });
  });
  document.addEventListener('pointerdown', closeOutsideDisclosures);
  document.addEventListener('focusin', closeOutsideDisclosures);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const active = disclosures.find(details => details.open);
    if (!active) return;
    event.preventDefault();
    active.open = false;
    active.querySelector('summary').focus({preventScroll: true});
  });
  window.matchMedia('(max-width: 1100px)').addEventListener('change', () => {
    disclosures.forEach(details => { details.open = false; });
  });

  const updateCompactState = () => siteNavigation.toggleAttribute('data-compact', window.scrollY > 96);
  window.addEventListener('scroll', updateCompactState, {passive: true});
  updateCompactState();
}
