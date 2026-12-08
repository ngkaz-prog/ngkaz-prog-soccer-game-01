// Street Strikers — keyboard and mouse state, one object the game reads.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, left: false, right: false, clickedLeft: false, clickedRight: false };

  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    mouse.y = ((e.clientY - r.top) / r.height) * 800;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  canvas.addEventListener('mousemove', toGame);
  canvas.addEventListener('mousedown', (e) => {
    toGame(e);
    if (e.button === 0) {
      mouse.left = true;
      mouse.clickedLeft = true;
    }
    if (e.button === 2) {
      mouse.right = true;
      mouse.clickedRight = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => keys.clear());

  return {
    keys,
    mouse,
    // Held movement: WASD or arrows, as a unit vector (0,0 when still).
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      const d = Math.hypot(x, y);
      return d === 0 ? { x: 0, y: 0 } : { x: x / d, y: y / d };
    },
    sprinting() {
      return keys.has('k') || keys.has('Shift');
    },
    passPressed() {
      return keys.has(' ');
    },
    shootHeld() {
      return keys.has('j');
    },
    anyKey() {
      return keys.size > 0;
    },
    // One-shot clicks: consumed by the game each frame.
    consumeClicks() {
      const out = { left: mouse.clickedLeft, right: mouse.clickedRight };
      mouse.clickedLeft = false;
      mouse.clickedRight = false;
      return out;
    },
  };
}
