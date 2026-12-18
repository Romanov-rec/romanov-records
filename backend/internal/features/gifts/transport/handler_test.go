package gifts_transport

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"romanov/backend/internal/features/integrations/botsync"
)

type fakeBot struct {
	bought    botsync.GiftPurchase
	statusFor string
}

func (b *fakeBot) GiftProducts(context.Context) (botsync.Response, error) {
	return botsync.Response{Status: 200, ContentType: "application/json", Body: []byte(`{"products":[]}`)}, nil
}
func (b *fakeBot) BuyGift(_ context.Context, p botsync.GiftPurchase) (botsync.Response, error) {
	b.bought = p
	return botsync.Response{Status: 200, ContentType: "application/json", Body: []byte(`{"status":"pending","pay_url":"https://yoomoney.ru/x","token":"` + strings.Repeat("a", 32) + `"}`)}, nil
}
func (b *fakeBot) GiftStatus(_ context.Context, token string) (botsync.Response, error) {
	b.statusFor = token
	return botsync.Response{Status: 200, ContentType: "application/json", Body: []byte(`{"status":"paid"}`)}, nil
}
func (b *fakeBot) GiftImage(context.Context, string) (botsync.Response, error) {
	return botsync.Response{Status: 200, ContentType: "image/png", Body: []byte("png")}, nil
}
func (b *fakeBot) CheckGift(context.Context, string, int) (botsync.GiftCheck, error) {
	return botsync.GiftCheck{OK: true, Code: "RR-AB12-CD34", Kind: "amount", Covers: 5000}, nil
}

func serve(h *Handler, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	for _, rt := range h.Routes() {
		mux.Handle(rt.Method+" "+rt.Path, rt.Handler)
	}
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	return rec
}

func TestBuyBuildsReturnURLAndValidates(t *testing.T) {
	bot := &fakeBot{}
	h := NewHandler(bot, "https://romanov-records.ru/")

	if rec := serve(h, "POST", "/gifts", `{"product":"gold","phone":"+79161234567"}`); rec.Code != 400 {
		t.Fatalf("unknown product: %d", rec.Code)
	}
	if rec := serve(h, "POST", "/gifts", `{"product":"black","phone":"89161234567"}`); rec.Code != 400 {
		t.Fatalf("phone without +: %d", rec.Code)
	}
	rec := serve(h, "POST", "/gifts", `{"product":"free","amount":15000,"recipient_name":"Саше","phone":"+79161234567"}`)
	if rec.Code != 200 || !strings.Contains(rec.Body.String(), "pay_url") {
		t.Fatalf("buy: %d %s", rec.Code, rec.Body)
	}
	if bot.bought.ReturnURL != "https://romanov-records.ru/?gift={token}" || bot.bought.Amount != 15000 || bot.bought.RecipientName != "Саше" {
		t.Fatalf("sent to bot: %#v", bot.bought)
	}
}

func TestStatusRejectsBadToken(t *testing.T) {
	bot := &fakeBot{}
	h := NewHandler(bot, "https://romanov-records.ru")
	if rec := serve(h, "GET", "/gifts/..%2Fadmin", ""); rec.Code != 404 || bot.statusFor != "" {
		t.Fatalf("bad token reached the bot: %d %q", rec.Code, bot.statusFor)
	}
	token := strings.Repeat("b", 32)
	if rec := serve(h, "GET", "/gifts/"+token, ""); rec.Code != 200 || bot.statusFor != token {
		t.Fatalf("status: %d %q", rec.Code, bot.statusFor)
	}
	rec := serve(h, "GET", "/gifts/"+token+"/image?download=1", "")
	if rec.Code != 200 || rec.Header().Get("Content-Type") != "image/png" || !strings.Contains(rec.Header().Get("Content-Disposition"), "attachment") {
		t.Fatalf("image: %d %v", rec.Code, rec.Header())
	}
	if rec := serve(h, "GET", "/gifts/products", ""); rec.Code != 200 {
		t.Fatalf("products: %d", rec.Code)
	}
}
