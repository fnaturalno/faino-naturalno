import { Directive, ElementRef, inject, OnDestroy } from '@angular/core';

@Directive({
  selector: 'article[appSnowGust]',
  host: { '(mouseenter)': 'blow()', '(mouseleave)': 'leave()' },
})
export class SnowGustDirective implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private frame = 0;

  protected leave(): void {
    if (!this.frame) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    const canvas = this.host.nativeElement.querySelector<HTMLCanvasElement>('.snow-gust');
    if (canvas) canvas.width = canvas.height = 1;
  }

  protected blow(): void {
    const canvas = this.host.nativeElement.querySelector<HTMLCanvasElement>('.snow-gust');
    if (!canvas?.clientWidth || this.frame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * Math.min(devicePixelRatio, 2));
    ctx.scale(canvas.width, canvas.width);
    ctx.fillStyle = '#fff';

    const flakes = Array.from({ length: 260 }, (_, index) => {
      const depth = Math.random();
      return {
        depth,
        threshold: Math.random(),
        large: index < 12,
        offset: Math.random(),
        speed: .64 + depth * .52 + Math.random() * .22,
        height: .14 + Math.random() * .69,
        phase: Math.random() * Math.PI * 2,
        drift: .05 + Math.random() * .19,
        radius: (.48 + depth ** 3 * 1.55) / size,
      };
    });

    const start = performance.now();
    const draw = (now: number) => {
      ctx.clearRect(0, 0, 1, 1);
      const elapsed = Math.max(0, now - start) / 1000;
      const fade = Math.min(1, elapsed / .14);
      // Integrate the changing wind speed so flakes never jump or reverse.
      const phase = elapsed * 2 * Math.PI / 2.8;
      const wind = elapsed * .82 + .19 * Math.sin(phase);
      for (const f of flakes) {
        // Wrap each flake independently at the transparent edges.
        const travel = wind * f.speed + f.offset;
        const x = travel % 1;
        const age = x / f.speed;
        // The gust reaches the right edge slightly later than the left.
        const wave = .5 + .5 * Math.cos(phase - 1.8 * x);
        const density = .18 + .82 * wave;
        const visibility = Math.min(1, Math.max(0, (density - f.threshold) * 8 + 1));
        if (!visibility) continue;
        const y = f.height + f.drift * age - (.07 + .14 * wave) * Math.sin(x * Math.PI)
          + .045 * Math.sin(8 * elapsed + f.phase) + .018 * Math.sin(15 * elapsed + f.phase);
        ctx.globalAlpha = fade * visibility * (.45 + .5 * f.depth) * Math.min(1, x * 9, (1 - x) * 6);
        if (f.large) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(f.phase + elapsed * (f.depth - .5) * 5);
          ctx.scale((5 + f.depth * 6) / size, (5 + f.depth * 6) / size);
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = .15;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let arm = 0; arm < 6; arm++) {
            ctx.moveTo(0, 0);
            ctx.lineTo(0, 1);
            ctx.moveTo(-.32, .77);
            ctx.lineTo(0, .45);
            ctx.lineTo(.32, .77);
            ctx.rotate(Math.PI / 3);
          }
          ctx.stroke();
          ctx.restore();
          continue;
        }
        ctx.beginPath();
        ctx.arc(x, y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      this.frame = requestAnimationFrame(draw);
    };
    this.frame = requestAnimationFrame(draw);
  }

  ngOnDestroy(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
  }
}
