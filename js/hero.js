/* Первый экран: голос звучит, волна расходится по листу и открывает комнату. */
(() => {
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const hero = $('.hero'), scene = $('.hero__scene'), photo = $('.hero__photo'), canvas = $('.hero__canvas');
  const title = $('.hero__title'), lead = $('.hero__lead'), button = $('.hero .button'), ticket = $('.ticket');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Меню на телефоне */
  const header = $('.header'), toggle = $('.header__toggle');
  const setMenu = (open) => {
    header.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.textContent = open ? 'Закрыть' : 'Меню';
  };
  toggle.addEventListener('click', () => setMenu(!header.classList.contains('is-open')));
  $('.header__nav').addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });

  /* Закреплённая шапка: линия снизу, когда под ней идёт страница */
  const stick = () => header.classList.toggle('is-stuck', scrollY > 0);
  addEventListener('scroll', stick, { passive: true });
  stick();

  if (calm || !window.gsap || !window.SplitText) { root.classList.remove('is-intro'); return; }

  const MAX = 8;
  const waves = Array.from({ length: MAX }, () => ({ x: 0, y: 0, r: 0, a: 0, w: 60 }));
  const reveal = { x: 0, y: 0, r: 0 };
  const look = { x: 0, y: 0 };
  let next = 0, size = { w: 1, h: 1 }, visible = true;

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
  precision highp float;
  uniform sampler2D uTex;
  uniform vec2 uSize, uImage, uFocus, uLook;
  uniform float uDpr;
  uniform vec3 uDepth;
  uniform vec3 uReveal;
  uniform vec4 uWave[${MAX}];
  uniform float uWidth[${MAX}];
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
    vec2 shift = vec2(0.);
    float light = 0.;
    for (int i = 0; i < ${MAX}; i++) {
      vec4 w = uWave[i];
      if (w.w < .01) continue;
      vec2 d = px - w.xy;
      float len = max(length(d), .001);
      float x = (len - w.z) / uWidth[i];
      float env = exp(-x * x);
      float s = sin(x * 5.) * env * w.w;
      shift += d / len * s;
      light += cos(x * 5.) * env * w.w * dot(d / len, vec2(-.5, -.86));
    }
    /* cover, как object-fit, с запасом под параллакс */
    float k = max(uSize.x / uImage.x, uSize.y / uImage.y) * 1.04;
    vec2 span = uSize / (uImage * k);
    vec2 uv = (px + shift) / uSize * span + (1. - span) * uFocus;
    /* предметы по краям ближе к зрителю, чем стена */
    float near = 1. - smoothstep(0., max(uDepth.x, .0001), uv.x) + smoothstep(uDepth.y, uDepth.z, uv.x);
    uv += uLook * (.002 + .009 * near);
    vec3 c = texture2D(uTex, clamp(uv, .001, .999)).rgb;
    c += light * .0045;
    float edge = length(px - uReveal.xy) - uReveal.z;
    float a = 1. - smoothstep(-16., 0., edge);
    gl_FragColor = vec4(c * a, a);
  }`;

  function createScene() {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return null;
    try {
      const program = gl.createProgram();
      [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(program, s);
      });
      gl.linkProgram(program); gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const p = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
        .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      const u = (n) => gl.getUniformLocation(program, n);
      const loc = { size: u('uSize'), image: u('uImage'), focus: u('uFocus'), look: u('uLook'), dpr: u('uDpr'), reveal: u('uReveal'), wave: u('uWave'), width: u('uWidth') };
      const waveData = new Float32Array(MAX * 4), widthData = new Float32Array(MAX);
      gl.uniform3fv(u('uDepth'), (hero.dataset.depth || '.36 .69 .95').split(' ').map(Number));
      gl.uniform2f(loc.image, photo.naturalWidth, photo.naturalHeight);

      return {
        resize() {
          const dpr = Math.min(devicePixelRatio || 1, 1.75);
          canvas.width = Math.round(size.w * dpr); canvas.height = Math.round(size.h * dpr);
          gl.viewport(0, 0, canvas.width, canvas.height);
          const [fx, fy] = getComputedStyle(photo).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
          gl.uniform2f(loc.size, size.w, size.h);
          gl.uniform2f(loc.focus, fx, fy);
          gl.uniform1f(loc.dpr, dpr);
        },
        draw() {
          waves.forEach((w, i) => { waveData.set([w.x, w.y, w.r, w.a], i * 4); widthData[i] = w.w; });
          gl.uniform4fv(loc.wave, waveData);
          gl.uniform1fv(loc.width, widthData);
          gl.uniform3f(loc.reveal, reveal.x, reveal.y, reveal.r);
          gl.uniform2f(loc.look, look.x, look.y);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
      };
    } catch (err) {
      console.warn('Сцена показана без WebGL:', err.message);
      return null;
    }
  }

  const emit = (x, y, { radius, amp, width, duration, ease = 'power2.out' }) => {
    const w = waves[next = (next + 1) % MAX];
    gsap.killTweensOf(w);
    Object.assign(w, { x, y, r: 0, a: amp, w: width });
    gsap.to(w, { r: radius, duration, ease });
    gsap.to(w, { a: 0, duration, ease: 'power1.in' });
  };

  const voice = () => {
    const s = scene.getBoundingClientRect(), t = title.getBoundingClientRect();
    return { x: t.left - s.left + t.width / 2, y: t.top - s.top + t.height / 2 };
  };

  async function start() {
    /* Шрифт и фото нужны до старта, но ждём не дольше 4 секунд */
    await Promise.race([
      Promise.all([document.fonts.load('300 80px Wremena', 'Дом'), photo.decode()]).catch(() => {}),
      new Promise((r) => setTimeout(r, 4000)),
    ]);

    /* Страховка в index.html уже показала экран: вступление не нужно */
    const late = !root.classList.contains('is-intro');
    window.heroStarted = true;

    const measure = () => { size = { w: scene.clientWidth, h: scene.clientHeight }; };
    measure();
    const view = photo.complete && photo.naturalWidth ? createScene() : null;
    if (view) {
      root.classList.add('has-gl');
      view.resize();
      gsap.ticker.add(() => visible && view.draw());
      canvas.addEventListener('webglcontextlost', () => root.classList.remove('has-gl'));
    }

    new ResizeObserver(() => {
      measure();
      view?.resize();
      if (!root.classList.contains('is-intro')) reveal.r = 1e5;
    }).observe(scene);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(scene);

    if (late) { reveal.r = 1e5; listen(); return; }

    const origin = voice();
    Object.assign(reveal, { x: origin.x, y: origin.y, r: 0 });
    const far = Math.hypot(Math.max(origin.x, size.w - origin.x), Math.max(origin.y, size.h - origin.y)) + 100;

    /* Слова цвета чернил светлеют ровно там, где прошла волна */
    const texts = [title];
    const paint = () => {
      const s = scene.getBoundingClientRect();
      if (!view) photo.style.clipPath = `circle(${reveal.r}px at ${reveal.x}px ${reveal.y}px)`;
      texts.forEach((el) => {
        const b = el.getBoundingClientRect();
        const at = `${reveal.x - (b.left - s.left)}px ${reveal.y - (b.top - s.top)}px`;
        const r = Math.max(reveal.r - 14, 0);
        el.style.backgroundImage = `radial-gradient(circle at ${at}, var(--paper) ${r}px, #17170f ${r + 10}px)`;
      });
    };

    const split = SplitText.create(title, { type: 'words' });
    const main = waves[0];
    gsap.set(title, { visibility: 'visible' });
    if (!view) gsap.set(photo, { visibility: 'visible' });

    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from(split.words, { opacity: 0, y: '0.28em', duration: .8, stagger: .11 }, .1)
      .add(() => {
        split.revert();
        Object.assign(title.style, { visibility: 'visible', color: 'transparent', webkitBackgroundClip: 'text', backgroundClip: 'text' });
        paint();
        Object.assign(main, { x: origin.x, y: origin.y, r: 0, a: 26, w: 120 });
      })
      .to([reveal, main], { r: far, duration: 2, ease: 'power2.inOut', onUpdate: paint })
      .to(main, { a: 0, duration: 1, ease: 'power1.in' }, '<1')
      .add(() => {
        root.classList.remove('is-intro');
        title.removeAttribute('style');
        photo.removeAttribute('style');
        reveal.r = 1e5;
        listen();
      })
      .fromTo([lead, button], { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .8, stagger: .1, clearProps: 'transform', immediateRender: false }, '-=.75')
      /* Шапка и лента проявляются в тот же момент, что описание, кнопка и билет */
      .add(() => root.classList.add('is-staged'), '<')
      .fromTo(ticket, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1, clearProps: 'transform', immediateRender: false }, '<.1');
  }

  function listen() {
    const lookX = gsap.quickTo(look, 'x', { duration: 1.4, ease: 'power2.out' });
    const lookY = gsap.quickTo(look, 'y', { duration: 1.4, ease: 'power2.out' });
    let last = null;

    if (matchMedia('(hover: hover)').matches) {
      hero.addEventListener('pointermove', (e) => {
        const s = scene.getBoundingClientRect();
        const x = e.clientX - s.left, y = e.clientY - s.top;
        lookX(x / s.width * 2 - 1); lookY(y / s.height * 2 - 1);
        if (e.target.closest('.ticket')) return;
        if (!last || Math.hypot(x - last.x, y - last.y) > 150) {
          last = { x, y };
          emit(x, y, { radius: 240, amp: 5, width: 42, duration: 1.7 });
        }
      });
      hero.addEventListener('pointerleave', () => { lookX(0); lookY(0); last = null; });
    }

    /* Тихое эхо голоса, пока экран виден */
    const echo = () => {
      if (visible && !document.hidden) {
        const o = voice();
        emit(o.x, o.y, { radius: Math.max(size.w, size.h) * .7, amp: 7, width: 80, duration: 4.5, ease: 'sine.out' });
      }
      gsap.delayedCall(8, echo);
    };
    gsap.delayedCall(5, echo);
  }

  start().catch((err) => { console.error(err); root.classList.remove('is-intro'); });
})();
