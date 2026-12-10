import { useEffect, useRef } from 'react';

// A stack of illuminated heart-shaped contours, projected onto the poster.
export default function PulseArtwork() {
  const canvas = useRef(null);
  useEffect(() => {
    const surface = canvas.current;
    if (typeof CanvasRenderingContext2D === 'undefined') return;
    const ctx = surface.getContext('2d');
    if (!ctx) return;
    function draw() {
      const { width, height } = surface.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(width * scale);
      surface.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const unit = Math.min(width / 41, height / 38);
      ctx.translate(width * 0.50, height * 0.46);
      ctx.rotate(-0.18);
      for (let layer = -39; layer <= 39; layer++) {
        const depth = layer / 40;
        const radius = Math.sqrt(1 - depth * depth);
        ctx.beginPath();
        for (let step = 0; step <= 240; step++) {
          const t = step * Math.PI / 120;
          const x = 16 * Math.sin(t) ** 3 * radius;
          const y = -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)) * radius;
          const px = (x * 0.8 + depth * 6.8) * unit;
          const py = (y + depth * 3 - x * 0.08) * unit;
          if (step === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const glow = 1 - Math.abs(depth - 0.42) * 0.55;
        const light = ctx.createLinearGradient(-15*unit, -12*unit, 14*unit, 10*unit);
        light.addColorStop(0, '#ffc8ac');
        light.addColorStop(0.32, `hsl(17 98% ${64*glow}%)`);
        light.addColorStop(0.73, `hsl(5 88% ${53*glow}%)`);
        light.addColorStop(1, '#842e42');
        ctx.fillStyle = light;
        ctx.fill();
        ctx.strokeStyle = layer % 2 ? '#5b1c3288' : '#ffbf9388';
        ctx.lineWidth = Math.max(0.65, unit * 0.11);
        ctx.stroke();
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(surface);
    draw();
    return () => observer.disconnect();
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="pulse-sculpture" />;
}
