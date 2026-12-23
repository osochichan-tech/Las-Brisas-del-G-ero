// Doble: la forma sale de cómo la usaba pages/admin.tsx (el original no lo he leído)
import superjson from "superjson";
export type OutputType = { categories: { id: number; name: string; sizeLabels: string[] | null; items: { id: number; name: string; prices: number[]; isAvailable: boolean; isFeatured: boolean }[] }[] };
export const getAdminMenu = async (): Promise<OutputType> => superjson.parse(await (await fetch("/_api/admin/menu")).text());
