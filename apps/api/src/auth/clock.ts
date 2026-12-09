export interface AuthClock {
  now(): Date;
}

export const AUTH_CLOCK = Symbol('AUTH_CLOCK');

export const systemClock: AuthClock = {
  now: () => new Date(),
};
