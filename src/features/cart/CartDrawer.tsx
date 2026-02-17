import type { Copy } from '../../config/schema'
import type { CartLineItem } from './cartStore'
import './CartDrawer.css'

interface CartDrawerProps {
  isOpen: boolean
  items: CartLineItem[]
  currency: string
  subtotal: number
  deliveryFee: number
  total: number
  copy: Copy
  onClose: () => void
  onIncreaseQty: (id: string) => void
  onDecreaseQty: (id: string) => void
  onRemoveItem: (id: string) => void
  onCheckout: () => void
}

function formatPrice(currency: string, amount: number): string {
  return `${currency} ${amount}`
}

export function CartDrawer({
  isOpen,
  items,
  currency,
  subtotal,
  deliveryFee,
  total,
  copy,
  onClose,
  onIncreaseQty,
  onDecreaseQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  return (
    <div className={`cart-drawer ${isOpen ? 'cart-drawer--open' : ''}`}>
      <button
        type="button"
        className="cart-drawer__backdrop"
        aria-label={copy.closeCart}
        onClick={onClose}
      />

      <aside className="cart-drawer__panel" role="dialog" aria-modal="true">
        <header className="cart-drawer__header">
          <p className="cart-drawer__title">{copy.cart}</p>
          <button
            type="button"
            className="cart-drawer__close"
            onClick={onClose}
          >
            {copy.closeCart}
          </button>
        </header>

        <div className="cart-drawer__body">
          {items.length === 0 ? (
            <p className="cart-drawer__empty">{copy.emptyCart}</p>
          ) : (
            <ul className="cart-items">
              {items.map((item) => (
                <li key={item.id} className="cart-item">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="cart-item__image"
                    loading="lazy"
                  />
                  <div className="cart-item__content">
                    <p className="cart-item__title">{item.title}</p>
                    <p className="cart-item__price">
                      {formatPrice(currency, item.price)}
                    </p>
                    <div className="cart-item__controls">
                      <span>{copy.quantity}</span>
                      <button
                        type="button"
                        className="cart-item__qty-button"
                        onClick={() => onDecreaseQty(item.id)}
                      >
                        -
                      </button>
                      <span>{item.qty}</span>
                      <button
                        type="button"
                        className="cart-item__qty-button"
                        onClick={() => onIncreaseQty(item.id)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="cart-item__remove"
                        onClick={() => onRemoveItem(item.id)}
                      >
                        {copy.removeItem}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="cart-drawer__footer">
          <div className="cart-totals">
            <div className="cart-totals__row">
              <span>{copy.subtotal}</span>
              <span>{formatPrice(currency, subtotal)}</span>
            </div>
            <div className="cart-totals__row">
              <span>{copy.delivery}</span>
              <span>{formatPrice(currency, deliveryFee)}</span>
            </div>
            <div className="cart-totals__row">
              <span>{copy.total}</span>
              <span>{formatPrice(currency, total)}</span>
            </div>
          </div>
          <button
            type="button"
            className="cart-drawer__checkout"
            onClick={onCheckout}
            disabled={items.length === 0}
          >
            {copy.checkout}
          </button>
        </footer>
      </aside>
    </div>
  )
}
