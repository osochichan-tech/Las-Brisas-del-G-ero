// Doble de @floot/examples: la forma sale de la guía y de lo que hace Floot de verdad (visto en su código)
export const pending = Symbol("pending");
export const httpError = (status: number) => ({ httpError: status });
export type EnVivo = { publish(canal: string, datos: unknown): void; disconnect(): void };
export type Pantalla = { title: string; id?: string; description?: string; route?: string; backend?: Record<string, unknown>; storage?: Record<string, string>; realtime?: { userId?: string; script?: (rt: EnVivo) => void | (() => void) } };
export const defineScreens = (d: { backend?: Record<string, unknown>; screens: Pantalla[] }) => d;
