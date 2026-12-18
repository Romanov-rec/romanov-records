// Package gifts_transport — подарочные сертификаты на сайте.
// Своей базы у сайта нет: сертификаты живут в Telegram-боте студии, сайт ходит туда через botsync.
// Покупка оплачивается через ЮKassa бота, после оплаты ЮKassa возвращает на /?gift=<токен>,
// и по токену сайт показывает купленный сертификат и картинку.
package gifts_transport

import (
	"context"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	transport_http "romanov/backend/internal/core/transport/http"
	transport_http_server "romanov/backend/internal/core/transport/http/server"
	transport_http_middleware "romanov/backend/internal/core/transport/middleware"
	"romanov/backend/internal/features/integrations/botsync"
)

type Bot interface {
	GiftProducts(ctx context.Context) (botsync.Response, error)
	BuyGift(ctx context.Context, p botsync.GiftPurchase) (botsync.Response, error)
	GiftStatus(ctx context.Context, token string) (botsync.Response, error)
	GiftImage(ctx context.Context, token string) (botsync.Response, error)
	CheckGift(ctx context.Context, code string, amount int) (botsync.GiftCheck, error)
}

type Handler struct {
	bot        Bot
	siteURL    string
	buyLimiter *transport_http_middleware.IPRateLimiter
	getLimiter *transport_http_middleware.IPRateLimiter
}

func NewHandler(bot Bot, siteURL string) *Handler {
	return &Handler{
		bot:        bot,
		siteURL:    strings.TrimRight(strings.TrimSpace(siteURL), "/"),
		buyLimiter: transport_http_middleware.NewIPRateLimiter(10, time.Minute),
		getLimiter: transport_http_middleware.NewIPRateLimiter(90, time.Minute),
	}
}

func (h *Handler) Routes() []transport_http_server.Route {
	return []transport_http_server.Route{
		{Method: http.MethodGet, Path: "/gifts/products", Handler: http.HandlerFunc(h.Products)},
		{Method: http.MethodPost, Path: "/gifts", Handler: h.buyLimiter.Middleware(http.HandlerFunc(h.Buy))},
		{Method: http.MethodPost, Path: "/gifts/check", Handler: h.getLimiter.Middleware(http.HandlerFunc(h.Check))},
		{Method: http.MethodGet, Path: "/gifts/{token}", Handler: h.getLimiter.Middleware(http.HandlerFunc(h.Status))},
		{Method: http.MethodGet, Path: "/gifts/{token}/image", Handler: h.getLimiter.Middleware(http.HandlerFunc(h.Image))},
	}
}

const botTimeout = 12 * time.Second

var tokenRe = regexp.MustCompile(`^[a-f0-9]{32}$`)

func errorJSON(w http.ResponseWriter, status int, msg string) {
	transport_http.WriteJSON(w, status, map[string]string{"error": msg})
}

// relay отдаёт ответ бота браузеру как есть (JSON или PNG).
func relay(w http.ResponseWriter, r botsync.Response, err error, cache string) {
	if err != nil {
		slog.Warn("gift bot request failed", "error", err)
		errorJSON(w, http.StatusBadGateway, "Сервис сертификатов временно недоступен. Позвоните нам: +7 985 022-75-54")
		return
	}
	ct := r.ContentType
	if ct == "" {
		ct = "application/json"
	}
	w.Header().Set("Content-Type", ct)
	w.Header().Set("Cache-Control", cache)
	w.WriteHeader(r.Status)
	_, _ = w.Write(r.Body)
}

func (h *Handler) Products(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), botTimeout)
	defer cancel()
	res, err := h.bot.GiftProducts(ctx)
	relay(w, res, err, "public, max-age=300")
}

type buyRequest struct {
	Product       string `json:"product"`
	Amount        int    `json:"amount"`
	RecipientName string `json:"recipient_name"`
	BuyerName     string `json:"buyer_name"`
	Phone         string `json:"phone"`
}

func (h *Handler) Buy(w http.ResponseWriter, r *http.Request) {
	var req buyRequest
	if err := transport_http.DecodeJSON(w, r, &req); err != nil {
		errorJSON(w, http.StatusBadRequest, "Неверный запрос")
		return
	}
	switch req.Product {
	case "black", "white", "green", "free":
	default:
		errorJSON(w, http.StatusBadRequest, "Выберите сертификат")
		return
	}
	if !strings.HasPrefix(req.Phone, "+") || len(strings.Map(keepDigits, req.Phone)) < 10 {
		errorJSON(w, http.StatusBadRequest, "Укажите телефон в формате +7… — на него придёт чек")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), botTimeout)
	defer cancel()
	res, err := h.bot.BuyGift(ctx, botsync.GiftPurchase{
		Product:       req.Product,
		Amount:        req.Amount,
		RecipientName: clip(req.RecipientName, 100),
		BuyerName:     clip(req.BuyerName, 100),
		Phone:         clip(req.Phone, 20),
		ReturnURL:     h.siteURL + "/?gift={token}",
	})
	relay(w, res, err, "no-store")
}

func (h *Handler) Status(w http.ResponseWriter, r *http.Request) {
	token := r.PathValue("token")
	if !tokenRe.MatchString(token) {
		errorJSON(w, http.StatusNotFound, "Сертификат не найден")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), botTimeout)
	defer cancel()
	res, err := h.bot.GiftStatus(ctx, token)
	relay(w, res, err, "no-store")
}

func (h *Handler) Image(w http.ResponseWriter, r *http.Request) {
	token := r.PathValue("token")
	if !tokenRe.MatchString(token) {
		errorJSON(w, http.StatusNotFound, "Сертификат не найден")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), botTimeout)
	defer cancel()
	res, err := h.bot.GiftImage(ctx, token)
	if err == nil && res.Status == http.StatusOK && r.URL.Query().Get("download") == "1" {
		w.Header().Set("Content-Disposition", `attachment; filename="romanov-records-certificate.png"`)
	}
	relay(w, res, err, "private, max-age=3600")
}

type checkRequest struct {
	Code   string `json:"code"`
	Amount int    `json:"amount"`
}

func (h *Handler) Check(w http.ResponseWriter, r *http.Request) {
	var req checkRequest
	if err := transport_http.DecodeJSON(w, r, &req); err != nil || strings.TrimSpace(req.Code) == "" {
		errorJSON(w, http.StatusBadRequest, "Введите код")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), botTimeout)
	defer cancel()
	res, err := h.bot.CheckGift(ctx, clip(req.Code, 20), max(req.Amount, 0))
	if err != nil {
		slog.Warn("gift check failed", "error", err)
		errorJSON(w, http.StatusBadGateway, "Не получилось проверить код. Можно отправить заявку — проверим вручную")
		return
	}
	transport_http.WriteJSON(w, http.StatusOK, res)
}

func keepDigits(r rune) rune {
	if r >= '0' && r <= '9' {
		return r
	}
	return -1
}

func clip(s string, n int) string {
	s = strings.TrimSpace(s)
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}
