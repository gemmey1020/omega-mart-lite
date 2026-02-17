export const SUPPORTED_CONFIG_VERSIONS = ['1.0.0', '1.1.0'] as const

export interface Brand {
  name: string
  tagline: string
  locale: string
}

export interface Contact {
  whatsappPhoneE164: string
  businessName: string
}

export interface Money {
  currency: string
  deliveryFee: number
  taxPercent: number
}

export interface Theme {
  background: string
  surface: string
  text: string
  mutedText: string
  accent: string
  accent2: string
  hudGrid: boolean
  noise: boolean
  meshStops: string[]
}

export interface Tracking {
  events: string[]
  attributionKeys: string[]
}

export interface CatalogItem {
  id: string
  title: string
  price: number
  category: string
  image: string
  notePrompt: string
}

export interface Catalog {
  categories: string[]
  products: CatalogItem[]
}

export interface Copy {
  addToCart: string
  cart: string
  emptyCart: string
  openCart: string
  closeCart: string
  removeItem: string
  quantity: string
  subtotal: string
  delivery: string
  total: string
  checkout: string
}

export interface StoreConfig {
  configVersion: string
  brand: Brand
  contact: Contact
  money: Money
  theme: Theme
  tracking: Tracking
  catalog: Catalog
  copy: Copy
}
