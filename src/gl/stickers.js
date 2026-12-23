/**
 * The one thing the cube does unasked: when it's solved it throws off a burst
 * of its own stickers, rounded squares in its six colours, flung out and
 * falling. It says nothing, points at nothing and draws nothing round itself
 * the rest of the time (Tejal, 2026-12-23: the bubbles, notes and motion lines
 * were too much).
 */
const STICKERS = ['#f3eee4', '#ffcf1f', '#12a153', '#1b5fd1', '#de2a2b', '#ff7b16'];

export function throwStickers(host, cube) {
  if (!host || !cube.seen) return;
  const layer = document.createElement('div');
  layer.className = 'cube-confetti';
  host.appendChild(layer);
  const n = 42;
  let left = n;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('span');
    const size = 7 + Math.random() * 9;
    d.style.width = d.style.height = `${size}px`;
    d.style.background = STICKERS[i % STICKERS.length];
    d.style.left = `${cube.x - size / 2}px`;
    d.style.top = `${cube.y - size / 2}px`;
    layer.appendChild(d);
    const th = Math.random() * Math.PI * 2;
    const v = cube.r * (1.1 + Math.random() * 1.6);
    const dx = Math.cos(th) * v;
    const up = Math.sin(th) * v - cube.r * 0.6;
    const fall = cube.r * (1.4 + Math.random());
    const spin = (Math.random() - 0.5) * 900;
    const a = d.animate(
      [
        { transform: 'translate(0,0) rotate(0deg) scale(0.3)', opacity: 1 },
        { transform: `translate(${dx * 0.7}px,${up * 0.8}px) rotate(${spin * 0.4}deg) scale(1)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${dx}px,${up + fall}px) rotate(${spin}deg) scale(0.9)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.15,.65,.35,1)', delay: Math.random() * 120 }
    );
    a.onfinish = () => {
      d.remove();
      if (--left === 0) layer.remove();
    };
  }
}
