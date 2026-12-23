/* Направления: на наведение гравюра отвечает своим движением: бубен звенит, заяц прыгает, колесо поворачивается, голова кивает.
   Если в разметке есть .courses__strings, края карточек продолжаются струнами (варианты olive и beige). */
(() => {
  const section = document.querySelector('.courses');
  if (!section) return;
  const svg = section.querySelector('.courses__strings');
  const cards = [...section.querySelectorAll('.course')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = matchMedia('(min-width: 1101px)');
  const NS = 'http://www.w3.org/2000/svg';

  let height = 0;
  const strings = !svg ? [] : cards.flatMap((card) => ['left', 'right'].map((side) => {
    const path = svg.appendChild(document.createElementNS(NS, 'path'));
    return { path, card, side, x: 0, swing: 0, drawn: 1 };
  }));
  const paint = (s) => {
    const end = height * s.drawn;
    s.path.setAttribute('d', `M${s.x} 0Q${s.x + s.swing * 2} ${end / 2} ${s.x} ${end}`);
  };
  const measure = () => {
    svg.style.display = wide.matches ? '' : 'none';
    const box = section.getBoundingClientRect();
    height = box.height;
    strings.forEach((s) => {
      const r = s.card.getBoundingClientRect();
      s.x = Math.round(r[s.side] - box.left) + (s.side === 'left' ? .5 : -.5);
      paint(s);
    });
  };
  if (svg) { new ResizeObserver(measure).observe(section); measure(); }
  if (calm || !window.gsap) return;

  const pluck = (s, force) => {
    gsap.killTweensOf(s, 'swing');
    gsap.fromTo(s, { swing: force }, { swing: 0, duration: 1.5, ease: 'elastic.out(1.1, .09)', onUpdate: paint, onUpdateParams: [s] });
  };

  const moves = {
    tambourine: { keyframes: { rotation: [0, -9, 8, -6, 4, -2, 0] }, duration: .9, ease: 'none' },
    hare: { keyframes: { x: [0, -14, -4, 0], y: [0, -14, 2, 0], rotation: [0, 5, -3, 0] }, duration: .8, ease: 'none' },
    wheel: { keyframes: { rotation: [0, 32, -4, 0] }, duration: 1.4, ease: 'none' },
    head: { keyframes: { rotation: [0, -7, 2, 0], y: [0, 4, 0, 0] }, duration: 1.1, ease: 'none' },
  };
  cards.forEach((card, i) => {
    const art = card.querySelector('.course__art');
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (svg) { pluck(strings[i * 2], -10); pluck(strings[i * 2 + 1], 10); }
      if (!gsap.isTweening(art)) gsap.to(art, moves[art.dataset.move]);
    });
  });

  /* Появление: струны натягиваются сверху вниз, карточки раскрываются по очереди */
  const arts = cards.map((card) => card.querySelector('.course__art'));
  gsap.set(cards, { clipPath: 'inset(0 0 100% 0)' });
  gsap.set(arts, { scale: .8, opacity: 0 });
  strings.forEach((s) => { s.drawn = 0; paint(s); });
  const show = (card) => {
    const i = cards.indexOf(card), at = wide.matches ? i * .12 : 0;
    gsap.to(card, { clipPath: 'inset(0 0 0% 0)', duration: 1, delay: at + .15, ease: 'power3.inOut', clearProps: 'clipPath' });
    gsap.to(arts[i], { scale: 1, opacity: 1, duration: .9, delay: at + .6, ease: 'power3.out' });
    if (svg) [0, 1].forEach((k) => {
      const s = strings[i * 2 + k];
      gsap.to(s, { drawn: 1, duration: 1.1, delay: at, ease: 'power2.inOut', onUpdate: paint, onUpdateParams: [s], onComplete: pluck, onCompleteParams: [s, k ? 6 : -6] });
    });
  };
  const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    seen.unobserve(entry.target);
    show(entry.target.firstElementChild);
  }), { threshold: .15 });
  cards.forEach((card) => seen.observe(card.parentElement));
})();
