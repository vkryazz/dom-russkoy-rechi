/* Лента логотипов: едет сама, ускоряется от прокрутки, плавно останавливается под курсором. */
(() => {
  const ribbon = document.querySelector('.ribbon');
  if (!ribbon || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const copy = ribbon.firstElementChild.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('img').forEach((img) => { img.alt = ''; });
  ribbon.append(copy);
  ribbon.classList.add('is-running');
  if (!window.gsap) return;

  const runs = [...ribbon.children].flatMap((set) => set.getAnimations());
  const speed = { base: 1, boost: 0 };
  const apply = () => runs.forEach((run) => { run.playbackRate = speed.base + speed.boost; });

  ribbon.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') gsap.to(speed, { base: 0, duration: .7, ease: 'power2.out', onUpdate: apply });
  });
  ribbon.addEventListener('pointerleave', () => gsap.to(speed, { base: 1, duration: .9, ease: 'power2.out', onUpdate: apply }));

  let last = scrollY, time = performance.now(), visible = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    ribbon.getAnimations({ subtree: true }).forEach((run) => (visible ? run.play() : run.pause()));
  }).observe(ribbon);

  addEventListener('scroll', () => {
    const now = performance.now(), v = Math.abs(scrollY - last) / Math.max(now - time, 8);
    last = scrollY; time = now;
    if (!visible) return;
    speed.boost = Math.max(speed.boost, Math.min(v * 1.6, 5));
    apply();
    gsap.to(speed, { boost: 0, duration: 1.4, ease: 'power2.out', overwrite: 'auto', onUpdate: apply });
  }, { passive: true });
})();
