import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ShoppingBag, Trash2, Plus, Minus, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatSum } from '../lib/api';

export function CartDrawer() {
  const { cartOpen, setCartOpen, cart, cartTotal, updateCartQty, removeFromCart, lang, t, user, setAuthOpen } =
    useApp();
  const navigate = useNavigate();

  if (!cartOpen) return null;

  const totalSavings = cart.reduce((sum, item) => {
    if (item.discount_price && item.discount_price < item.price) {
      return sum + (item.price - item.discount_price) * item.quantity;
    }
    return sum;
  }, 0);

  const handleCheckout = () => {
    setCartOpen(false);
    if (!user) {
      setAuthOpen(true);
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EDE4D3] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[var(--brand-primary)]" />
            <h2 className="font-bold text-lg">{t('cart')}</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#F7F3EB] font-bold text-[#5C4D42]">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          </div>
          <button onClick={() => setCartOpen(false)} className="p-1.5 rounded-full hover:bg-[#F7F3EB]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#F7F3EB] flex items-center justify-center text-[#8C7355]">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <p className="font-bold text-base">{t('emptyCart')}</p>
              <p className="text-sm text-[#7D6C5B] max-w-xs">{t('emptyCartSub')}</p>
            </div>
          ) : (
            cart.map((item) => {
              const title = lang === 'uz' ? item.title_uz : item.title_ru;
              const unit = item.discount_price ?? item.price;
              return (
                <div
                  key={item.book_id}
                  className="flex gap-3 p-3 rounded-2xl border border-[#EDE4D3] bg-[#FDFBF7]"
                >
                  <img
                    src={item.cover_url || '/uploads/covers/otkan-kunlar.svg'}
                    alt={title}
                    className="w-16 h-22 object-cover rounded-xl shrink-0 border border-[#E4D6BE]"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-sm line-clamp-1">{title}</h4>
                        <p className="text-xs text-[#7D6C5B]">{item.author}</p>
                      </div>
                      <button
                        onClick={() => void removeFromCart(item.book_id)}
                        className="text-[#9A8B7A] hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="flex items-center gap-1 bg-white border border-[#DFD2BC] rounded-lg p-0.5">
                        <button
                          onClick={() => void updateCartQty(item.book_id, item.quantity - 1)}
                          className="w-6 h-6 rounded hover:bg-[#F7F3EB] flex items-center justify-center"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                        <button
                          onClick={() => void updateCartQty(item.book_id, item.quantity + 1)}
                          disabled={item.quantity >= item.stock}
                          className="w-6 h-6 rounded hover:bg-[#F7F3EB] disabled:opacity-40 flex items-center justify-center"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-extrabold text-sm">{formatSum(unit * item.quantity, lang)}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-[#EDE4D3] bg-[#FDFBF7] space-y-3">
            {totalSavings > 0 && (
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                <span>{t('savings')}:</span>
                <span>-{formatSum(totalSavings, lang)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-base font-extrabold">
              <span>{t('total')}:</span>
              <span>{formatSum(cartTotal, lang)}</span>
            </div>
            <button
              onClick={handleCheckout}
              className="w-full py-3.5 rounded-xl text-white font-bold flex items-center justify-center gap-2 shadow-lg hover:opacity-95 transition"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t('checkout')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
