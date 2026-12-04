import { describe, expect, it } from 'vitest'
import { money } from './data'
import { normalizeProduct, unwrapList } from './api'

describe('API product normalization', () => {
  it('maps the Shoppex Nova product fields', () => {
    const product = normalizeProduct({
      id: 'p-1', slug: 'arc-lamp', name: 'Arc Lamp', price: '89.50', stock: 4,
      imageUrl: 'https://example.com/lamp.jpg', category: { name: 'Home' },
    })
    expect(product.id).toBe('p-1')
    expect(product.slug).toBe('arc-lamp')
    expect(product.price).toBe(89.5)
    expect(product.stock).toBe(4)
    expect(product.category).toBe('Home')
    expect(product.image).toBe('https://example.com/lamp.jpg')
  })

  it('handles common API list envelopes and empty values', () => {
    expect(unwrapList([{ id: 1 }])).toHaveLength(1)
    expect(unwrapList({ items: [{ id: 1 }] })).toHaveLength(1)
    expect(unwrapList({ data: { products: [{ id: 1 }] } })).toHaveLength(1)
    expect(unwrapList({ orders: [{ id: 1 }] })).toHaveLength(1)
    expect(unwrapList(null)).toEqual([])
  })
})

describe('currency formatting', () => {
  it('formats USD values', () => {
    expect(money(12.5)).toBe('$12.50')
  })
})
