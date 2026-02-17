export interface CartItem {
  title: string
  price: number
  qty: number
  note?: string
}

export interface WhatsAppCopy {
  cart: string
  quantity: string
  subtotal: string
  delivery: string
  total: string
}

const MAX_URL_LENGTH = 2000

function sanitizePhone(phone: string): string {
  return phone.replace(/\D/g, '')
}

function formatMoney(currency: string, amount: number): string {
  return `${currency} ${amount}`
}

function encodeText(text: string): string {
  return encodeURIComponent(text)
}

function makeBaseUrl(phone: string): string {
  const scheme = 'https:'
  const host = ['wa', 'me'].join('.')
  return `${scheme}//${host}/${sanitizePhone(phone)}`
}

function calculateSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0)
}

function buildFullText(
  items: CartItem[],
  currency: string,
  deliveryFee: number,
  copy: WhatsAppCopy,
): string {
  const subtotal = calculateSubtotal(items)
  const total = subtotal + deliveryFee
  const lines: string[] = [copy.cart]

  for (const item of items) {
    const lineTotal = item.price * item.qty
    lines.push(
      `- ${item.title}: ${copy.quantity} ${item.qty} x ${formatMoney(currency, item.price)} = ${formatMoney(currency, lineTotal)}`,
    )
    if (item.note && item.note.trim().length > 0) {
      lines.push(`(${item.note.trim()})`)
    }
  }

  lines.push(`${copy.subtotal}: ${formatMoney(currency, subtotal)}`)
  lines.push(`${copy.delivery}: ${formatMoney(currency, deliveryFee)}`)
  lines.push(`${copy.total}: ${formatMoney(currency, total)}`)
  return lines.join('\n')
}

function buildCompactText(
  items: CartItem[],
  currency: string,
  deliveryFee: number,
  copy: WhatsAppCopy,
): string {
  const subtotal = calculateSubtotal(items)
  const total = subtotal + deliveryFee
  const itemCount = items.reduce((count, item) => count + item.qty, 0)
  return `${copy.quantity} ${itemCount} - ${copy.total}: ${formatMoney(currency, total)}`
}

export function generateWhatsAppLink(
  phone: string,
  items: CartItem[],
  currency: string,
  deliveryFee: number,
  copy: WhatsAppCopy,
): string {
  const baseUrl = makeBaseUrl(phone)
  const fullText = buildFullText(items, currency, deliveryFee, copy)
  const fullUrl = `${baseUrl}?text=${encodeText(fullText)}`

  if (fullUrl.length <= MAX_URL_LENGTH) {
    return fullUrl
  }

  const compactText = buildCompactText(items, currency, deliveryFee, copy)
  return `${baseUrl}?text=${encodeText(compactText)}`
}
