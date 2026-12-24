import { z } from "zod";
import superjson from "superjson";
import type { OrderStatus, ReservationStatus, ReviewStatus } from "../../helpers/schema";

export const schema = z.object({ kind: z.enum(["orders", "reservations", "reviews", "stats"]) });

export type AdminOrder = {
  id: number;
  customerName: string;
  phone: string;
  branch: string;
  mode: string;
  notes: string;
  items: { itemId: number; name: string; size: string | null; price: number; qty: number }[];
  total: number;
  status: OrderStatus;
  createdAt: Date;
};
export type AdminReservation = {
  id: number;
  name: string;
  phone: string;
  branch: string;
  reservedFor: Date;
  people: number;
  notes: string;
  status: ReservationStatus;
  createdAt: Date;
};
export type AdminReview = {
  id: number;
  name: string;
  rating: number;
  text: string;
  favoriteDish: string;
  status: ReviewStatus;
  aiNote: string;
  createdAt: Date;
};
export type AdminStats = {
  days: { day: string; pedidos: number; ventas: number }[];
  topDishes: { name: string; qty: number }[];
  totals: { pedidos: number; ventas: number; reservaciones: number; resenasPendientes: number };
};

export type OutputType =
  | { kind: "orders"; orders: AdminOrder[] }
  | { kind: "reservations"; reservations: AdminReservation[] }
  | { kind: "reviews"; reviews: AdminReview[] }
  | { kind: "stats"; stats: AdminStats };

export const getAdminData = async <K extends z.infer<typeof schema>["kind"]>(
  kind: K,
  init?: RequestInit,
): Promise<Extract<OutputType, { kind: K }>> => {
  const result = await fetch(`/_api/admin/data?kind=${kind}`, { method: "GET", ...init });
  const data = superjson.parse<OutputType | { error: string }>(await result.text());
  if (!result.ok || "error" in data) throw new Error("error" in data ? data.error : "Error del panel");
  return data as Extract<OutputType, { kind: K }>;
};

