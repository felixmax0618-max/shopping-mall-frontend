const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/$/, '')
const TOKEN_KEY = 'shoppex-nova-access-token'

export const getToken = (): string | null => {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}

export const setToken = (token: string | null): void => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* Browser storage may be unavailable; API calls still report auth errors. */ }
}

export class ApiError extends Error {
  status: number
  payload: unknown
  constructor(message: string, status: number, payload: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body && !isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(`Cannot reach ${API_BASE}. Confirm that the NestJS API is running on port 3000 and that CORS allows http://localhost:5173.`, 0, null)
  }

  const text = await response.text()
  let payload: any = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = text }

  if (!response.ok) {
    const rawMessage = payload?.message ?? payload?.error ?? `API request failed (${response.status})`
    const message = Array.isArray(rawMessage) ? rawMessage.join(', ') : String(rawMessage)
    throw new ApiError(message, response.status, payload)
  }
  return payload as T
}

export type ApiProduct = Record<string, unknown>

const asText = (value: unknown, fallback = ''): string => typeof value === 'string' && value.trim() ? value : fallback
const asNumber = (value: unknown, fallback = 0): number => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export function normalizeProduct(raw: ApiProduct) {
  const categoryValue = raw.category
  const manufacturerValue = raw.manufacturer
  const images = Array.isArray(raw.images) ? raw.images : []
  const firstImage = images[0] as any
  const tags = Array.isArray(raw.tags) ? raw.tags : []
  return {
    id: asText(raw.id, asText(raw.slug, '')),
    slug: asText(raw.slug, asText(raw.id, '')),
    name: asText(raw.name, 'Untitled product'),
    category: typeof categoryValue === 'string' ? categoryValue : asText((categoryValue as any)?.name, asText((categoryValue as any)?.slug, 'Uncategorized')),
    manufacturer: typeof manufacturerValue === 'string' ? manufacturerValue : asText((manufacturerValue as any)?.name, asText((manufacturerValue as any)?.slug, 'Shoppex Nova')),
    price: asNumber(raw.price),
    oldPrice: raw.oldPrice == null ? undefined : asNumber(raw.oldPrice),
    image: asText(raw.imageUrl, asText(raw.image, asText(firstImage?.url, typeof firstImage === 'string' ? firstImage : ''))),
    tag: typeof tags[0] === 'string' ? tags[0] : undefined,
    description: asText(raw.description),
    stock: Math.max(0, asNumber(raw.stock ?? raw.inventory)),
  }
}

export function unwrapList(value: any): any[] {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== 'object') return []
  if (Array.isArray(value.items)) return value.items
  if (Array.isArray(value.products)) return value.products
  if (Array.isArray(value.results)) return value.results
  if (Array.isArray(value.orders)) return value.orders
  if (Array.isArray(value.categories)) return value.categories
  if (Array.isArray(value.manufacturers)) return value.manufacturers
  if (Array.isArray(value.data)) return value.data
  if (value.data && typeof value.data === 'object') return unwrapList(value.data)
  return []
}

export function unwrapObject<T = any>(value: any): T {
  if (value?.data && !Array.isArray(value.data) && typeof value.data === 'object') return value.data as T
  return value as T
}
