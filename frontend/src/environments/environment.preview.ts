import { environment as production } from './environment.production';

export const environment = {
  ...production,
  apiBaseUrl: typeof window === 'undefined' ? production.apiBaseUrl : window.location.origin,
} as const;
