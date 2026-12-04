export type Product = {
  id: string
  slug?: string
  name: string
  category: string
  manufacturer: string
  price: number
  oldPrice?: number
  image: string
  tag?: string
  description: string
  stock: number
}

export const money = (value: number): string => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
}).format(Number.isFinite(value) ? value : 0)
