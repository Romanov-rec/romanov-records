"use client";

// Покупка сертификата на сайте. Оплата — через ЮKassa бота; после оплаты ЮKassa вернёт на /?gift=<токен>,
// там GiftReturn покажет карту с кодом, кнопку «Скачать картинку» и «Получить в Telegram».
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { formatRub, TEAL, typePhone } from "../booking/config";
import GiftCard from "./GiftCard";
import { buyGift, fetchProducts, FREE_MAX, FREE_MIN, PRODUCTS, tierFor, type ProductKey } from "./api";

const QUICK = [15000, 30000, 75000, 150000];
const nextYear = () => new Date().getFullYear() + 1;
const digitsOf = (value: string) => Number.parseInt(value.replace(/\D/g, ""), 10) || 0;

const input: CSSProperties = {
  width: "100%",
  background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.13)",
  borderRadius: 12,
  color: "#fff",
  padding: "0.7rem 1rem",
  fontSize: "0.93rem",
  fontFamily: '"BerlinType", sans-serif',
  outline: "none",
  boxSizing: "border-box",
};
const lbl: CSSProperties = {
  display: "block",
  fontFamily: '"BerlinType", sans-serif',
  color: "rgba(255,255,255,0.55)",
  fontSize: "0.8rem",
  marginBottom: "0.35rem",
};

export default function GiftBuyModal({ open, onClose, initial = "black" }: {
  open: boolean;
  onClose: () => void;
  initial?: ProductKey;
}) {
  const [product, setProduct] = useState<ProductKey>(initial);
  const [amountText, setAmountText] = useState("30 000");
  const [recipient, setRecipient] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState({ oferta: false, payment: false, privacy: false });
  const [prices, setPrices] = useState<Partial<Record<ProductKey, number>>>({});
  const [limits, setLimits] = useState({ min: FREE_MIN, max: FREE_MAX });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetchProducts().then((p) => {
      if (alive && p) { setPrices(p.prices); setLimits({ min: p.min, max: p.max }); }
    });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { alive = false; window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);

  if (!open) return null;

  const sel = PRODUCTS.find((p) => p.key === product)!;
  const amount = digitsOf(amountText);
  const free = product === "free";
  const tier = tierFor(amount);
  const price = free ? amount : (prices[product] ?? sel.price ?? 0);
  const design = free ? tier.design : (product as "black" | "white" | "green");
  const cardTitle = free ? (amount ? formatRub(amount) : "Своя сумма") : sel.title!;
  const amountOk = amount >= limits.min && amount <= limits.max;

  const pay = async () => {
    if (busy) return;
    setError("");
    if (free && !amountOk) return setError(`Сумма — от ${formatRub(limits.min)} до ${formatRub(limits.max)}`);
    if (name.trim().length < 2) return setError("Укажите ваше имя");
    if (!phone.startsWith("+") || phone.replace(/\D/g, "").length < 10) return setError("Укажите телефон — на него придёт чек");
    if (!Object.values(agreed).every(Boolean)) return setError("Отметьте, что ознакомились с документами");
    setBusy(true);
    try {
      const res = await buyGift({
        product,
        ...(free ? { amount } : {}),
        recipient_name: recipient.trim(),
        buyer_name: name.trim(),
        phone,
      });
      window.location.assign(res.pay_url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не получилось создать оплату");
      setBusy(false);
    }
  };

  return createPortal(
    <div className="gift-modal-backdrop" onClick={onClose}>
      <div className="gift-modal" role="dialog" aria-modal="true" aria-labelledby="gift-modal-title" onClick={(e) => e.stopPropagation()}>
        <div className="gift-modal-head">
          <h2 id="gift-modal-title">Сертификат</h2>
          <button type="button" className="gift-modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        </div>

        <GiftCard design={design} title={cardTitle} year={nextYear()} />

        <div className="gift-chips" role="radiogroup" aria-label="Сертификат">
          {PRODUCTS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={product === p.key}
              className={`gift-chip${product === p.key ? " is-on" : ""}`}
              onClick={() => setProduct(p.key)}
            >
              <span className={`gift-dot gift-dot-${p.key}`} aria-hidden />
              <span>
                {p.name}
                <small>{p.key === "free" ? "от 5 000 ₽" : p.key === "green" ? "трек под ключ" : formatRub(prices[p.key] ?? p.price!)}</small>
              </span>
            </button>
          ))}
        </div>

        <p className="gift-modal-note">
          {free
            ? `${tier.name} карта. Бронза до 20 000 ₽, серебро до 50 000 ₽, золото до 100 000 ₽, дальше платина`
            : product === "green"
              ? "Запись, аранжировка, сведение и мастеринг одного трека"
              : "На любые услуги студии. Сумму можно тратить частями"}
        </p>

        <div className="gift-modal-fields">
          {free && (
            <div>
              <label style={lbl} htmlFor="gift-amount">Сумма</label>
              <input
                id="gift-amount"
                inputMode="numeric"
                value={amountText}
                onChange={(e) => { const n = digitsOf(e.target.value); setAmountText(n ? n.toLocaleString("ru-RU") : ""); }}
                style={{ ...input, fontVariantNumeric: "tabular-nums" }}
              />
              <div className="gift-quick">
                {QUICK.map((q) => (
                  <button key={q} type="button" className={amount === q ? "is-on" : ""} onClick={() => setAmountText(q.toLocaleString("ru-RU"))}>
                    {formatRub(q)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <label style={lbl} htmlFor="gift-to">Кому — необязательно</label>
            <input id="gift-to" value={recipient} maxLength={100} onChange={(e) => setRecipient(e.target.value)} placeholder="Имя получателя" style={input} />
          </div>
          <div>
            <label style={lbl} htmlFor="gift-name">Ваше имя</label>
            <input id="gift-name" value={name} maxLength={100} autoComplete="name" onChange={(e) => setName(e.target.value)} style={input} />
          </div>
          <div>
            <label style={lbl} htmlFor="gift-phone">Телефон для чека</label>
            <input
              id="gift-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(typePhone(e.target.value))}
              placeholder="+7 999 000-00-00"
              style={input}
            />
          </div>
        </div>

        <fieldset className="booking-consents" disabled={busy}>
          <legend>Перед оплатой</legend>
          {([
            { id: "privacy", href: "/privacy.html", text: "Политикой обработки персональных данных" },
            { id: "oferta", href: "/oferta.html", text: "Публичной офертой" },
            { id: "payment", href: "/oplata-i-vozvrat.html", text: "условиями оплаты и возврата" },
          ] as const).map(({ id, href, text }) => (
            <div className="booking-consent" key={id}>
              <input
                id={`gift-consent-${id}`}
                type="checkbox"
                checked={agreed[id]}
                onChange={(e) => setAgreed((cur) => ({ ...cur, [id]: e.target.checked }))}
              />
              <label htmlFor={`gift-consent-${id}`}>
                Я ознакомлен(а) с <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
              </label>
            </div>
          ))}
          <p className="booking-consents-hint">
            Оплата картой или СБП через ЮKassa, чек придёт по SMS. После оплаты откроется страница с сертификатом:
            картинку с кодом можно скачать или получить в Telegram
          </p>
        </fieldset>

        <div className="gift-modal-total">
          <span>К оплате</span>
          <strong>{free && !amountOk ? "—" : formatRub(price)}</strong>
        </div>

        {error && <p role="alert" className="gift-modal-error">{error}</p>}

        <button type="button" className="gift-modal-pay" onClick={pay} disabled={busy} style={{ background: busy ? "rgba(29,184,166,0.5)" : TEAL }}>
          {busy ? "Переходим к оплате" : "Оплатить"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
