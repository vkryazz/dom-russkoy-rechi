/* Афиша: линии ведут себя как струны. Курсор оттягивает только ту линию, которой касается, и только в этом месте. */
(() => {
  const list = document.querySelector('.events__list');
  if (!list) return;

  /* Раскрытие строк. Без скрипта всё открыто; со скриптом открыта первая строка */
  list.classList.add('is-ready');
  [...list.querySelectorAll('.event')].forEach((row, i) => {
    const toggle = row.querySelector('.event__toggle');
    const set = (open) => { row.classList.toggle('is-closed', !open); toggle.setAttribute('aria-expanded', open); };
    set(i === 0);
    row.querySelector('.event__head').addEventListener('click', (e) => {
      if (!e.target.closest('a')) set(row.classList.contains('is-closed'));
    });
  });

  if (!window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const NS = 'http://www.w3.org/2000/svg';
  const rows = [...list.querySelectorAll('.event')];
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'events__lines');
  svg.setAttribute('aria-hidden', 'true');
  /* внутри <ul> допустимы только <li> */
  const holder = document.createElement('li');
  holder.setAttribute('role', 'presentation');
  holder.append(svg);
  list.prepend(holder);

  let width = 0;
  const lines = [...rows, null].map(() => ({ path: svg.appendChild(document.createElementNS(NS, 'path')), y: 0, x: 0, bend: 0, held: false, drawn: 0 }));

  /* bend: насколько линия отведена в точке x. Рябь видна рядом с курсором, дальше линия ровная */
  const paint = (l) => {
    const end = width * l.drawn;
    if (Math.abs(l.bend) < .05) { l.path.setAttribute('d', `M0 ${l.y}H${end}`); return; }
    const from = Math.max(0, l.x - 260), to = Math.min(end, l.x + 260);
    let d = `M0 ${l.y}H${from}`;
    for (let x = from; x <= to; x += 4) {
      const far = x - l.x;
      d += `L${x.toFixed(1)} ${(l.y + l.bend * Math.exp(-((far / 95) ** 2)) * Math.cos(far * .05)).toFixed(2)}`;
    }
    l.path.setAttribute('d', `${d}L${to} ${l.y}H${end}`);
  };
  const REACH = 26, PULL = 15;
  const redraw = (l) => ({ onUpdate: paint, onUpdateParams: [l], overwrite: true });
  const release = (l) => {
    l.held = false;
    gsap.to(l, { bend: 0, duration: 1.5, ease: 'elastic.out(1.1, .18)', ...redraw(l) });
  };
  const measure = () => {
    const box = list.getBoundingClientRect();
    width = box.width;
    lines.forEach((l, i) => {
      l.y = (i < rows.length ? Math.round(rows[i].getBoundingClientRect().top - box.top) : Math.round(box.height) - 1) + .5;
      paint(l);
    });
  };
  list.classList.add('has-lines');
  new ResizeObserver(measure).observe(list);
  measure();

  const area = list.closest('.events');
  let lastY = null;
  area.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const box = list.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    lines.forEach((l) => {
      if (l.drawn < 1) return;
      const gap = y - l.y, crossed = lastY !== null && (lastY - l.y) * gap < 0;
      if (Math.abs(gap) < REACH) {
        /* Чем ближе курсор, тем сильнее натяжение; линия плавно идёт за ним */
        l.held = true;
        l.x = x;
        gsap.to(l, { bend: Math.sign(gap || 1) * PULL * (1 - Math.abs(gap) / REACH * .6), duration: .25, ease: 'power2.out', ...redraw(l) });
      } else if (l.held) {
        release(l);
      } else if (crossed) {
        /* Быстрый взмах через линию: щипок */
        l.x = x; l.bend = Math.sign(gap) * PULL;
        release(l);
      }
    });
    lastY = y;
  });
  area.addEventListener('pointerleave', () => { lastY = null; lines.forEach((l) => l.held && release(l)); });

  /* Появление: линия проводится слева направо, дата поднимается из-за неё, остальное проявляется следом */
  const parts = (row) => row.querySelectorAll('.event__time, .event__about, .event__buy, .event__toggle, .event__inner');
  rows.forEach((row) => {
    gsap.set(row.querySelectorAll('.event__mask > span'), { yPercent: 125 });
    gsap.set(parts(row), { opacity: 0, y: 16 });
  });
  const draw = (l) => gsap.to(l, { drawn: 1, duration: 1.2, ease: 'power3.inOut', onUpdate: paint, onUpdateParams: [l] });
  const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    seen.unobserve(target);
    const i = rows.indexOf(target);
    draw(lines[i]);
    if (i === rows.length - 1) draw(lines[i + 1]);
    gsap.to(target.querySelectorAll('.event__mask > span'), { yPercent: 0, duration: 1.1, delay: .25, stagger: .1, ease: 'power4.out' });
    gsap.to(parts(target), { opacity: 1, y: 0, duration: .9, delay: .4, stagger: .08, ease: 'power3.out', clearProps: 'transform,opacity' });
  }), { threshold: .15 });
  rows.forEach((row) => seen.observe(row));
})();
