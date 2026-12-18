"use client";

// Покупатель вернулся с ЮKassa на /?gift=<токен>: ждём подтверждение оплаты и показываем сертификат
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { formatRub } from "../booking/config";
import GiftCard from "./GiftCard";
import { BOT_USERNAME, fetchGift, giftImageURL, type GiftState } from "./api";

const POLL_MS = 3000;
const POLL_LIMIT = 40; // ~2 минуты
const TOKEN_RE = /^[a-f0-9]{32}$/;

const noSubscribe = () => () => {};
const readToken = () => new URLSearchParams(window.location.search).get("gift") ?? "";

export default function GiftReturn() {
  const raw = useSyncExternalStore(noSubscribe, readToken, () => "");
  const [dismissed, setDismissed] = useState(false);
  const [gift, setGift] = useState<GiftState | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const token = !dismissed && TOKEN_RE.test(raw) ? raw : null;

  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      attempts += 1;
      try {
        const g = await fetchGift(token);
        if (stopped) return;
        setGift(g);
        if (g.status === "pending" && attempts < POLL_LIMIT) timer = setTimeout(check, POLL_MS);
      } catch {
        if (stopped) return;
        if (attempts < 3) timer = setTimeout(check, POLL_MS);
        else setFailed(true);
      }
    };
    check();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [token]);

  if (!token) return null;

  const close = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("gift");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    setDismissed(true);
  };

  const copy = async () => {
    if (!gift?.code) return;
    try { await navigator.clipboard.writeText(gift.code); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* нет доступа к буферу — код виден на экране */ }
  };

  const paid = gift?.status === "paid" && gift.code && gift.design;
  const until = gift?.valid_until ? gift.valid_until.split("-").reverse().join(".") : "";
  const year = gift?.valid_until ? Number(gift.valid_until.slice(0, 4)) : new Date().getFullYear() + 1;
  const title = gift?.kind === "service" ? "Трек под ключ" : (gift?.title ?? (gift?.face_value ? formatRub(gift.face_value) : ""));

  let body;
  if (paid) {
    body = (
      <>
        <GiftCard design={gift.design!} title={title.replace(/\u00a0/g, " ")} year={year} />
        <div className="gift-code">
          <div>
            <small>Код сертификата</small>
            <strong>{gift.code}</strong>
          </div>
          <button type="button" onClick={copy}>{copied ? "Скопировано" : "Скопировать"}</button>
        </div>
        <p className="gift-modal-note">
          {gift.recipient_name ? `Для: ${gift.recipient_name}. ` : ""}Действует до {until}. Чтобы воспользоваться, введите код при
          записи на сайте или в Telegram-боте, или назовите его по телефону{" "}
          <a href="tel:+79850227554">+7&nbsp;985&nbsp;022-75-54</a>
        </p>
        <div className="gift-return-actions">
          <a className="gift-modal-pay" href={giftImageURL(token, true)} download="romanov-records-certificate.png">
            Скачать картинку
          </a>
          <a className="gift-return-tg" href={`https://t.me/${BOT_USERNAME}?start=g_${token}`} target="_blank" rel="noopener noreferrer">
            Получить в Telegram
          </a>
        </div>
      </>
    );
  } else {
    const t = failed
      ? { h: "Не получилось проверить оплату", p: "Если деньги списались, позвоните нам: +7 985 022-75-54 — пришлём сертификат" }
      : gift?.status === "cancelled"
        ? { h: "Оплата не прошла", p: "Деньги не списаны. Можно попробовать ещё раз" }
        : gift?.status === "pending"
          ? { h: "Ждём подтверждение оплаты", p: "Если вы уже заплатили, сертификат появится здесь сам" }
          : { h: "Проверяем оплату", p: "Это займёт несколько секунд" };
    const waiting = !failed && gift?.status !== "cancelled";
    body = (
      <div className="gift-return-wait" role="status" aria-live="polite">
        {waiting && <span aria-hidden="true" className="payment-return-spinner" />}
        <h3>{t.h}</h3>
        <p>{t.p}</p>
      </div>
    );
  }

  return createPortal(
    <div className="gift-modal-backdrop" onClick={paid ? undefined : close}>
      <div className="gift-modal" role="dialog" aria-modal="true" aria-labelledby="gift-return-title" onClick={(e) => e.stopPropagation()}>
        <div className="gift-modal-head">
          <h2 id="gift-return-title">{paid ? "Сертификат готов" : "Сертификат"}</h2>
          <button type="button" className="gift-modal-close" onClick={close} aria-label="Закрыть">×</button>
        </div>
        {body}
      </div>
    </div>,
    document.body,
  );
}
