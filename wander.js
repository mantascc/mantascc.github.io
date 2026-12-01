(() => {
  const cursor = document.querySelector('.wanderer');
  const text = document.querySelector('main');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const margin = 24;
  const clearance = 42; // Includes the pointer and its glow, not just its center.
  let bounds, obstacle, position, journey, correction;
  let pause = 1.8, elapsed = 0, previous = 0, frame = 0;
  const random = (min, max) => min + Math.random() * (max - min);
  const inside = p => p.x >= obstacle.left && p.x <= obstacle.right && p.y >= obstacle.top && p.y <= obstacle.bottom;
  const inBounds = p => p.x >= margin && p.x <= bounds.width - margin && p.y >= margin && p.y <= bounds.height - margin;
  // A quadratic stays inside the convex hull of its three control points.
  // Keeping that hull on one side of the padded text guarantees a clear path.
  const clearCurve = points => points.every(inBounds) && (
    points.every(p => p.x < obstacle.left) || points.every(p => p.x > obstacle.right) ||
    points.every(p => p.y < obstacle.top) || points.every(p => p.y > obstacle.bottom)
  );
  const point = () => ({ x: random(margin, bounds.width - margin), y: random(margin, bounds.height - margin) });
  function place() {
    cursor.style.transform = `translate3d(${position.x - 12}px, ${position.y - 12}px, 0)`;
  }
  function measure() {
    bounds = { width: innerWidth, height: innerHeight };
    const rect = text.getBoundingClientRect();
    obstacle = { left: rect.left - clearance, right: rect.right + clearance, top: rect.top - clearance, bottom: rect.bottom + clearance };
    journey = correction = null;
    elapsed = 0;
    pause = 1.8;
    if (!position || inside(position) || !inBounds(position)) {
      position = { x: bounds.width * .72, y: bounds.height * .25 };
      for (let tries = 0; tries < 150 && (inside(position) || !inBounds(position)); tries++) position = point();
    }
    if (inside(position) || !inBounds(position)) { cursor.style.opacity = '0'; return; }
    place();
    cursor.style.opacity = reducedMotion.matches ? '0' : '.88';
  }
  function stroke(start, end, bend, duration) {
    const dx = end.x - start.x, dy = end.y - start.y;
    const distance = Math.hypot(dx, dy);
    if (!distance) return null;
    const control = {
      x: (start.x + end.x) / 2 - dy / distance * bend,
      y: (start.y + end.y) / 2 + dx / distance * bend
    };
    return clearCurve([start, control, end]) ? { start, control, end, duration } : null;
  }
  function plan() {
    if (inside(position) || !inBounds(position)) return null;
    const longTrip = Math.random() < .32;
    const minimum = Math.min(longTrip ? 150 : 34, Math.min(bounds.width, bounds.height) * .2);
    for (let tries = 0; tries < 160; tries++) {
      const end = point();
      const dx = end.x - position.x, dy = end.y - position.y;
      const distance = Math.hypot(dx, dy);
      if (distance < minimum || (!longTrip && distance > 310)) continue;
      const duration = Math.min(1.6, random(.18, .32) + distance / random(540, 920));
      const bend = random(-1, 1) * Math.min(28, distance * .12);
      const direct = stroke(position, end, bend, duration);
      if (!direct) continue;
      // Most movements land directly. Occasionally there is a small second move.
      if (distance > 95 && Math.random() < .34) {
        const short = random(5, 15), sideways = random(-5, 5);
        const near = {
          x: end.x - (dx * short + dy * sideways) / distance,
          y: end.y - (dy * short - dx * sideways) / distance
        };
        const first = stroke(position, near, bend, duration);
        const finish = stroke(near, end, 0, random(.10, .19));
        if (first && finish) {
          correction = finish;
          return first;
        }
      }
      return direct;
    }
    return null;
  }
  function tick(now) {
    const dt = previous ? Math.min((now - previous) / 1000, .05) : 0;
    previous = now;
    if (!journey) {
      pause -= dt;
      if (pause <= 0) {
        journey = correction || plan();
        if (journey === correction) correction = null;
        elapsed = 0;
        if (!journey) pause = 2;
      }
    } else {
      elapsed += dt;
      const progress = Math.min(1, elapsed / journey.duration);
      // Accelerate into the movement, then spend a little longer settling.
      const speed = 1 - (1 - progress) ** 1.4;
      const t = speed ** 3 * (10 + speed * (-15 + 6 * speed));
      const u = 1 - t;
      const { start, control, end } = journey;
      position = { x: u*u*start.x + 2*u*t*control.x + t*t*end.x, y: u*u*start.y + 2*u*t*control.y + t*t*end.y };
      place();
      if (progress === 1) {
        journey = null;
        pause = correction ? random(.06, .16) : Math.random() < .24 ? random(3.6, 6.5) : random(.8, 2.8);
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function resume() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (!reducedMotion.matches && !document.hidden) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(measure).observe(text);
  addEventListener('resize', measure);
  document.addEventListener('visibilitychange', resume);
  reducedMotion.addEventListener('change', () => { measure(); resume(); });
  if (document.fonts) document.fonts.ready.then(measure);
  measure();
  resume();
})();
