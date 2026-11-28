(function () {
  const $ = (id) => document.getElementById(id);
  const COLORS = ['#22c7e8', '#3577f2', '#18b99a', '#875bea', '#62b8ff', '#f2547d', '#ff9f43', '#ffd24a', '#a5ce39', '#e758c7', '#088fba', '#675fe8', '#38d6c3', '#dd5b40', '#7a9e35'];
  const cv = $('pecera'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, CX = W / 2, CY = 215, R = 190, BR = 21;
  const MAX_LOGO_SIZE = 5 * 1024 * 1024;
  const DEFAULT_THEME = { background: '#0b3156', accent: '#43d8ed', buttons: '#43d8ed' };

  let balls = [], mix = 0.25, raf = null, total = 0, queue = [], done = 0, waterResults = [], prizeResults = [], busy = false, auto = false, autoRun = 0, running = false, logoUrl = null;

  // Aleatorio criptográfico
  const rnd = (n) => {
    const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % n;
  };
  const pick = (count, max) => {
    const used = new Set(), out = [];
    while (out.length < count) { const v = rnd(max) + 1; if (!used.has(v)) { used.add(v); out.push(v); } }
    return out;
  };
  const colorOf = (n) => COLORS[n % COLORS.length];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function rgbFromHex(hex) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }

  function adjustColor(hex, amount) {
    const target = amount > 0 ? 255 : 0;
    return '#' + rgbFromHex(hex).map((value) => Math.round(value + (target - value) * Math.abs(amount)).toString(16).padStart(2, '0')).join('');
  }

  function rgbaColor(hex, alpha) {
    const [r, g, b] = rgbFromHex(hex);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function contrastColor(hex) {
    const [r, g, b] = rgbFromHex(hex);
    return (r * 299 + g * 587 + b * 114) / 1000 > 155 ? '#08243d' : '#fff';
  }

  function aplicarTema() {
    const root = document.documentElement.style;
    const background = $('color-fondo').value;
    const accent = $('color-acento').value;
    const button = $('color-botones').value;
    const buttonAlt = adjustColor(button, -0.18);
    $('preview-color-fondo').style.setProperty('--swatch-color', background);
    $('preview-color-acento').style.setProperty('--swatch-color', accent);
    $('preview-color-botones').style.setProperty('--swatch-color', button);
    root.setProperty('--background-start', adjustColor(background, -0.55));
    root.setProperty('--background-mid', background);
    root.setProperty('--background-end', adjustColor(background, -0.32));
    root.setProperty('--accent', accent);
    root.setProperty('--accent-glow', rgbaColor(accent, 0.6));
    root.setProperty('--accent-outline', rgbaColor(accent, 0.3));
    root.setProperty('--blue', adjustColor(accent, -0.2));
    root.setProperty('--cyan', adjustColor(accent, 0.16));
    root.setProperty('--button-base', button);
    root.setProperty('--button-top', adjustColor(button, 0.35));
    root.setProperty('--button-dark', adjustColor(button, -0.34));
    root.setProperty('--button-shadow', rgbaColor(button, 0.35));
    root.setProperty('--button-text', contrastColor(button));
    root.setProperty('--button-alt-base', buttonAlt);
    root.setProperty('--button-alt-top', adjustColor(button, 0.12));
    root.setProperty('--button-alt-dark', adjustColor(button, -0.45));
    root.setProperty('--button-alt-shadow', rgbaColor(buttonAlt, 0.35));
    root.setProperty('--button-alt-text', contrastColor(buttonAlt));
  }

  function initBalls() {
    balls = [];
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28, d = Math.random() * (R - 60);
      balls.push({ x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d, vx: Math.random() * 4 - 2, vy: Math.random() * 4 - 2, c: COLORS[i % COLORS.length], n: 1 + rnd(Math.max(total, 2)) });
    }
  }

  function step() {
    for (const b of balls) {
      b.vy += 0.28;
      if (mix > 0.3 || b.y > CY + 60) {
        b.vy -= Math.random() * 1.1 * mix * (b.y > CY ? 1.2 : 0.2);
        b.vx += (Math.random() - 0.5) * 1.6 * mix;
      }
      b.vx *= 0.995; b.vy *= 0.995;
      b.x += b.vx; b.y += b.vy;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy), lim = R - BR;
      if (d > lim) {
        const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
        b.vx -= 1.85 * dot * nx; b.vy -= 1.85 * dot * ny;
        b.x = CX + nx * lim; b.y = CY + ny * lim;
      }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d < BR * 2) {
        const nx = dx / d, ny = dy / d, ov = (BR * 2 - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny;
      }
    }
  }

  function ball(x, y, r, c, label) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(0.25, c); g.addColorStop(1, '#00000066');
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(x, y, r * 0.56, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#12304f'; ctx.font = '700 ' + (label.length > 3 ? 11 : 13) + 'px Fredoka, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + 1);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // base
    const bg = ctx.createLinearGradient(0, 400, 0, 460);
    bg.addColorStop(0, '#43d8ed'); bg.addColorStop(1, '#12618a');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(CX - 110, 396, 220, 50, 16); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(CX - 96, 402, 192, 4);
    // interior del vidrio
    const gl = ctx.createRadialGradient(CX - 60, CY - 80, 20, CX, CY, R);
    gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(1, 'rgba(120,200,255,.12)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(CX, CY, R, 0, 6.29); ctx.fill();
    for (const b of balls) ball(b.x, b.y, BR, b.c, String(b.n));
    // vidrio y reflejos
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(CX, CY, R, 0, 6.29); ctx.stroke();
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(CX, CY, R - 16, Math.PI * 1.08, Math.PI * 1.38); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(CX, CY, R - 16, Math.PI * 1.45, Math.PI * 1.5); ctx.stroke();
    // cuello
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(CX - 36, CY + R - 4, 72, 14);
  }

  function loop() {
    step(); step(); draw();
    mix += ((running ? 2.6 : 0.3) - mix) * 0.06;
    raf = requestAnimationFrame(loop);
  }

  function ordinal(n) {
    if (n === 1) return '1er';
    if (n === 2) return '2do';
    if (n === 3) return '3er';
    return n + '°';
  }

  function nombrePuesto(i, cfg) {
    return i < cfg.agua ? ordinal(i + 1) + ' número al agua' : (cfg.prizes - i + cfg.agua) + '° premio';
  }

  async function cuentaRegresiva(seconds, nextIndex, cfg, run) {
    for (let remaining = seconds; remaining > 0; remaining--) {
      if (!auto || run !== autoRun) return false;
      const label = nombrePuesto(nextIndex, cfg);
      if (nextIndex === cfg.agua) {
        $('estado').textContent = '¡Ahora se vienen los números premiados!! · Siguiente ganador: ' + label + ' en ' + remaining + ' segundos';
      } else if (nextIndex < cfg.agua) {
        $('estado').textContent = 'Siguiente ' + label + ' en ' + remaining + ' segundos';
      } else {
        $('estado').textContent = 'Siguiente ganador: ' + label + ' en ' + remaining + ' segundos';
      }
      await sleep(1000);
    }
    return auto && run === autoRun;
  }

  function mostrarResultadosFinales() {
    const ganadores = prizeResults.slice().sort((a, b) => a.place - b.place);
    const listaGanadores = $('lista-ganadores');
    listaGanadores.innerHTML = '';
    for (const ganador of ganadores) {
      const li = document.createElement('li');
      li.className = 'ganador-final';
      const lugar = document.createElement('span');
      lugar.textContent = ordinal(ganador.place) + ' lugar';
      const numero = document.createElement('strong');
      numero.textContent = ganador.number;
      li.append(lugar, numero);
      listaGanadores.appendChild(li);
    }

    const listaAgua = $('lista-agua-final');
    listaAgua.innerHTML = '';
    for (const resultado of waterResults) {
      const li = document.createElement('li');
      const etiqueta = document.createElement('span');
      etiqueta.textContent = ordinal(resultado.order) + ' número al agua';
      const numero = document.createElement('strong');
      numero.textContent = resultado.number;
      li.append(etiqueta, numero);
      listaAgua.appendChild(li);
    }

    $('resultados-en-vivo').hidden = true;
    $('titulo-agua-final').hidden = waterResults.length === 0;
    listaAgua.hidden = waterResults.length === 0;
    $('resultados-finales').hidden = false;
    return ganadores;
  }

  function centrarResultados() {
    const globe = $('globewrap'), grid = $('grid');
    const side = grid.querySelector('.side');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ocultarPecera = () => {
      if (!globe.classList.contains('finalizado')) return;
      const before = side.getBoundingClientRect();
      globe.hidden = true;
      grid.classList.add('resultados-centrados');
      if (reducedMotion) return;
      const after = side.getBoundingClientRect();
      if (!before.width || !after.width) return;
      const dx = before.left - after.left, dy = before.top - after.top;
      const sx = before.width / after.width, sy = before.height / after.height;
      const previousOrigin = side.style.transformOrigin;
      side.style.transformOrigin = 'top left';
      const animation = side.animate([
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + sx + ', ' + sy + ')' },
        { transform: 'translate(0, 0) scale(1, 1)' }
      ], { duration: 950, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      animation.onfinish = () => { side.style.transformOrigin = previousOrigin; };
    };
    if (reducedMotion) {
      ocultarPecera();
      return;
    }
    const alTerminar = (event) => {
      if (event.target !== globe || event.propertyName !== 'opacity') return;
      globe.removeEventListener('transitionend', alTerminar);
      ocultarPecera();
    };
    globe.addEventListener('transitionend', alTerminar);
  }

  function obtenerLogo() {
    const logo = $('logo-sorteo');
    if (logo.hidden) return Promise.resolve(null);
    if (logo.complete) {
      return logo.naturalWidth ? Promise.resolve(logo) : Promise.reject(new Error('No se pudo cargar el logo seleccionado.'));
    }
    return new Promise((resolve, reject) => {
      const limpiar = () => {
        logo.removeEventListener('load', alCargar);
        logo.removeEventListener('error', alFallar);
      };
      const alCargar = () => {
        limpiar();
        resolve(logo);
      };
      const alFallar = () => {
        limpiar();
        reject(new Error('No se pudo cargar el logo seleccionado.'));
      };
      logo.addEventListener('load', alCargar, { once: true });
      logo.addEventListener('error', alFallar, { once: true });
    });
  }

  function dibujarLogo(ctx, logo, accent) {
    if (!logo) return;
    const size = 190, x = (1080 - size) / 2, y = 42, inset = 14;
    const scale = Math.min((size - inset * 2) / logo.naturalWidth, (size - inset * 2) / logo.naturalHeight);
    const width = logo.naturalWidth * scale, height = logo.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 28);
    ctx.shadowColor = accent;
    ctx.shadowBlur = 30;
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.roundRect(x + inset, y + inset, size - inset * 2, size - inset * 2, 22);
    ctx.clip();
    ctx.drawImage(logo, x + (size - width) / 2, y + (size - height) / 2, width, height);
    ctx.restore();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 28);
    ctx.stroke();
  }

  function crearImagenResultados(cfg, logo) {
    const ganadores = prizeResults.slice().sort((a, b) => a.place - b.place);
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    const colors = getComputedStyle(document.documentElement);
    const width = 1080, height = 1920, winnerTop = 488, winnerAreaHeight = 560, waterColumns = 3;
    const winnerRows = Math.ceil(ganadores.length / 2);
    const waterRows = Math.ceil(waterResults.length / waterColumns);
    const waterTitleY = 1090, waterTop = 1130, waterAreaHeight = 460;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo preparar el lienzo de la imagen.');

    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, colors.getPropertyValue('--background-start').trim());
    background.addColorStop(0.55, colors.getPropertyValue('--background-mid').trim());
    background.addColorStop(1, colors.getPropertyValue('--background-end').trim());
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 72; i++) {
      const x = Math.random() * width, y = i % 2 ? Math.random() * 240 : height - Math.random() * 240, radius = 4 + Math.random() * 9;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.beginPath();
    ctx.roundRect(54, 472, width - 108, 588, 28);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(54, 1120, width - 108, 480, 28);
    ctx.fill();
    dibujarLogo(ctx, logo, accent);

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '600 26px Poppins, sans-serif';
    ctx.fillText('RESULTADOS DEL SORTEO', width / 2, 282);
    ctx.fillStyle = '#fff';
    ctx.font = '700 56px Fredoka, sans-serif';
    ctx.fillText(cfg.name, width / 2, 356, 960);
    ctx.fillStyle = rgbaColor(accent, 0.75);
    ctx.fillRect(70, 398, width - 140, 3);

    ctx.fillStyle = accent;
    ctx.font = '700 32px Fredoka, sans-serif';
    ctx.fillText('GANADORES', width / 2, 456);
    const winnerSlotHeight = winnerAreaHeight / winnerRows;
    const winnerCardHeight = Math.max(16, Math.min(96, winnerSlotHeight - 4));
    ganadores.forEach((ganador, index) => {
      const row = Math.floor(index / 2);
      const isSoloLast = ganadores.length % 2 === 1 && index === ganadores.length - 1 && ganadores.length > 1;
      const cardWidth = (width - 140 - 16) / 2;
      const x = isSoloLast ? (width - cardWidth) / 2 : 70 + (index % 2) * (cardWidth + 16);
      const y = winnerTop + row * winnerSlotHeight + (winnerSlotHeight - winnerCardHeight) / 2;
      const rowWidth = cardWidth, cardHeight = winnerCardHeight;
      ctx.fillStyle = ganador.place === 1 ? rgbaColor(accent, 0.24) : 'rgba(255,255,255,.12)';
      ctx.strokeStyle = ganador.place === 1 ? accent : 'rgba(255,255,255,.25)';
      ctx.lineWidth = ganador.place === 1 ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(x, y, rowWidth, cardHeight, Math.min(14, cardHeight / 3));
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = accent;
      ctx.font = '700 ' + Math.max(11, Math.min(22, cardHeight * 0.4)) + 'px Fredoka, sans-serif';
      ctx.fillText(ordinal(ganador.place) + ' LUGAR', x + 18, y + cardHeight * 0.64);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.font = '700 ' + Math.max(13, Math.min(34, cardHeight * 0.56)) + 'px Fredoka, sans-serif';
      ctx.fillText(String(ganador.number), x + rowWidth - 18, y + cardHeight * 0.66);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '700 28px Fredoka, sans-serif';
    ctx.fillText('NÚMEROS AL AGUA', width / 2, waterTitleY);
    if (!waterResults.length) {
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.font = '500 22px Poppins, sans-serif';
      ctx.fillText('No hubo números al agua en este sorteo', width / 2, waterTop + waterAreaHeight / 2 + 8);
    }
    const waterSlotHeight = waterRows ? waterAreaHeight / waterRows : 0;
    const waterCardHeight = waterRows ? Math.max(18, Math.min(72, waterSlotHeight - 6)) : 0;
    waterResults.forEach((resultado, index) => {
      const gap = 12, rowWidth = (width - 140 - gap * (waterColumns - 1)) / waterColumns;
      const x = 70 + (index % waterColumns) * (rowWidth + gap);
      const row = Math.floor(index / waterColumns);
      const y = waterTop + row * waterSlotHeight + (waterSlotHeight - waterCardHeight) / 2;
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.roundRect(x, y, rowWidth, waterCardHeight, Math.min(12, waterCardHeight / 3));
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8f4ff';
      ctx.font = '500 ' + Math.max(12, Math.min(20, waterCardHeight * 0.34)) + 'px Poppins, sans-serif';
      ctx.fillText(ordinal(resultado.order) + ' número al agua', x + 14, y + waterCardHeight * 0.64, rowWidth - 80);
      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = '700 ' + Math.max(15, Math.min(26, waterCardHeight * 0.44)) + 'px Fredoka, sans-serif';
      ctx.fillText(String(resultado.number), x + rowWidth - 14, y + waterCardHeight * 0.67);
    });

    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.beginPath();
    ctx.roundRect(54, 1630, width - 108, 252, 28);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,.78)';
    ctx.font = '500 20px Poppins, sans-serif';
    ctx.fillText('Los ganadores serán contactados a la brevedad posible', width / 2, 1690, 930);
    ctx.fillText('para coordinar la entrega de su premio.', width / 2, 1726, 930);
    ctx.fillStyle = accent;
    ctx.font = '600 21px Poppins, sans-serif';
    ctx.fillText('Agradecemos profundamente su participación y cooperación.', width / 2, 1790, 930);
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.font = '500 19px Poppins, sans-serif';
    ctx.fillText('¡Gracias de corazón por ser parte de este sorteo!', width / 2, 1830, 930);
    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('El navegador no pudo exportar la imagen.'));
      }, 'image/png');
    });
  }

  async function descargarResultados() {
    const button = $('descargar-resultados'), errorMessage = $('error-imagen');
    button.disabled = true;
    errorMessage.textContent = '';
    try {
      await document.fonts.ready;
      const logo = await obtenerLogo();
      const canvas = crearImagenResultados(queue.cfg, logo);
      const blob = await canvasToBlob(canvas);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const fileName = queue.cfg.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
      link.href = url;
      link.download = 'resultados-' + (fileName || 'sorteo') + '.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Error al generar la imagen del sorteo:', error);
      errorMessage.textContent = 'No se pudo generar la imagen. Inténtalo nuevamente.';
    } finally {
      button.disabled = false;
    }
  }

  async function sacar(run = autoRun) {
    if (busy || done >= queue.length) return;
    busy = true; $('sacar').disabled = true; $('auto').disabled = true;
    const cfg = queue.cfg, i = done, num = queue[i];
    const label = nombrePuesto(i, cfg), esAgua = i < cfg.agua;
    $('estado').textContent = auto && cfg.agua === 0 && i === 0
      ? '¡Ahora se vienen los números premiados!! · Mezclando las bolas…'
      : 'Mezclando las bolas…';
    running = true;
    const t = setInterval(() => balls.forEach((b) => { if (Math.random() < 0.3) b.n = 1 + rnd(Math.max(total, 2)); }), 120);
    await sleep(2600);
    clearInterval(t); running = false;
    const c = colorOf(num), rv = $('reveal');
    rv.innerHTML = '<div class="big" style="background:radial-gradient(circle at 27% 22%,#fff 0,' + c + ' 36%,#00000066 120%),' + c + '"><div><small>' + label + '</small><strong>' + num + '</strong></div></div>';
    rv.classList.remove('show'); void rv.offsetWidth; rv.classList.add('show');
    $('estado').textContent = '¡Salió el número ' + num + '!';
    if (window.confetti) confetti({ particleCount: esAgua ? 60 : i === queue.length - 1 ? 250 : 130, spread: 80, origin: { y: 0.55 }, colors: COLORS });
    await sleep(1900);
    const li = document.createElement('li');
    li.className = 'chip' + (esAgua ? ' agua' : '');
    li.innerHTML = '<b style="background:' + c + '">' + num + '</b><span>' + label + '</span>';
    $('lista').appendChild(li); li.scrollIntoView({ block: 'nearest' });
    if (esAgua) waterResults.push({ order: i + 1, number: num });
    else prizeResults.push({ place: cfg.prizes - (i - cfg.agua), number: num });
    done++; busy = false;
    if (cfg.agua > 0 && done === cfg.agua) $('lista').innerHTML = '';
    if (done >= queue.length) return fin();
    $('sacar').disabled = $('auto').disabled = false;
    if (auto && run === autoRun) {
      const seconds = done < cfg.agua ? 15 : 30;
      if (await cuentaRegresiva(seconds, done, cfg, run)) await sacar(run);
    } else {
      const label = nombrePuesto(done, cfg);
      $('estado').textContent = done < cfg.agua ? 'Siguiente ' + label : 'Siguiente ganador: ' + label;
    }
  }

  function fin() {
    auto = false;
    autoRun++;
    running = false;
    cancelAnimationFrame(raf);
    raf = null;
    $('globewrap').classList.add('finalizado');
    centrarResultados();
    const ganadores = mostrarResultadosFinales();
    const ganador = ganadores[0].number;
    $('estado').textContent = '🎉 ¡Sorteo finalizado! Felicidades al ganador/a del 1.er premio: número ' + ganador + '. ¡Muchas felicitaciones!';
    $('sacar').hidden = $('auto').hidden = true; $('descargar-resultados').hidden = false;
    const end = Date.now() + 2500;
    (function f() {
      if (!window.confetti) return;
      confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 }, colors: COLORS });
      confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, colors: COLORS });
      if (Date.now() < end) requestAnimationFrame(f);
    })();
  }

  function abrir(cfg) {
    total = cfg.total; queue = pick(cfg.prizes + cfg.agua, cfg.total); queue.cfg = cfg;
    done = 0; waterResults = []; prizeResults = []; busy = false; auto = false; autoRun++; running = false;
    $('titulo').textContent = cfg.name; $('lista').innerHTML = ''; $('reveal').classList.remove('show');
    $('globewrap').hidden = false; $('globewrap').classList.remove('finalizado');
    $('grid').classList.remove('resultados-centrados');
    $('resultados-en-vivo').hidden = false; $('resultados-finales').hidden = true;
    $('sacar').hidden = $('auto').hidden = false; $('sacar').disabled = $('auto').disabled = false; $('descargar-resultados').hidden = true;
    $('error-imagen').textContent = '';
    $('estado').textContent = 'Todo listo. Premios: ' + cfg.prizes + ' · Al agua: ' + cfg.agua + ' · Números: 1 al ' + cfg.total;
    initBalls();
    $('modal').classList.add('open'); $('modal').setAttribute('aria-hidden', 'false');
    cancelAnimationFrame(raf); loop();
  }

  function cerrar() {
    auto = false; autoRun++; $('modal').classList.remove('open'); $('modal').setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(raf);
  }

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cfg = {
      name: $('nombre').value.trim() || 'Gran Sorteo',
      total: Number($('total').value),
      prizes: Number($('premios').value),
      agua: Number($('agua').value)
    };
    const err = $('error');
    if (!Number.isInteger(cfg.total) || cfg.total < 2 || cfg.total > 999999) err.textContent = 'Ingresa entre 2 y 999.999 números vendidos.';
    else if (!Number.isInteger(cfg.prizes) || cfg.prizes < 1 || cfg.prizes > 50) err.textContent = 'Ingresa entre 1 y 50 premios.';
    else if (!Number.isInteger(cfg.agua) || cfg.agua < 0 || cfg.agua > 50) err.textContent = 'Ingresa entre 0 y 50 números al agua.';
    else if (cfg.prizes + cfg.agua > cfg.total) err.textContent = 'Premios + números al agua (' + (cfg.prizes + cfg.agua) + ') no pueden superar los números vendidos (' + cfg.total + ').';
    else { err.textContent = ''; abrir(cfg); }
  });
  for (const id of ['color-fondo', 'color-acento', 'color-botones']) $(id).addEventListener('input', aplicarTema);
  $('restablecer-tema').onclick = () => {
    $('color-fondo').value = DEFAULT_THEME.background;
    $('color-acento').value = DEFAULT_THEME.accent;
    $('color-botones').value = DEFAULT_THEME.buttons;
    aplicarTema();
  };
  aplicarTema();
  $('logo-file').addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const status = $('logo-status');
    if (file.size > MAX_LOGO_SIZE) {
      status.classList.add('error');
      status.classList.remove('cargado');
      status.textContent = 'La imagen supera el máximo de 5 MB.';
      event.target.value = '';
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      status.classList.add('error');
      status.classList.remove('cargado');
      status.textContent = 'Usa una imagen PNG, JPG, WEBP o GIF.';
      event.target.value = '';
      return;
    }
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    const selectedLogoUrl = URL.createObjectURL(file);
    logoUrl = selectedLogoUrl;
    const logo = $('logo-sorteo');
    logo.onload = () => {
      if (logoUrl !== selectedLogoUrl) return;
      status.classList.remove('error');
      status.classList.add('cargado');
      status.textContent = '✓ Imagen cargada correctamente: ' + file.name + '. Se usará en el sorteo y en los resultados descargados.';
    };
    logo.onerror = () => {
      if (logoUrl !== selectedLogoUrl) return;
      URL.revokeObjectURL(selectedLogoUrl);
      logoUrl = null;
      logo.hidden = true;
      status.classList.add('error');
      status.classList.remove('cargado');
      status.textContent = 'No se pudo cargar esa imagen.';
      $('quitar-logo').hidden = true;
    };
    logo.src = selectedLogoUrl;
    logo.hidden = false;
    $('quitar-logo').hidden = false;
    status.classList.remove('error');
    status.classList.remove('cargado');
    status.textContent = 'Cargando ' + file.name + '…';
  });
  $('quitar-logo').onclick = () => {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    logoUrl = null;
    $('logo-sorteo').onload = $('logo-sorteo').onerror = null;
    $('logo-sorteo').removeAttribute('src');
    $('logo-sorteo').hidden = true;
    $('logo-file').value = '';
    $('logo-status').classList.remove('error');
    $('logo-status').classList.remove('cargado');
    $('logo-status').textContent = 'Sin imagen seleccionada. Se mostrará en el sorteo y en los resultados descargados.';
    $('quitar-logo').hidden = true;
  };
  window.addEventListener('pagehide', () => {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
  });
  $('sacar').onclick = () => { auto = false; autoRun++; sacar(autoRun); };
  $('auto').onclick = () => {
    if (auto) return;
    auto = true; autoRun++; sacar(autoRun);
  };
  $('cerrar').onclick = cerrar;
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  $('descargar-resultados').onclick = descargarResultados;
})();
