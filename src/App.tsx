import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle, ArrowRight, Box, CheckCircle2, ChevronRight, Clock3,
  Grid3X3, Headphones, LockKeyhole, Menu, Minus, Plus, RotateCcw, Search,
  ShieldCheck, ShoppingBag, SlidersHorizontal, Truck, UserRound, X,
} from 'lucide-react'
import { api, getToken, normalizeProduct, setToken, unwrapList, unwrapObject } from './api'
import { money, type Product } from './data'
import Admin from './Admin'

type CartLine = { productId: string; quantity: number; product?: Product }
type PaymentMethod = 'stripe' | 'paypal' | 'crypto'
type LastOrder = { orderId: string; paymentId?: string; total?: number; provider?: string; payment?: any; createdAt: string }

const paymentMethods: { id: PaymentMethod; provider: string; name: string; detail: string; tag?: string }[] = [
  { id: 'stripe', provider: 'STRIPE', name: 'Credit or debit card', detail: 'Secure hosted checkout · Stripe sandbox', tag: 'RECOMMENDED' },
  { id: 'paypal', provider: 'PAYPAL', name: 'PayPal', detail: 'Pay through the PayPal sandbox' },
  { id: 'crypto', provider: 'CRYPTO_GATEWAY', name: 'USDT cryptocurrency', detail: 'NOWPayments sandbox · USDT TRC20' },
]

function readLastOrder(): LastOrder | null {
  try {
    const value = localStorage.getItem('shoppex-nova-last-order')
    return value ? JSON.parse(value) as LastOrder : null
  } catch { return null }
}

function getCartLines(raw: any): CartLine[] {
  return unwrapList(raw?.items ?? raw).map((item: any) => ({
    productId: String(item.productId ?? item.product?.id ?? ''),
    quantity: Math.max(0, Number(item.quantity) || 0),
    product: item.product ? normalizeProduct(item.product) : undefined,
  })).filter(line => line.productId && line.quantity > 0)
}

function getPaymentUrl(payment: any): string | undefined {
  const data = unwrapObject<any>(payment)
  const direct = data?.checkoutUrl ?? data?.checkout_url ?? data?.approvalUrl ?? data?.approval_url ?? data?.invoiceUrl ?? data?.invoice_url ?? data?.paymentUrl ?? data?.payUrl
  if (typeof direct === 'string' && /^https:\/\//i.test(direct)) return direct
  const links = Array.isArray(data?.links) ? data.links : []
  const approval = links.find((link: any) => String(link.rel).toLowerCase() === 'approve')?.href
  return typeof approval === 'string' && /^https:\/\//i.test(approval) ? approval : undefined
}

function getPaymentId(payment: any): string | undefined {
  const data = unwrapObject<any>(payment)
  const id = data?.id ?? data?.paymentId
  return id == null ? undefined : String(id)
}

function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [token, setAuthToken] = useState<string | null>(() => getToken())
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All departments')
  const [sort, setSort] = useState('featured')
  const [pageSize, setPageSize] = useState(9)
  const [page, setPage] = useState(1)
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [reloadCatalog, setReloadCatalog] = useState(0)
  const navigate = useNavigate()

  // 알림 자동 소멸 (4초 후 사라짐)
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => {
      setNotice('')
    }, 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  // 카탈로그 에러 자동 소멸 (5초 후 사라짐)
  useEffect(() => {
    if (!catalogError) return
    const timer = window.setTimeout(() => {
      setCatalogError('')
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [catalogError])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const providerReturn = params.has('session_id') || params.has('token') || params.has('PayerID') || params.get('payment') === 'success' || params.get('payment') === 'cancelled'
    if (providerReturn && readLastOrder()) {
      navigate(params.get('payment') === 'cancelled' ? '/payment/cancel' : '/payment/pending', { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    let active = true
    setLoadingProducts(true)
    setCatalogError('')
    async function load() {
      try {
        const rawProducts = await api<any>('/products?limit=100&page=1')
        const list = unwrapList(rawProducts).map((item: any) => normalizeProduct(item)).filter((item: Product) => item.id)
        if (!active) return
        setProducts(list)
        const fromProducts = Array.from(new Set(list.map((item: Product) => item.category).filter(Boolean)))
        setCategories(fromProducts)
        try {
          const rawCategories = await api<any>('/products/categories')
          const remote = unwrapList(rawCategories).map((item: any) => String(item.name ?? item.slug ?? '')).filter(Boolean)
          if (active && remote.length) setCategories(remote)
        } catch {
          // Categories are optional for the storefront; derive them from live products.
        }
      } catch (error) {
        if (active) setCatalogError(error instanceof Error ? error.message : 'Unable to load the product catalog.')
      } finally {
        if (active) setLoadingProducts(false)
      }
    }
    void load()
    return () => { active = false }
  }, [reloadCatalog])

  const refreshCart = useCallback(async () => {
    if (!token) { setCart([]); return }
    const raw = await api<any>('/cart')
    setCart(getCartLines(raw))
  }, [token])

  const trackRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = trackRef.current
    if (!el) return

    el.style.scrollBehavior = 'auto'
    let rafId = 0

    const tick = () => {
      if (el.scrollWidth > 0) {
        el.scrollLeft += 0.7
        const half = el.scrollWidth / 2
        if (el.scrollLeft >= half) el.scrollLeft -= half
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  useEffect(() => {
    let active = true
    if (!token) { setCart([]); return }
    api<any>('/cart').then(raw => { if (active) setCart(getCartLines(raw)) })
      .catch(error => { if (active) setNotice(error instanceof Error ? error.message : 'Could not load your cart.') })
    return () => { active = false }
  }, [token])

  const addToCart = useCallback(async (product: Product, quantity = 1) => {
    if (!token) { setNotice('Please sign in before adding products to your cart.'); return }
    try {
      await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId: product.id, quantity }) })
      await refreshCart()
      setNotice(`${product.name} added to your cart.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not add this product.')
    }
  }, [token, refreshCart])

  const changeCart = useCallback(async (productId: string, quantity: number) => {
    if (!token) return
    try {
      if (quantity <= 0) {
        await api(`/cart/items/${encodeURIComponent(productId)}`, { method: 'DELETE' })
      } else {
        await api(`/cart/items/${encodeURIComponent(productId)}`, { method: 'PATCH', body: JSON.stringify({ quantity }) })
      }
      await refreshCart()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not update your cart.')
    }
  }, [token, refreshCart])

  const visibleProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const list = products.filter(product =>
      (category === 'All departments' || product.category === category) &&
      (!inStockOnly || product.stock > 0) &&
      (!normalizedSearch || `${product.name} ${product.category} ${product.manufacturer} ${product.description}`.toLowerCase().includes(normalizedSearch)),
    )
    if (sort === 'price-low') list.sort((a, b) => a.price - b.price)
    if (sort === 'price-high') list.sort((a, b) => b.price - a.price)
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [products, category, inStockOnly, search, sort])

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / pageSize))
  const pageProducts = visibleProducts.slice((page - 1) * pageSize, page * pageSize)
  const productById = useMemo(() => new Map(products.map(product => [product.id, product] as const)), [products])
  const cartWithProducts = cart.map(line => ({ ...line, product: line.product ?? productById.get(line.productId) }))
  const cartCount = cart.reduce((total, line) => total + line.quantity, 0)
  const subtotal = cartWithProducts.reduce((total, line) => total + (line.product?.price ?? 0) * line.quantity, 0)

  const handleAuthenticated = (newToken: string) => {
    setToken(newToken)
    setAuthToken(newToken)
    setNotice('You are signed in.')
  }
  const logout = () => {
    setToken(null)
    setAuthToken(null)
    setCart([])
    setNotice('You have signed out.')
  }
  const photos = [
    "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1500&q=90",
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1400&q=80",
    "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1400&q=80",
  ]

  return <div className="app-shell">
    <div className="utility-bar"><div className="container utility-inner">
      <div className="utility-left"><span><Truck size={13} /> Secure delivery across the US</span><i /><span>Thoughtfully chosen. Made to last.</span></div>
      <div className="utility-right"><span className="currency-static">USD · United States</span>{token ? <button onClick={logout}>Sign out</button> : <Link to="/account">Sign in / Register</Link>}<Link to="/orders">My orders</Link></div>
    </div></div>

    <header className="site-header"><div className="container header-main">
      <button className="mobile-menu icon-button" onClick={() => setMobileOpen(value => !value)} aria-label="Toggle navigation">{mobileOpen ? <X /> : <Menu />}</button>
      <Link to="/" className="brand" aria-label="Shoppex Nova home"><span className="brand-mark"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span><span>shoppex<span className="brand-period">.</span><small>NOVA COMMERCE</small></span></Link>
      <label className="header-search" style={{ marginLeft: "12vh" }}>
        <Search size={18} />
        <input value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Search products, collections..." aria-label="Search products" />
        <kbd>⌘ K</kbd>
      </label>
      <div className="header-actions"><Link to="/account" className="header-account"><UserRound size={19} /><span>Account</span></Link><Link to="/cart" className="cart-link"><span className="cart-icon"><ShoppingBag size={20} /><b>{cartCount}</b></span><span>Shopping cart<small>{money(subtotal)}</small></span></Link></div>
    </div>
      <nav className={`category-nav ${mobileOpen ? 'is-open' : ''}`}><div className="container nav-inner">
        <NavLink to="/" end onClick={() => { setCategory('All departments'); setMobileOpen(false) }}>Discover</NavLink>
        {categories.map(item => <button key={item} className={category === item ? 'nav-active' : ''} onClick={() => { setCategory(item); setPage(1); setMobileOpen(false); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }) }}>{item}</button>)}
        {/* <a href="#story" onClick={() => setMobileOpen(false)}>Our story</a> */}
        <NavLink to="/orders">Order tracking</NavLink>
        {/* <NavLink to="/admin" className="admin-nav admin-entry">Admin</NavLink> */}
      </div></nav>
    </header>

    {notice && <div className="toast" role="status"><CheckCircle2 size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={14} /></button></div>}

    <Routes>
      <Route path="/" element={<>
        <main className="container storefront">
          <div className="breadcrumb"><Link to="/">Home</Link><ChevronRight size={13} /><span>{category === 'All departments' ? 'Discover' : category}</span></div>
          <section className="welcome-banner">
            <div className="welcome-copy"><span className="eyebrow">THE SHOPPEX NOVA EDIT</span><h1>Everyday essentials.<br /><em>Elevated.</em></h1><p>Discover considered pieces for the way you live, work and unwind. Thoughtful design, quality you can feel.</p><a className="button button-dark" href="#catalog">Explore the collection <ArrowRight size={16} /></a></div>
            <div className="welcome-photo">
              <div ref={trackRef} className="marquee-track">
                {[...photos, ...photos].map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt="Warm, carefully curated modern living space"
                  />
                ))}
              </div>
              <span>DESIGNED FOR THE EVERYDAY</span>
            </div>
            <div className="banner-index"><b>01</b><span>—</span><span>THE NOVA EDIT</span></div>
          </section>
          <section className="service-strip"><div><Truck /><span><b>Reliable delivery</b><small>Clear shipping at checkout</small></span></div><div><ShieldCheck /><span><b>Secure payments</b><small>Protected provider checkout</small></span></div><div><RotateCcw /><span><b>Order transparency</b><small>Track payment status</small></span></div><div><Headphones /><span><b>Here to help</b><small>Support when you need it</small></span></div></section>

          <section className="catalog-layout" id="catalog"><aside className="sidebar">
            <div className="side-section"><h3>Departments</h3><button className={`side-link ${category === 'All departments' ? 'selected' : ''}`} onClick={() => { setCategory('All departments'); setPage(1) }}><span className="side-square" />All departments<small>{products.length}</small></button>{categories.map(item => <button key={item} className={`side-link ${category === item ? 'selected' : ''}`} onClick={() => { setCategory(item); setPage(1) }}><span className="side-square" />{item}<small>{products.filter(product => product.category === item).length}</small></button>)}</div>
            <div className="side-section"><h3>Availability</h3><label className="check-row"><input type="checkbox" checked={inStockOnly} onChange={event => { setInStockOnly(event.target.checked); setPage(1) }} /> In stock only</label><p className="filter-note">{products.filter(product => product.stock > 0).length} products available</p></div>
            <div className="side-promo"><span>THE NOVA STANDARD</span><h4>Less, but<br /><em>better.</em></h4><p>Useful objects. Considered design. Everyday value.</p><a href="#story">Our point of view <ArrowRight size={13} /></a></div>
          </aside>
            <div className="catalog-main"><div className="catalog-heading"><div><div className="eyebrow">CURATED FOR YOU</div><h2>{category === 'All departments' ? 'Explore the collection' : category}</h2><p>Find the pieces that make everyday feel exceptional.</p></div><span className="result-count">{visibleProducts.length} products</span></div>
              <div className="catalog-toolbar"><div className="toolbar-left"><SlidersHorizontal size={16} /><span>Sort by</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option></select><span className="display-label">Show</span><select value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}><option value={6}>6</option><option value={9}>9</option><option value={12}>12</option></select><span>per page</span></div><div className="view-toggle"><button className={layout === 'grid' ? 'active' : ''} onClick={() => setLayout('grid')} aria-label="Grid view"><Grid3X3 size={18} /></button><button className={layout === 'list' ? 'active' : ''} onClick={() => setLayout('list')} aria-label="List view"><span className="list-icon">☷</span></button></div></div>
              {loadingProducts ? <div className="empty-state"><Clock3 /><h3>Loading the live catalog…</h3><p>Connecting to your Shoppex Nova API.</p></div> : catalogError ? <div className="empty-state error-state"><AlertCircle /><h3>We couldn't load the catalog</h3><p>{catalogError}</p><button className="button button-dark" onClick={() => setReloadCatalog(value => value + 1)}>Try again <ArrowRight size={15} /></button></div> : pageProducts.length ? <div className={`product-grid ${layout === 'list' ? 'list-view' : ''}`}>{pageProducts.map(product => <ProductCard key={product.id} product={product} add={addToCart} />)}</div> : <div className="empty-state"><Search /><h3>No products found</h3><p>Try a different search or department.</p><button className="button button-outline" onClick={() => { setSearch(''); setCategory('All departments'); setInStockOnly(false); setPage(1) }}>Clear filters</button></div>}
              {totalPages > 1 && <div className="pagination"><span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, visibleProducts.length)} of {visibleProducts.length}</span><div><button disabled={page === 1} onClick={() => setPage(value => Math.max(1, value - 1))} aria-label="Previous page">‹</button>{Array.from({ length: totalPages }, (_, index) => <button key={index} className={page === index + 1 ? 'current' : ''} onClick={() => setPage(index + 1)}>{index + 1}</button>)}<button disabled={page === totalPages} onClick={() => setPage(value => Math.min(totalPages, value + 1))} aria-label="Next page">›</button></div></div>}
            </div></section>
          <section className="story-section" id="story"><div className="story-image"><img src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85" alt="Calm, thoughtfully designed interior" /></div><div className="story-copy"><span className="eyebrow">A MORE CONSIDERED WAY TO SHOP</span><h2>Good design<br />earns its <em>place.</em></h2><p>Shoppex Nova brings together useful products, simple discovery and a secure checkout experience — all connected to one commerce platform.</p><a href="#catalog" className="text-link">Discover the collection <ArrowRight size={15} /></a></div></section>
        </main><Footer />
      </>} />
      <Route path="/product/:id" element={<ProductDetail products={products} add={addToCart} />} />
      <Route path="/cart" element={<Cart cart={cartWithProducts} change={changeCart} subtotal={subtotal} />} />
      <Route path="/checkout" element={<Checkout cart={cartWithProducts} subtotal={subtotal} token={token} refreshCart={refreshCart} />} />
      <Route path="/payment/:status" element={<PaymentResult />} />
      <Route path="/account" element={<Account onAuthenticated={handleAuthenticated} />} />
      <Route path="/orders" element={<Orders token={token} />} />
      <Route path="/admin/*" element={<Admin />} />
      <Route path="*" element={<main className="not-found"><h1>Page not found</h1><Link className="button button-dark" to="/">Back to shop</Link></main>} />
    </Routes>
  </div>
}

function ProductCard({ product, add }: { product: Product; add: (product: Product, quantity?: number) => void }) {
  return <article className="product-card"><div className="product-image"><Link to={`/product/${encodeURIComponent(product.slug || product.id)}`}><img src={product.image || 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=80'} alt={product.name} loading="lazy" /></Link>{product.tag && <span className="product-tag">{product.tag}</span>}{product.stock <= 0 && <span className="sold-out">Out of stock</span>}<button className="quick-add" onClick={() => add(product, 1)} disabled={product.stock <= 0}>{product.stock > 0 ? <><Plus size={15} /> Add to cart</> : 'Unavailable'}</button></div><div className="product-meta"><div><span className="product-category">{product.category} · {product.manufacturer}</span><Link to={`/product/${encodeURIComponent(product.slug || product.id)}`}><h3>{product.name}</h3></Link><div className="rating"><span>SHOPPEX NOVA</span></div></div><div className="product-price"><b>{money(product.price)}</b>{product.oldPrice != null && product.oldPrice > product.price && <del>{money(product.oldPrice)}</del>}</div></div></article>
}

function Footer() {
  return <footer className="footer"><div className="container"><div className="footer-main"><div><Link to="/" className="brand"><span className="brand-mark"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span><span>shoppex<span className="brand-period">.</span><small>NOVA COMMERCE</small></span></Link><p>A thoughtful storefront experience, powered by the Shoppex Nova commerce backend.</p></div><div><h4>Discover</h4><Link to="/">Shop all</Link><a href="#story">Our story</a></div><div><h4>Your account</h4><Link to="/account">Sign in / Register</Link><Link to="/orders">Order history</Link><Link to="/cart">Shopping cart</Link></div><div><h4>Secure shopping</h4><p>Payments are processed by the configured sandbox provider. Final order and payment status always come from the backend.</p></div></div><div className="footer-bottom"><span>© 2026 Shoppex Nova. All rights reserved.</span><span>Sandbox / test environment</span></div></div></footer>
}

function ProductDetail({ products, add }: { products: Product[]; add: (product: Product, quantity?: number) => void }) {
  const { id = '' } = useParams()
  const [product, setProduct] = useState<Product | undefined>(() => products.find(item => item.id === id || item.slug === id))
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api<any>(`/products/${encodeURIComponent(id)}`).then(raw => {
      if (active) setProduct(normalizeProduct(unwrapObject<any>(raw)))
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Unable to load this product.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])
  useEffect(() => { setQuantity(1) }, [id])
  if (loading && !product) return <main className="container not-found">Loading product…</main>
  if (!product) return <main className="container not-found"><h2>Product not found</h2><p>{error}</p><Link to="/">Return to the collection</Link></main>
  return <main className="container page-wrap"><div className="breadcrumb"><Link to="/">Home</Link><ChevronRight size={13} /><Link to="/">{product.category}</Link><ChevronRight size={13} /><span>{product.name}</span></div><div className="detail-layout"><div className="detail-image"><img src={product.image} alt={product.name} /></div><div className="detail-info"><span className="eyebrow">SHOPPEX NOVA COLLECTION / {product.category.toUpperCase()}</span><h1>{product.name}</h1><div className="detail-rating"><span>SHOPPEX NOVA</span><small>Product details from the live catalog</small></div><div className="detail-price">{money(product.price)} {product.oldPrice != null && product.oldPrice > product.price && <del>{money(product.oldPrice)}</del>}</div><p>{product.description}</p><div className="stock-line">{product.stock > 0 ? <><span className="stock-dot" /> In stock · {product.stock} available</> : 'Currently out of stock'}</div><div className="detail-buy"><div className="qty-control"><button aria-label="Decrease quantity" onClick={() => setQuantity(value => Math.max(1, value - 1))}><Minus size={14} /></button>{quantity}<button aria-label="Increase quantity" disabled={quantity >= product.stock} onClick={() => setQuantity(value => Math.min(product.stock, value + 1))}><Plus size={14} /></button></div><button className="button button-dark" disabled={!product.stock} onClick={() => add(product, quantity)}>Add to cart <ShoppingBag size={16} /></button></div><div className="detail-perks"><div><Truck /> Delivery details confirmed by your order</div><div><ShieldCheck /> Secure provider checkout</div><div><RotateCcw /> Order status verified by the backend</div></div><div className="detail-accordion"><details open><summary>Product details</summary><p>{product.description || 'Product information is provided by the Shoppex Nova catalog.'}</p></details><details><summary>Delivery & payment</summary><p>Shipping, taxes and final order totals are calculated by the commerce backend during checkout.</p></details></div></div></div></main>
}

function Cart({ cart, change, subtotal }: { cart: CartLine[]; change: (id: string, quantity: number) => void; subtotal: number }) {
  const lines = cart.filter(line => line.product)
  return <main className="container page-wrap"><div className="page-title"><span className="eyebrow">YOUR SELECTION</span><h1>Shopping cart <em>({cart.reduce((sum, line) => sum + line.quantity, 0)})</em></h1></div>{!lines.length ? <div className="empty-state large-empty"><ShoppingBag /><h2>Your cart is ready for something good.</h2><p>Explore the Shoppex Nova collection and add your favourites.</p><Link className="button button-dark" to="/">Continue shopping <ArrowRight size={16} /></Link></div> : <div className="cart-layout"><div className="cart-lines"><div className="cart-table-head"><span>Product</span><span>Price</span><span>Quantity</span><span>Total</span></div>{lines.map(line => <div className="cart-line" key={line.productId}><Link to={`/product/${encodeURIComponent(line.product?.slug || line.productId)}`}><img src={line.product?.image} alt={line.product?.name} /></Link><div className="cart-line-info"><span>{line.product?.category}</span><Link to={`/product/${encodeURIComponent(line.product?.slug || line.productId)}`}><h3>{line.product?.name}</h3></Link><small>{line.product?.stock ? 'In stock' : 'Stock status unavailable'}</small><button className="remove-btn" onClick={() => change(line.productId, 0)}>Remove</button></div><b>{money(line.product?.price ?? 0)}</b><div className="qty-control"><button aria-label="Decrease quantity" onClick={() => change(line.productId, line.quantity - 1)}><Minus size={13} /></button>{line.quantity}<button aria-label="Increase quantity" disabled={line.quantity >= (line.product?.stock ?? line.quantity)} onClick={() => change(line.productId, line.quantity + 1)}><Plus size={13} /></button></div><strong>{money((line.product?.price ?? 0) * line.quantity)}</strong></div>)}<Link to="/" className="continue-link">← Continue shopping</Link></div><aside className="summary-card"><h2>Order summary</h2><div><span>Items subtotal</span><b>{money(subtotal)}</b></div><div className="summary-total"><span>Final order total</span><strong>Calculated at checkout</strong></div><p>Shipping, tax, discounts and the final amount are calculated by the Shoppex Nova backend.</p><Link to="/checkout" className="button button-dark full">Proceed to checkout <ArrowRight size={16} /></Link><div className="secure-note"><LockKeyhole size={13} /> Secure checkout · Sandbox</div></aside></div>}</main>
}

function Checkout({ cart, subtotal, token, refreshCart }: { cart: CartLine[]; subtotal: number; token: string | null; refreshCart: () => Promise<void> }) {
  const navigate = useNavigate()
  const [method, setMethod] = useState<PaymentMethod>('stripe')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [country, setCountry] = useState('United States')
  const [orderKey] = useState(() => makeIdempotencyKey())
  const [paymentKey] = useState(() => makeIdempotencyKey())

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!token || !cart.length || !accepted || busy) return
    setBusy(true)
    setError('')
    try {
      const orderResponse = await api<any>('/orders/checkout', {
        method: 'POST',
        headers: { 'Idempotency-Key': orderKey },
        body: JSON.stringify({ email, shippingAddress: { fullName, line1: address, city, region, postalCode, country } }),
      })
      const order = unwrapObject<any>(orderResponse)
      const orderId = String(order?.id ?? order?.orderId ?? order?.order?.id ?? '')
      if (!orderId) throw new Error('The backend created a checkout response without an order ID. Check the Orders API response in Swagger before retrying.')

      const selected = paymentMethods.find(item => item.id === method)!
      const paymentResponse = await api<any>('/payments', {
        method: 'POST',
        headers: { 'Idempotency-Key': paymentKey },
        body: JSON.stringify({ orderId, provider: selected.provider, ...(method === 'crypto' ? { asset: 'usdttrc20' } : {}) }),
      })
      const payment = unwrapObject<any>(paymentResponse)
      const paymentId = getPaymentId(payment)
      const lastOrder: LastOrder = { orderId, paymentId, provider: selected.provider, payment, createdAt: new Date().toISOString() }
      try { localStorage.setItem('shoppex-nova-last-order', JSON.stringify(lastOrder)) } catch { /* Payment can continue without local history. */ }
      void refreshCart().catch(() => undefined)

      const redirectUrl = getPaymentUrl(payment)
      if (redirectUrl) {
        window.location.assign(redirectUrl)
        return
      }
      navigate('/payment/pending')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Checkout could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  if (!token) return <main className="container page-wrap"><div className="empty-state"><UserRound /><h2>Please sign in to checkout</h2><Link className="button button-dark" to="/account">Sign in</Link></div></main>
  if (!cart.length) return <main className="container page-wrap"><div className="empty-state"><ShoppingBag /><h2>Your cart is empty</h2><Link className="button button-dark" to="/">Shop the collection</Link></div></main>

  return <main className="container page-wrap checkout-wrap"><div className="page-title"><span className="eyebrow">SECURE CHECKOUT</span><h1>Almost yours.</h1><div className="checkout-steps"><span className="done">01 Cart</span><i /><span className="active">02 Details & payment</span><i /><span>03 Confirmation</span></div></div><form onSubmit={submit} className="checkout-layout"><div className="checkout-main"><section className="form-card"><div className="form-heading"><span>01</span><div><h2>Shipping information</h2><p>Enter the details for this order.</p></div></div><div className="form-grid"><label className="field wide">Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label><label className="field wide">Full name<input autoComplete="name" required minLength={2} value={fullName} onChange={event => setFullName(event.target.value)} /></label><label className="field wide">Street address<input autoComplete="street-address" required value={address} onChange={event => setAddress(event.target.value)} /></label><label className="field">City<input autoComplete="address-level2" required value={city} onChange={event => setCity(event.target.value)} /></label><label className="field">State / Region<input autoComplete="address-level1" required value={region} onChange={event => setRegion(event.target.value)} /></label><label className="field">ZIP / Postal code<input autoComplete="postal-code" required value={postalCode} onChange={event => setPostalCode(event.target.value)} /></label><label className="field">Country<input autoComplete="country-name" required value={country} onChange={event => setCountry(event.target.value)} /></label></div></section>
    <section className="form-card"><div className="form-heading"><span>02</span><div><h2>Payment method</h2><p>Choose a sandbox payment provider.</p></div></div><div className="payment-options">{paymentMethods.map(item => <label key={item.id} className={`payment-option ${method === item.id ? 'selected' : ''}`}><input type="radio" name="payment" value={item.id} checked={method === item.id} onChange={() => setMethod(item.id)} /><span className="radio-dot" /><span><b>{item.name}</b><small>{item.detail}</small></span>{item.tag && <em>{item.tag}</em>}</label>)}</div><div className="demo-notice"><AlertCircle size={17} /><span><b>Backend-authoritative totals.</b> The backend calculates shipping, tax and the final order amount. Card, PayPal and USDT handoff links are returned by the payment API.</span></div></section>
    <label className="terms-check"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} /> I have reviewed the shipping details and agree to continue to the sandbox provider.</label>{error && <p className="field-error" role="alert">{error}</p>}<button className="button button-dark place-order" type="submit" disabled={!accepted || busy}>{busy ? 'Creating secure checkout…' : 'Create order & continue to payment'} <ArrowRight size={16} /></button></div>
    <aside className="summary-card checkout-summary"><h2>Your order</h2>{cart.map(line => <div className="mini-item" key={line.productId}><img src={line.product?.image} alt={line.product?.name ?? ''} /><span>{line.product?.name ?? 'Product'}<small>Quantity {line.quantity}</small></span><b>{money((line.product?.price ?? 0) * line.quantity)}</b></div>)}<div className="summary-rule" /><div><span>Items subtotal</span><b>{money(subtotal)}</b></div><div className="summary-total"><span>Final total</span><strong>Set by backend</strong></div><p>Final shipping, tax, discounts and total are confirmed by the server.</p><div className="secure-note"><LockKeyhole size={13} /> Your payment is handled by the selected provider</div></aside></form></main>
}

function makeIdempotencyKey(): string {
  try { return crypto.randomUUID() } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}` }
}

function PaymentResult() {
  const { status = 'pending' } = useParams()
  const [lastOrder] = useState<LastOrder | null>(() => readLastOrder())
  const [payment, setPayment] = useState<any>(() => lastOrder?.payment ?? null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const paymentId = lastOrder?.paymentId ?? getPaymentId(lastOrder?.payment)
  const provider = String(payment?.provider ?? lastOrder?.provider ?? '')
  const paymentStatus = String(payment?.status ?? payment?.paymentStatus ?? 'PENDING').toUpperCase()
  const succeeded = ['SUCCEEDED', 'CAPTURED', 'COMPLETED', 'CONFIRMED'].includes(paymentStatus)

  const loadPayment = useCallback(async () => {
    if (!paymentId) return
    setLoading(true)
    setError('')
    try { setPayment(unwrapObject<any>(await api<any>(`/payments/${encodeURIComponent(paymentId)}`))) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not retrieve payment status.') }
    finally { setLoading(false) }
  }, [paymentId])

  useEffect(() => { void loadPayment() }, [loadPayment])

  async function refreshProviderStatus() {
    if (!paymentId) return
    setLoading(true)
    setError('')
    setMessage('')
    try {
      if (provider === 'CRYPTO_GATEWAY') {
        await api(`/payments/${encodeURIComponent(paymentId)}/crypto/refresh`, { method: 'POST' })
      } else if (provider === 'PAYPAL') {
        await api(`/payments/${encodeURIComponent(paymentId)}/paypal/capture`, { method: 'POST' })
      }
      await loadPayment()
      setMessage(provider === 'PAYPAL' ? 'PayPal capture request completed. The status below is read from your backend.' : 'Latest payment status retrieved from your backend.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not refresh payment status.')
    } finally { setLoading(false) }
  }

  const paymentData = unwrapObject<any>(payment)
  const invoiceAddress = paymentData?.payAddress ?? paymentData?.paymentAddress ?? paymentData?.address
  const invoiceAmount = paymentData?.payAmount ?? paymentData?.amountToPay
  const invoiceCurrency = paymentData?.payCurrency ?? paymentData?.asset
  const handoffUrl = getPaymentUrl(paymentData)

  return <main className="container page-wrap result-wrap"><div className="result-card"><div className={`result-icon ${succeeded ? '' : 'pending'}`}>{succeeded ? <CheckCircle2 size={27} /> : <Clock3 size={27} />}</div><span className="eyebrow">ORDER RECORDED · BACKEND VERIFIED STATUS</span><h1>{succeeded ? 'Payment confirmed' : status === 'cancel' ? 'Payment not confirmed' : 'Payment in progress'}</h1><p>Your order and payment status are controlled by Shoppex Nova. A redirect alone never marks an order as paid.</p><div className="status-banner"><span>Payment status</span><b>{paymentStatus.replaceAll('_', ' ')}</b></div><div className="status-banner"><span>Order reference</span><b>{lastOrder?.orderId ?? 'Not available in this browser'}</b></div>{invoiceAddress && <div className="payment-instructions"><span>Payment address</span><code>{String(invoiceAddress)}</code>{invoiceAmount != null && <p>Send exactly <b>{String(invoiceAmount)} {String(invoiceCurrency ?? '')}</b> using the network shown by the provider.</p>}</div>}{error && <p className="field-error" role="alert">{error}</p>}{message && <p className="success-message">{message}</p>}<div className="result-actions">{handoffUrl && !succeeded && <a href={handoffUrl} className="button button-dark" target="_blank" rel="noreferrer">Open provider checkout <ArrowRight size={16} /></a>}{paymentId && <button className="button button-outline" onClick={provider === 'STRIPE' ? loadPayment : refreshProviderStatus} disabled={loading}>{loading ? 'Checking…' : provider === 'PAYPAL' ? 'I approved PayPal — capture payment' : provider === 'CRYPTO_GATEWAY' ? 'Refresh USDT payment status' : 'Refresh payment status'}</button>}<Link to="/orders" className="text-link">View order history</Link><Link to="/" className="text-link">Continue shopping</Link></div><small className="disclaimer">If the provider has not confirmed payment yet, leave this page open and refresh the status later. Never send real funds to a sandbox address.</small></div></main>
}

function Account({ onAuthenticated }: { onAuthenticated: (token: string) => void }) {
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      let result = await api<any>(tab === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) })
      let data = unwrapObject<any>(result)
      let accessToken = data?.accessToken ?? data?.access_token ?? data?.token
      if (tab === 'register' && !accessToken) {
        data = unwrapObject<any>(await api<any>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }))
        accessToken = data?.accessToken ?? data?.access_token ?? data?.token
      }
      if (typeof accessToken !== 'string' || !accessToken) throw new Error('The authentication response did not contain an accessToken. Check POST /api/auth/login in Swagger.')
      onAuthenticated(accessToken)
      setDone(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Authentication failed.')
    } finally { setBusy(false) }
  }

  return <main className="container page-wrap account-wrap"><div className="account-card"><div className="account-mark"><UserRound /></div><span className="eyebrow">SHOPPEX NOVA ACCOUNT</span><h1>{done ? 'Welcome back.' : tab === 'login' ? 'Sign in' : 'Create your account'}</h1><p>Sign in to manage your cart, orders and payment history.</p>{!done ? <><div className="account-tabs"><button type="button" className={tab === 'login' ? 'active' : ''} onClick={() => { setTab('login'); setError('') }}>Sign in</button><button type="button" className={tab === 'register' ? 'active' : ''} onClick={() => { setTab('register'); setError('') }}>Register</button></div><form onSubmit={submit}><label className="field">Email address<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label><label className="field">Password<input required minLength={tab === 'register' ? 8 : 1} type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} /></label>{error && <p className="field-error" role="alert">{error}</p>}<button className="button button-dark full" disabled={busy}>{busy ? 'Please wait…' : tab === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={15} /></button></form></> : <Link to="/" className="button button-dark full">Continue shopping</Link>}<p className="form-footnote">Connected to the existing Shoppex Nova authentication API.</p></div></main>
}

function Orders({ token }: { token: string | null }) {
  const [orders, setOrders] = useState<any[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    if (!token) { setLoading(false); setOrders([]); return }
    setLoading(true)
    api<any>('/orders/mine').then(result => { if (active) setOrders(unwrapList(result)) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load orders.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, reload])
  return <main className="container page-wrap"><div className="page-title"><span className="eyebrow">YOUR ACCOUNT</span><h1>Order history</h1><p>Review order totals, payment status and fulfillment progress.</p></div>{!token ? <div className="empty-state"><UserRound /><h2>Sign in to view your orders</h2><Link to="/account" className="button button-dark">Sign in</Link></div> : loading ? <div className="empty-state">Loading orders…</div> : error ? <div className="empty-state error-state"><AlertCircle /><p>{error}</p><button className="button button-dark" onClick={() => { setError(''); setReload(value => value + 1) }}>Try again</button></div> : orders.length === 0 ? <div className="empty-state"><Box /><h2>No orders yet</h2><Link to="/" className="button button-dark">Start shopping</Link></div> : orders.map((order: any) => <article className="order-card" key={order.id}><div className="order-head"><div><span className="eyebrow">ORDER</span><h2>#{order.orderNumber ?? order.id}</h2><small>{order.createdAt ? new Date(order.createdAt).toLocaleString() : ''}</small></div><span className="status-chip">{order.paymentStatus ?? order.status ?? 'Pending'}</span></div><div className="order-details"><div><span>Payment status</span><b>{order.paymentStatus ?? '—'}</b></div><div><span>Fulfillment status</span><b>{order.fulfillmentStatus ?? '—'}</b></div><div><span>Order total</span><b>{money(Number(order.total ?? order.totalAmount ?? 0))}</b></div><div><span>Currency</span><b>{order.currency ?? 'USD'}</b></div></div></article>)}</main>
}

export default App
