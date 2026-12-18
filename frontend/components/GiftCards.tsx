// ROMANOV RECORDS — Подарочные сертификаты
// Купить можно в боте студии: ссылка открывает чат, бот показывает карты и кнопку выбора,
// после оплаты присылает картинку с кодом. Через чат — чтобы бот точно мог написать покупателю.
const BUY_URL = "https://t.me/romanov_records_bot?start=gift";

const OPTIONS = [
  { id: "black", name: "Чёрная", price: "5 000 ₽", note: "на любые услуги студии" },
  { id: "white", name: "Белая", price: "10 000 ₽", note: "на любые услуги студии" },
  { id: "green", name: "Зелёная", price: "Трек под ключ", note: "запись, аранжировка, сведение и мастеринг" },
  { id: "free", name: "Своя сумма", price: "от 1 000 ₽", note: "бронза, серебро, золото или платина — по сумме" },
] as const;

// Веер карт: сзади золотая (своя сумма), спереди белая
const FAN = [
  { src: "/gifts/card-gold.webp", alt: "Золотая карта — своя сумма", style: { left: "2%", top: "4%", transform: "rotate(-9deg)" } },
  { src: "/gifts/card-black.webp", alt: "Чёрная карта — 5 000 ₽", style: { left: "18%", top: "18%", transform: "rotate(-3deg)" } },
  { src: "/gifts/card-green.webp", alt: "Зелёная карта — трек под ключ", style: { left: "8%", top: "40%", transform: "rotate(4deg)" } },
  { src: "/gifts/card-white.webp", alt: "Белая карта — 10 000 ₽", style: { left: "26%", top: "52%", transform: "rotate(-2deg)" } },
];

export default function GiftCards() {
  return (
    <section id="gifts" className="relative py-20 px-4 sm:px-8">
      <div className="gifts-section-title flex justify-center mb-12" style={{ paddingTop: "2rem" }}>
        <h2
          className="section-title font-heading font-black text-white uppercase"
          style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)", letterSpacing: "0.06em" }}
        >
          Сертификаты
        </h2>
      </div>

      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Карты */}
        <div className="gift-fan">
          {FAN.map((c) => (
            <img key={c.src} src={c.src} alt={c.alt} draggable={false} loading="lazy" style={c.style} />
          ))}
        </div>

        {/* Что внутри и как купить */}
        <div className="gift-panel rounded-3xl p-7">
          <h3 className="font-heading font-black text-xl leading-tight uppercase" style={{ letterSpacing: "0.02em" }}>
            Подарите время в студии
          </h3>
          <p className="gift-lead">
            Сертификат приходит в Telegram картинкой с кодом — её можно сразу переслать. Действует год, сумму можно
            тратить частями.
          </p>

          <ul className="gift-list">
            {OPTIONS.map((o) => (
              <li key={o.id}>
                <span className={`gift-dot gift-dot-${o.id}`} aria-hidden />
                <span className="gift-name">
                  {o.name}
                  <small>{o.note}</small>
                </span>
                <span className="gift-price">{o.price}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-4 flex-wrap mt-6">
            <a className="btn-book gift-buy text-sm" href={BUY_URL} target="_blank" rel="noopener noreferrer">
              купить в telegram
            </a>
            <span className="gift-how">
              Чтобы воспользоваться — введи код при записи в боте или назови его по телефону{" "}
              <a href="tel:+79850227554">+7&nbsp;985&nbsp;022-75-54</a>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
