"use client";

import { useCallback, useState } from "react";
import GiftBuyModal from "./GiftBuyModal";
import { BOT_USERNAME } from "./api";

// Две дороги к одной базе: оплата прямо на сайте или в боте студии
export default function GiftBuy() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <div className="gift-buy-row">
        <button type="button" className="btn-book gift-buy text-sm" onClick={() => setOpen(true)}>
          купить на сайте
        </button>
        <a className="gift-tg-link" href={`https://t.me/${BOT_USERNAME}?start=gift`} target="_blank" rel="noopener noreferrer">
          или в Telegram
        </a>
      </div>
      {/* монтируем заново при каждом открытии — форма начинается с чистого листа */}
      {open && <GiftBuyModal open onClose={close} />}
    </>
  );
}
