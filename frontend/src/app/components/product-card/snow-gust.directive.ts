import { Directive, ElementRef, inject, OnDestroy } from '@angular/core';

@Directive({
  selector: 'article[appSnowGust]',
  host: { '(mouseenter)': 'blow()', '(mouseleave)': 'leave()' },
})
export class SnowGustDirective implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private frame = 0;

  private leavingAt: number | null = null;

  protected leave(): void {
    this.leavingAt = performance.now();
  }

  protected blow(): void {
    this.leavingAt = null;
    const canvas = this.host.nativeElement.querySelector<HTMLCanvasElement>('.snow-gust');
    if (!canvas?.clientWidth || this.frame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * Math.min(devicePixelRatio, 2));
    ctx.scale(canvas.width, canvas.width);
    ctx.fillStyle = '#fff';

    const makeFlakes = () => Array.from({ length: 260 }, (_, index) => {
      const depth = Math.random();
      return {
        depth,
        large: index < 12,
        start: Math.random() * .54,
        speed: .64 + depth * .52 + Math.random() * .22,
        height: .14 + Math.random() * .69,
        phase: Math.random() * Math.PI * 2,
        drift: .05 + Math.random() * .19,
        radius: (.48 + depth ** 3 * 1.55) / size,
      };
    });

    let flakes = makeFlakes();
    let start = performance.now();
    const draw = (now: number) => {
      ctx.clearRect(0, 0, 1, 1);
      const fade = this.leavingAt === null ? 1 : Math.max(0, 1 - (now - this.leavingAt) / 320);
      if (!fade) {
        canvas.width = canvas.height = 1;
        this.frame = 0;
        return;
      }
      if (now - start >= 2250) {
        flakes = makeFlakes();
        start = now;
      }
      const elapsed = (now - start) / 1000;
      for (const f of flakes) {
        const age = elapsed - f.start;
        if (age < 0) continue;
        // A shared gust lifts the snow, then gravity pulls each flake down.
        const x = age * f.speed + .055 * Math.sin(age * 4) - .025;
        if (x <= 0 || x >= 1) continue;
        const y = f.height + f.drift * age - .19 * Math.sin(x * Math.PI)
          + .045 * Math.sin(8 * age + f.phase) + .018 * Math.sin(15 * age + f.phase);
        ctx.globalAlpha = fade * (.45 + .5 * f.depth) * Math.min(1, x * 9, (1 - x) * 6);
        if (f.large) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(f.phase + age * (f.depth - .5) * 5);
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
