import { useReducer } from 'react'
import type { CatalogItem } from '../../config/schema'
import type { CartItem as WhatsAppCartItem } from '../../lib/whatsapp'

export interface CartLineItem {
  id: string
  title: string
  price: number
  image: string
  qty: number
}

export interface CartState {
  items: CartLineItem[]
}

export const initialCartState: CartState = {
  items: [],
}

export type CartAction =
  | { type: 'ADD_ITEM'; payload: CatalogItem }
  | { type: 'REMOVE_ITEM'; payload: { id: string } }
  | { type: 'INCREASE_QTY'; payload: { id: string } }
  | { type: 'DECREASE_QTY'; payload: { id: string } }

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const existingIndex = state.items.findIndex(
        (item) => item.id === action.payload.id,
      )

      if (existingIndex === -1) {
        return {
          items: [
            ...state.items,
            {
              id: action.payload.id,
              title: action.payload.title,
              price: action.payload.price,
              image: action.payload.image,
              qty: 1,
            },
          ],
        }
      }

      const updatedItems = state.items.map((item) =>
        item.id === action.payload.id ? { ...item, qty: item.qty + 1 } : item,
      )

      return { items: updatedItems }
    }

    case 'REMOVE_ITEM':
      return {
        items: state.items.filter((item) => item.id !== action.payload.id),
      }

    case 'INCREASE_QTY':
      return {
        items: state.items.map((item) =>
          item.id === action.payload.id ? { ...item, qty: item.qty + 1 } : item,
        ),
      }

    case 'DECREASE_QTY':
      return {
        items: state.items
          .map((item) =>
            item.id === action.payload.id ? { ...item, qty: item.qty - 1 } : item,
          )
          .filter((item) => item.qty > 0),
      }

    default:
      return state
  }
}

export function useCartStore() {
  return useReducer(cartReducer, initialCartState)
}

export function selectCartItemCount(state: CartState): number {
  return state.items.reduce((count, item) => count + item.qty, 0)
}

export function selectCartSubtotal(state: CartState): number {
  return state.items.reduce((sum, item) => sum + item.qty * item.price, 0)
}

export function toWhatsAppItems(state: CartState): WhatsAppCartItem[] {
  return state.items.map((item) => ({
    title: item.title,
    price: item.price,
    qty: item.qty,
  }))
}
