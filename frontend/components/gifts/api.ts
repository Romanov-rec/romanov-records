// Подарочные сертификаты: база в боте студии, сайт ходит туда через свой бэкенд (/api/v1/gifts)
const API = "/api/v1";

export type Design = "black" | "white" | "green" | "bronze" | "silver" | "gold" | "platinum";
export type ProductKey = "black" | "white" | "green" | "free";

export const PRODUCTS: { key: ProductKey; name: string; price: number | null; title: string | null; note: string }[] = [
  { key: "black", name: "Чёрная", price: 5000, title: "5 000 ₽", note: "на любые услуги студии" },
  { key: "white", name: "Белая", price: 10000, title: "10 000 ₽", note: "на любые услуги студии" },
  { key: "green", name: "Зелёная", price: 35000, title: "Трек под ключ", note: "запись, аранжировка, сведение и мастеринг" },
  { key: "free", name: "Своя сумма", price: null, title: null, note: "металл карты зависит от суммы" },
];

// Как на сервере: нижняя граница входит в уровень
export const TIERS: { min: number; design: Design; name: string }[] = [
  { min: 100000, design: "platinum", name: "Платиновая" },
  { min: 50000, design: "gold", name: "Золотая" },
  { min: 20000, design: "silver", name: "Серебряная" },
  { min: 0, design: "bronze", name: "Бронзовая" },
];
export const FREE_MIN = 1000;
export const FREE_MAX = 1000000;
export const tierFor = (amount: number) => TIERS.find((t) => amount >= t.min) ?? TIERS[TIERS.length - 1];

export const BOT_USERNAME = "romanov_records_bot";

export interface GiftState {
  status: "pending" | "paid" | "cancelled";
  amount: number;
  code?: string;
  design?: Design;
  kind?: "amount" | "service";
  title?: string;
  face_value?: number;
  balance?: number;
  state?: "active" | "redeemed" | "expired";
  valid_until?: string;
  recipient_name?: string | null;
}

export interface GiftCheck {
  ok: boolean;
  error?: string;
  code?: string;
  kind?: "amount" | "service";
  balance?: number;
  covers: number;
  left: number;
}

async function errorText(response: Response, fallback: string) {
  try {
    const data = await response.json();
    if (data && typeof data.error === "string" && data.error) return data.error;
  } catch {
    // не JSON — показываем общую фразу
  }
  return fallback;
}

// Цены и лимиты берём у бота (их меняют в админке); если он не ответил — показываем то, что в коде
export async function fetchProducts(): Promise<{ prices: Partial<Record<ProductKey, number>>; min: number; max: number } | null> {
  try {
    const response = await fetch(`${API}/gifts/products`);
    if (!response.ok) return null;
    const data = await response.json();
    const prices: Partial<Record<ProductKey, number>> = {};
    for (const p of data.products ?? []) if (typeof p.price === "number") prices[p.key as ProductKey] = p.price;
    return { prices, min: data.free_min ?? FREE_MIN, max: data.free_max ?? FREE_MAX };
  } catch {
    return null;
  }
}

export async function buyGift(body: {
  product: ProductKey;
  amount?: number;
  recipient_name: string;
  buyer_name: string;
  phone: string;
}): Promise<{ pay_url: string; token: string }> {
  const response = await fetch(`${API}/gifts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await errorText(response, "Не получилось создать оплату. Попробуйте ещё раз"));
  return response.json();
}

export async function fetchGift(token: string): Promise<GiftState> {
  const response = await fetch(`${API}/gifts/${encodeURIComponent(token)}`, { cache: "no-store" });
  if (!response.ok) throw new Error(await errorText(response, "Сертификат не найден"));
  return response.json();
}

export const giftImageURL = (token: string, download = false) =>
  `${API}/gifts/${encodeURIComponent(token)}/image${download ? "?download=1" : ""}`;

export async function checkGift(code: string, amount: number): Promise<GiftCheck> {
  const response = await fetch(`${API}/gifts/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, amount }),
  });
  if (!response.ok) throw new Error(await errorText(response, "Не получилось проверить код"));
  return response.json();
}
