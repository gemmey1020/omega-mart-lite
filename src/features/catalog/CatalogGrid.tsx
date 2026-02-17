import type { CatalogItem } from '../../config/schema'
import './CatalogGrid.css'

interface CatalogGridProps {
  products: CatalogItem[]
  currency: string
  addToCartLabel: string
  onAdd: (product: CatalogItem) => void
}

function formatPrice(currency: string, amount: number): string {
  return `${currency} ${amount}`
}

export function CatalogGrid({
  products,
  currency,
  addToCartLabel,
  onAdd,
}: CatalogGridProps) {
  return (
    <div className="catalog-grid">
      {products.map((product) => (
        <article key={product.id} className="catalog-card">
          <img
            className="catalog-card__image"
            src={product.image}
            alt={product.title}
            loading="lazy"
          />
          <div className="catalog-card__body">
            <p className="catalog-card__title">{product.title}</p>
            <p className="catalog-card__price">
              {formatPrice(currency, product.price)}
            </p>
            <button
              type="button"
              className="catalog-card__action"
              onClick={() => onAdd(product)}
            >
              {addToCartLabel}
            </button>
          </div>
        </article>
      ))}
    </div>
  )
}
