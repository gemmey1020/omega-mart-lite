import { useEffect, useMemo, useState } from 'react'
import { ConfigProvider, useConfig } from './config/ConfigProvider'
import type { CatalogItem } from './config/schema'
import { CatalogGrid } from './features/catalog/CatalogGrid'
import { CartDrawer } from './features/cart/CartDrawer'
import {
  selectCartItemCount,
  selectCartSubtotal,
  toWhatsAppItems,
  useCartStore,
} from './features/cart/cartStore'
import {
  captureAttributionOnce,
  configureTracking,
  trackEvent,
} from './lib/tracking'
import { generateWhatsAppLink } from './lib/whatsapp'
import { SignatureLayer } from './ui/SignatureLayer'
import './App.css'

function AppShell() {
  const config = useConfig()
  const [cartState, dispatch] = useCartStore()
  const [isCartOpen, setIsCartOpen] = useState(false)

  useEffect(() => {
    document.title = config.brand.name
  }, [config.brand.name])

  useEffect(() => {
    configureTracking({ events: config.tracking.events, debug: false })
    captureAttributionOnce(config.tracking.attributionKeys)
  }, [config.tracking.attributionKeys, config.tracking.events])

  const cartItemCount = useMemo(() => selectCartItemCount(cartState), [cartState])
  const subtotal = useMemo(() => selectCartSubtotal(cartState), [cartState])
  const total = subtotal + config.money.deliveryFee
  const checkoutItems = useMemo(() => toWhatsAppItems(cartState), [cartState])

  const handleAddToCart = (product: CatalogItem) => {
    trackEvent('view_item', {
      product: {
        id: product.id,
        title: product.title,
        price: product.price,
      },
    })

    dispatch({ type: 'ADD_ITEM', payload: product })
    trackEvent('add_to_cart', {
      product: {
        id: product.id,
        title: product.title,
        price: product.price,
        qty: 1,
      },
    })
    trackEvent('view_cart', {
      cart: {
        itemCount: cartItemCount + 1,
        subtotal: subtotal + product.price,
        deliveryFee: config.money.deliveryFee,
        total: subtotal + product.price + config.money.deliveryFee,
      },
    })
    setIsCartOpen(true)
  }

  const handleOpenCartDrawer = () => {
    trackEvent('view_cart', {
      cart: {
        itemCount: cartItemCount,
        subtotal,
        deliveryFee: config.money.deliveryFee,
        total,
      },
    })
    setIsCartOpen(true)
  }

  const handleCheckout = () => {
    trackEvent('begin_checkout', {
      cart: {
        itemCount: cartItemCount,
        subtotal,
        deliveryFee: config.money.deliveryFee,
        total,
      },
    })

    const checkoutUrl = generateWhatsAppLink(
      config.contact.whatsappPhoneE164,
      checkoutItems,
      config.money.currency,
      config.money.deliveryFee,
      {
        cart: config.copy.cart,
        quantity: config.copy.quantity,
        subtotal: config.copy.subtotal,
        delivery: config.copy.delivery,
        total: config.copy.total,
      },
    )

    trackEvent('whatsapp_click', {
      cart: {
        itemCount: cartItemCount,
        subtotal,
        deliveryFee: config.money.deliveryFee,
        total,
      },
    })

    window.location.assign(checkoutUrl)
  }

  return (
    <SignatureLayer theme={config.theme}>
      <div id="app-root" className="app-shell">
        <div className="app-shell__header">
          <button
            type="button"
            className="app-shell__cart-toggle"
            onClick={handleOpenCartDrawer}
          >
            {`${config.copy.openCart} (${cartItemCount})`}
          </button>
        </div>

        <CatalogGrid
          products={config.catalog.products}
          currency={config.money.currency}
          addToCartLabel={config.copy.addToCart}
          onAdd={handleAddToCart}
        />

        <CartDrawer
          isOpen={isCartOpen}
          items={cartState.items}
          currency={config.money.currency}
          subtotal={subtotal}
          deliveryFee={config.money.deliveryFee}
          total={total}
          copy={config.copy}
          onClose={() => setIsCartOpen(false)}
          onIncreaseQty={(id) => dispatch({ type: 'INCREASE_QTY', payload: { id } })}
          onDecreaseQty={(id) => dispatch({ type: 'DECREASE_QTY', payload: { id } })}
          onRemoveItem={(id) => dispatch({ type: 'REMOVE_ITEM', payload: { id } })}
          onCheckout={handleCheckout}
        />
      </div>
    </SignatureLayer>
  )
}

function App() {
  return (
    <ConfigProvider>
      <AppShell />
    </ConfigProvider>
  )
}

export default App
