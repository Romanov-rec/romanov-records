package botsync

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
)

// ---------- Подарочные сертификаты ----------
// База сертификатов одна — в боте. Сайт продаёт их через ЮKassa бота
// и показывает купленный сертификат по токену из ссылки возврата.

// Response — ответ бота как есть: сайт отдаёт его браузеру без пересборки.
type Response struct {
	Status      int
	ContentType string
	Body        []byte
}

const maxBotResponse = 4 << 20 // картинка сертификата ~1 МБ

func (c *Client) call(ctx context.Context, method, path string, payload any) (Response, error) {
	if c == nil {
		return Response{}, fmt.Errorf("bot sync disabled")
	}
	var body io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			return Response{}, fmt.Errorf("marshal: %w", err)
		}
		body = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, body)
	if err != nil {
		return Response{}, fmt.Errorf("build request: %w", err)
	}
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	req.Header.Set(secretHeader, c.secret)
	resp, err := c.http.Do(req)
	if err != nil {
		return Response{}, fmt.Errorf("%s %s: %w", method, path, err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxBotResponse))
	if err != nil {
		return Response{}, fmt.Errorf("read %s: %w", path, err)
	}
	return Response{Status: resp.StatusCode, ContentType: resp.Header.Get("Content-Type"), Body: data}, nil
}

// GiftPurchase — что выбрал покупатель на сайте.
type GiftPurchase struct {
	Product       string `json:"product"`
	Amount        int    `json:"amount,omitempty"`
	RecipientName string `json:"recipient_name,omitempty"`
	BuyerName     string `json:"buyer_name,omitempty"`
	Phone         string `json:"phone"`
	// Куда ЮKassa вернёт после оплаты; бот подставит токен вместо {token}
	ReturnURL string `json:"return_url"`
}

func (c *Client) GiftProducts(ctx context.Context) (Response, error) {
	return c.call(ctx, http.MethodGet, "/api/integrations/site/gifts/products", nil)
}

func (c *Client) BuyGift(ctx context.Context, p GiftPurchase) (Response, error) {
	return c.call(ctx, http.MethodPost, "/api/integrations/site/gifts", p)
}

func (c *Client) GiftStatus(ctx context.Context, token string) (Response, error) {
	return c.call(ctx, http.MethodGet, "/api/integrations/site/gifts/"+url.PathEscape(token), nil)
}

func (c *Client) GiftImage(ctx context.Context, token string) (Response, error) {
	return c.call(ctx, http.MethodGet, "/api/integrations/site/gifts/"+url.PathEscape(token)+"/image", nil)
}

// GiftCheck — сколько покроет сертификат. Kind: amount (сумма) или service («Трек под ключ»).
type GiftCheck struct {
	OK      bool   `json:"ok"`
	Error   string `json:"error,omitempty"`
	Code    string `json:"code,omitempty"`
	Kind    string `json:"kind,omitempty"`
	Title   string `json:"title,omitempty"`
	Balance int    `json:"balance,omitempty"`
	Covers  int    `json:"covers"`
	Left    int    `json:"left"`
}

func (c *Client) CheckGift(ctx context.Context, code string, amount int) (GiftCheck, error) {
	var out GiftCheck
	r, err := c.call(ctx, http.MethodPost, "/api/integrations/site/gift-check", map[string]any{"code": code, "amount": amount})
	if err != nil {
		return out, err
	}
	if r.Status != http.StatusOK {
		return out, fmt.Errorf("bot answered %d", r.Status)
	}
	if err := json.Unmarshal(r.Body, &out); err != nil {
		return out, fmt.Errorf("decode gift check: %w", err)
	}
	return out, nil
}
