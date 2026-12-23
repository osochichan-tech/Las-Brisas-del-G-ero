// Doble de @floot/examples: la forma sale de la guía; storage lo supongo hasta verlo en Floot
export const pending = Symbol("pending");
export const httpError = (status: number) => ({ httpError: status });
export type EnVivo = { publish(canal: string, datos: unknown): void; disconnect(): void };
export type Pantalla = { title: string; id?: string; description?: string; route?: string; backend?: Record<string, unknown>; storage?: { localStorage?: Record<string, string> }; realtime?: { userId?: string; script?: (rt: EnVivo) => void | (() => void) } };
export const defineScreens = (d: { backend?: Record<string, unknown>; screens: Pantalla[] }) => d;
