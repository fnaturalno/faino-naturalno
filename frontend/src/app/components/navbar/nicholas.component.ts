import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, Injectable, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocaleService } from '../../i18n/locale.service';
import type { CatalogProduct } from '../../models/catalog.models';

@Injectable({ providedIn: 'root' })
class NicholasVisit {
  readonly due = Date.now() + 20_000;
  shown = false;
}

@Component({
  selector: 'app-nicholas',
  imports: [RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nicholas.component.html',
  styleUrl: './nicholas.component.css',
})
export class NicholasComponent {
  readonly products = input.required<readonly CatalogProduct[]>();
  protected readonly locale = inject(LocaleService);
  protected readonly choice = signal<CatalogProduct | null>(null);
  protected readonly greeting = signal('');
  protected readonly speaking = signal(false);
  private readonly visit = inject(NicholasVisit);
  protected readonly stars = Array.from({ length: 72 }, (_, i) => ({
    x: 3 + (i * 37) % 91,
    landing: ((i * 17) % 61 - 30) + 'px',
    delay: i * 28,
  }));
  protected readonly starfall = signal(false);
  protected readonly options = computed(() => this.products().filter(p => p.isAvailable !== false &&
    (p.cheapestVariantId || p.variants?.length)));
  private readonly ready = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (this.visit.shown) return;
      const remaining = Math.max(0, this.visit.due - Date.now());
      const stars = setTimeout(() => this.starfall.set(true), Math.max(0, remaining - 1500));
      const timer = setTimeout(() => this.ready.set(true), remaining);
      const finishStars = setTimeout(() => this.starfall.set(false), remaining + 2700);
      destroy.onDestroy(() => {
        clearTimeout(stars);
        clearTimeout(finishStars);
        clearTimeout(timer);
      });
    });
    effect(() => {
      if (!this.ready() || this.visit.shown) return;
      const options = this.options();
      if (!options.length) return;
      this.visit.shown = true;
      this.greeting.set('nicholasGreetings.' + Math.floor(Math.random() * 20));
      this.choice.set(options[Math.floor(Math.random() * options.length)]);
      const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3000;
      const timer = setTimeout(() => this.speaking.set(true), delay);
      destroy.onDestroy(() => clearTimeout(timer));
    });
  }
}
