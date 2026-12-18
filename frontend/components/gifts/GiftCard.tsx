"use client";

// Живая карта сертификата — та же вёрстка, что картинка из бота: слева бренд и номинал, справа волна.
// Размеры в единицах --u (1% ширины карты), поэтому карта масштабируется целиком.
import { useEffect, useRef } from "react";
import type { Design } from "./api";
import { WAVE_PATH } from "./wave";

export default function GiftCard({ design, title, year, className = "" }: {
  design: Design;
  title: string;
  year: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => el.style.setProperty("--u", `${el.getBoundingClientRect().width / 100}px`);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className={`rr-gcard rr-gcard-${design} ${className}`} role="img" aria-label={`Подарочный сертификат ${title}`}>
      <div className="rr-gcard-left">
        <div className="rr-gcard-brand">
          <img src="/gifts/logo.png" alt="" draggable={false} />
          <span>Romanov Records</span>
        </div>
        <div className="rr-gcard-kind">Подарочный<br />сертификат</div>
        <div className={`rr-gcard-nom${title.length > 9 ? " rr-gcard-nom-mid" : ""}`}>{title}</div>
      </div>
      <div className="rr-gcard-plate">
        <div className="rr-gcard-year">{year}</div>
        <svg className="rr-gcard-wave" viewBox="8 150 846 430" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d={WAVE_PATH} />
        </svg>
      </div>
    </div>
  );
}
