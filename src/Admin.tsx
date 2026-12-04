import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, ArrowDownLeft, Bell, Box, Check, ChevronRight, CircleDollarSign, CreditCard, LayoutDashboard, LogOut, Package, Plus, RefreshCw, Search, ShieldCheck, ShoppingCart, Users, X, Eye, Pencil, UserCheck, UserX, Save, ChevronLeft, Globe,Video } from 'lucide-react'
import { api, getToken, setToken, unwrapList, unwrapObject } from './api'
import { money } from './data'
import "./Admin.css"

type Tab = 'overview' | 'orders' | 'products' | 'customers' | 'payments' | 'notifications' | 'global-map'
type ProductDraft = { name: string; slug: string; description: string; imageUrl: string; price: string; stock: string; categoryId: string }
const blankProduct: ProductDraft = { name: '', slug: '', description: '', imageUrl: '', price: '', stock: '', categoryId: '' }
const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'products', label: 'Products', icon: Package }, { id: 'customers', label: 'Customers', icon: Users },
  { id: 'payments', label: 'Payments & refunds', icon: CreditCard }, { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'global-map', label: 'Global Order Map', icon: Globe },
]
const list = (v: any) => unwrapList(v?.items ?? v?.data ?? v)
const val = (v: any, ...keys: string[]) => { for (const k of keys) { const found = k.split('.').reduce((a: any, part) => a?.[part], v); if (found != null) return found } return '—' }
const statusClass = (v: any) => `admin-status status-${String(v ?? 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export default function Admin() {
  const [tab, setTab] = useState<Tab>('overview')
  const [authorized, setAuthorized] = useState(false)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [overview, setOverview] = useState<any>(null)
  const [orders, setOrders] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerPage, setCustomerPage] = useState(1)
  const [customerHasNext, setCustomerHasNext] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const [customerOrders, setCustomerOrders] = useState<any[]>([])
  const [customerEdit, setCustomerEdit] = useState(false)
  const [customerDraft, setCustomerDraft] = useState({ email: '', firstName: '', lastName: '' })
  const [customerActionBusy, setCustomerActionBusy] = useState(false)
  const [payments, setPayments] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [query, setQuery] = useState('')
  const [showProductForm, setShowProductForm] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<ProductDraft>(blankProduct)
  const [refundTarget, setRefundTarget] = useState<any>(null)
  const [refundAmount, setRefundAmount] = useState('')
  const [refundReason, setRefundReason] = useState('Customer request')
  const navigate = useNavigate()

  const loadData = useCallback(async (section: Tab = tab) => {
    setBusy(true); setError('')
    try {
      if (section === 'overview') {
        const o = unwrapObject<any>(await api<any>('/admin/overview'))
        setOverview(o); setOrders(list(o?.latest))
      } else if (section === 'orders') setOrders(list(await api<any>(`/orders/all${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`)))
      else if (section === 'products') {
        setProducts(list(await api<any>('/products?limit=100&page=1')))
        try { setCategories(list(await api<any>('/products/categories'))) }
        catch (e) { setCategories([]); setError(e instanceof Error ? e.message : 'Could not load product categories.') }
      }
      else if (section === 'customers') {
        const params = new URLSearchParams({ page: String(customerPage), limit: '20' })
        if (customerSearch.trim()) params.set('search', customerSearch.trim())
        const result = list(await api<any>(`/admin/customers?${params.toString()}`))
        setCustomers(result)
        setCustomerHasNext(result.length === 20)
      }
      else if (section === 'payments') setPayments(list(await api<any>('/admin/payments')))
      else if (section === 'notifications') setNotifications(list(await api<any>('/admin/notifications')))
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load this section.') }
    finally { setBusy(false) }
  }, [query, tab, customerPage, customerSearch])

  useEffect(() => {
    let active = true
    async function verify() {
      if (!getToken()) { setChecking(false); return }
      try {
        const profile = unwrapObject<any>(await api('/auth/me'))
        const user = profile?.user ?? profile
        if (!active) return
        if (String(user?.role ?? '').toUpperCase() !== 'ADMIN') throw new Error('This account does not have administrator access.')
        setAuthorized(true)
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Administrator verification failed.') }
      finally { if (active) setChecking(false) }
    }
    void verify(); return () => { active = false }
  }, [])
  useEffect(() => { if (authorized) void loadData(tab) }, [authorized, tab])
  useEffect(() => { if (authorized && tab === 'customers') void loadData('customers') }, [authorized, customerPage])

  const stats = useMemo(() => {
    const raw = overview ?? {}
    const orderCount = val(raw, 'orders', 'totalOrders', 'ordersCount', 'orderCount')
    const revenue = val(raw, 'revenue', 'totalRevenue', 'sales')
    const customerCount = val(raw, 'customers', 'totalCustomers', 'customersCount', 'customerCount')
    const productCount = val(raw, 'products', 'totalProducts', 'productsCount', 'productCount')
    return [
      { label: 'Gross sales', value: revenue !== '—' && Number.isFinite(Number(revenue)) ? money(Number(revenue)) : revenue, icon: CircleDollarSign, hint: 'Paid order revenue' },
      { label: 'Orders', value: orderCount, icon: ShoppingCart, hint: 'All recorded orders' },
      { label: 'Customers', value: customerCount, icon: Users, hint: 'Registered accounts' },
      { label: 'Products', value: productCount, icon: Box, hint: 'Catalog inventory' },
    ]
  }, [overview])

  async function saveProduct(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    const payload = { name: draft.name, slug: draft.slug || draft.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''), description: draft.description, imageUrl: draft.imageUrl, price: Number(draft.price), stock: Number(draft.stock), categoryId: draft.categoryId || null }
    try {
      await api(editing ? `/products/${encodeURIComponent(editing)}` : '/products', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) })
      setNotice(editing ? 'Product updated.' : 'Product created.'); setShowProductForm(false); setEditing(null); setDraft(blankProduct); await loadData('products')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save product.') }
    finally { setBusy(false) }
  }
  function editProduct(p: any) {
    setEditing(String(p.id)); setDraft({ name: String(p.name ?? ''), slug: String(p.slug ?? ''), description: String(p.description ?? ''), imageUrl: String(p.imageUrl ?? p.image ?? ''), price: String(p.price ?? ''), stock: String(p.stock ?? ''), categoryId: String(p.categoryId ?? p.category?.id ?? '') }); setShowProductForm(true)
  }
  async function deleteProduct(p: any) {
    if (!window.confirm(`Delete “${p.name}”? This cannot be undone.`)) return
    try { await api(`/products/${encodeURIComponent(p.id)}`, { method: 'DELETE' }); setNotice('Product deleted.'); await loadData('products') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete product.') }
  }
  async function updateFulfillment(order: any, status: string) {
    try { await api(`/orders/${encodeURIComponent(order.id)}/fulfillment`, { method: 'PATCH', body: JSON.stringify({ status }) }); setNotice(`Order fulfillment updated to ${status}.`); await loadData('orders') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update fulfillment.') }
  }
  async function submitRefund(event: FormEvent) {
    event.preventDefault(); if (!refundTarget) return
    try {
      await api(`/payments/${encodeURIComponent(refundTarget.id)}/refunds`, { method: 'POST', headers: { 'Idempotency-Key': `admin-refund-${refundTarget.id}-${Date.now()}` }, body: JSON.stringify({ amount: Number(refundAmount), reason: refundReason }) })
      setNotice('Refund request submitted to the backend.'); setRefundTarget(null); setRefundAmount(''); await loadData('payments')
    } catch (e) { setError(e instanceof Error ? e.message : 'Refund request failed.') }
  }
  async function openCustomer(customer: any) {
    setCustomerActionBusy(true)
    setError('')
    try {
      const [detail, orderResult] = await Promise.all([
        api<any>(`/admin/customers/${encodeURIComponent(customer.id)}`),
        api<any>(`/admin/customers/${encodeURIComponent(customer.id)}/orders?page=1&limit=10`),
      ])
      const profile = unwrapObject<any>(detail)
      setSelectedCustomer(profile)
      setCustomerOrders(list(orderResult?.data ?? orderResult))
      setCustomerDraft({
        email: String(profile.email ?? ''),
        firstName: String(profile.firstName ?? ''),
        lastName: String(profile.lastName ?? ''),
      })
      setCustomerEdit(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load customer details.')
    } finally {
      setCustomerActionBusy(false)
    }
  }

  async function saveCustomer() {
    if (!selectedCustomer) return
    setCustomerActionBusy(true)
    setError('')
    try {
      const updated = await api<any>(`/admin/customers/${encodeURIComponent(selectedCustomer.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          email: customerDraft.email,
          firstName: customerDraft.firstName,
          lastName: customerDraft.lastName,
        }),
      })
      setSelectedCustomer((current: any) => ({ ...current, ...unwrapObject(updated) }))
      setCustomerEdit(false)
      setNotice('Customer profile updated.')
      await loadData('customers')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update customer.')
    } finally {
      setCustomerActionBusy(false)
    }
  }

  async function toggleCustomerStatus(customer: any) {
    const nextActive = !customer.isActive
    const action = nextActive ? 'reactivate' : 'suspend'
    if (!window.confirm(`Are you sure you want to ${action} ${customer.email}?`)) return
    setCustomerActionBusy(true)
    setError('')
    try {
      const updated = await api<any>(`/admin/customers/${encodeURIComponent(customer.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      })
      const data = unwrapObject<any>(updated)
      setSelectedCustomer((current: any) => current?.id === customer.id ? { ...current, ...data } : current)
      setNotice(nextActive ? 'Customer account activated.' : 'Customer account suspended. Existing sessions are rejected by the backend.')
      await loadData('customers')
    } catch (e) {
      setError(e instanceof Error ? e.message : `Could not ${action} customer.`)
    } finally {
      setCustomerActionBusy(false)
    }
  }

  async function changeCustomerRole(customer: any, role: 'CUSTOMER' | 'ADMIN') {
    if (customer.role === role) return
    const prompt = role === 'ADMIN'
      ? `Grant administrator access to ${customer.email}? This gives access to the admin console.`
      : `Remove administrator access from ${customer.email}?`
    if (!window.confirm(prompt)) return
    setCustomerActionBusy(true)
    setError('')
    try {
      const updated = await api<any>(`/admin/customers/${encodeURIComponent(customer.id)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      const data = unwrapObject<any>(updated)
      setSelectedCustomer((current: any) => current?.id === customer.id ? { ...current, ...data } : current)
      setNotice(`Account role changed to ${role}.`)
      await loadData('customers')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change account role.')
    } finally {
      setCustomerActionBusy(false)
    }
  }

  function logout() { setToken(null); navigate('/account') }

  if (checking) return <main className="admin-gate"><div className="admin-gate-card"><RefreshCw className="spin"/><p>Verifying administrator access…</p></div></main>
  if (!authorized) return <main className="admin-gate"><div className="admin-gate-card"><div className="admin-gate-mark"><ShieldCheck/></div><span className="admin-kicker">SHOPPEX NOVA · CONTROL CENTER</span><h1>Administrator access</h1><p>{error || 'Sign in with an account that has the ADMIN role to continue.'}</p><Link to="/account" className="admin-primary">Sign in to admin <ChevronRight size={16}/></Link><Link to="/" className="admin-back">Return to storefront</Link></div></main>

  return <div className="admin-app">
    <aside className="admin-sidebar"><Link to="/" className="admin-brand"><span className="admin-brand-icon">N</span><span>shoppex<span>.</span><small>NOVA COMMERCE</small></span></Link><div className="admin-workspace"><span className="admin-workspace-dot"/> LIVE WORKSPACE <small>LOCAL / SANDBOX</small></div><div className="admin-nav-label">WORKSPACE</div><nav>{tabs.map(item => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => { setTab(item.id); setError(''); setNotice('') }}><Icon size={17}/>{item.label}{item.id === 'notifications' && notifications.length > 0 && <b>{notifications.length}</b>}</button> })}</nav><div className="admin-sidebar-bottom"><div className="admin-security"><ShieldCheck size={17}/><span><b>Protected area</b><small>Role-verified session</small></span></div><button onClick={logout}><LogOut size={16}/> Sign out</button><Link to="/">← Back to storefront</Link></div></aside>
    <main className="admin-main">
      {/* <header className="admin-topbar">
        <div><span className="admin-kicker">SHOPPEX NOVA / ADMIN</span>
        <h1>{tabs.find(t => t.id === tab)?.label}</h1></div>
        <div className="admin-top-actions"><span className="admin-live"><i/> API CONNECTED</span>
        <button className="admin-icon-btn" title="Refresh" onClick={() => loadData(tab)}
          ><RefreshCw size={17}/></button><div className="admin-avatar">A</div></div>
          </header> */}
      <div className="admin-content">
        {error && <div className="admin-alert"><X size={16}/><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}{notice && <div className="admin-notice"><Check size={16}/><span>{notice}</span><button onClick={() => setNotice('')}>Dismiss</button></div>}
        {tab === 'overview' && <>
          <div className="admin-welcome"><div><span>MONITOR YOUR STORE</span><h2>Good to see you.<br/><em>Your store, in focus.</em></h2><p>Live operational data from your Shoppex Nova backend.</p></div><div className="admin-welcome-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-core"><Activity size={36}/></div><span>COMMERCE<br/>CONTROL</span></div></div>
          <div className="admin-stat-grid">{stats.map(s => { const Icon = s.icon; return <article className="admin-stat" key={s.label}><div className="admin-stat-top"><span>{s.label}</span><i><Icon size={18}/></i></div><strong>{s.value}</strong><small>{s.hint}</small></article> })}</div>
          <section className="admin-panel"><div className="admin-panel-head"><div><span className="admin-kicker">LATEST ACTIVITY</span><h3>Recent orders</h3></div><button className="admin-text-btn" onClick={() => setTab('orders')}>View all orders <ChevronRight size={15}/></button></div><OrdersTable rows={orders.slice(0, 6)} onUpdate={updateFulfillment}/></section>
          <p className="admin-footnote">Dashboard figures are displayed only when returned by the backend. Missing fields remain unavailable rather than being estimated.</p>
        </>}
        {tab === 'orders' && <section className="admin-panel"><div className="admin-panel-head"><div><span className="admin-kicker">ORDER MANAGEMENT</span><h3>All orders</h3><p>Review customer purchases and update fulfillment progress.</p></div><div className="admin-search"><Search size={16}/><input placeholder="Search orders" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadData('orders')}/><button onClick={() => loadData('orders')}>Search</button></div></div><OrdersTable rows={orders} onUpdate={updateFulfillment}/></section>}
        {tab === 'products' && <section className="admin-panel"><div className="admin-panel-head"><div><span className="admin-kicker">CATALOG MANAGEMENT</span><h3>Products</h3><p>Create, edit and remove products in your live catalog.</p></div><button className="admin-primary" onClick={() => { setEditing(null); setDraft(blankProduct); setShowProductForm(v => !v) }}><Plus size={16}/> Add product</button></div>
          {showProductForm && <form className="admin-product-form" onSubmit={saveProduct}><div className="admin-form-heading"><b>{editing ? 'Edit product' : 'New product'}</b><button type="button" onClick={() => setShowProductForm(false)}><X size={17}/></button></div><div className="admin-form-grid">{([['name','Product name'],['slug','URL slug'],['imageUrl','Image URL'],['price','Price (USD)'],['stock','Stock quantity']] as const).map(([key,label]) => <label key={key}>{label}<input required={key !== 'slug'} type={key === 'price' || key === 'stock' ? 'number' : 'text'} min={key === 'price' || key === 'stock' ? '0' : undefined} step={key === 'price' ? '0.01' : '1'} value={draft[key]} onChange={e => setDraft(d => ({...d,[key]:e.target.value}))}/></label>)}<label>Category<select required value={draft.categoryId} onChange={e => setDraft(d => ({...d,categoryId:e.target.value}))}><option value="">Select a category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="wide">Description<textarea required value={draft.description} onChange={e => setDraft(d => ({...d,description:e.target.value}))}/></label></div><div className="admin-form-actions"><button type="button" className="admin-secondary" onClick={() => setShowProductForm(false)}>Cancel</button><button className="admin-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create product'}</button></div></form>}
          <div className="admin-product-list">{products.map(p => <article key={p.id} className="admin-product-row"><div className="admin-product-image">{p.imageUrl || p.image ? <img src={p.imageUrl ?? p.image} alt=""/> : <Package/>}</div><div className="admin-product-name"><b>{p.name}</b><small>{p.slug ?? p.id}</small></div><div><small>PRICE</small><b>{money(Number(p.price ?? 0))}</b></div><div><small>STOCK</small><b>{val(p,'stock','inventory')}</b></div><span className={statusClass(p.active === false ? 'inactive' : 'active')}>{p.active === false ? 'Inactive' : 'Active'}</span><div className="admin-row-actions"><button onClick={() => editProduct(p)}>Edit</button><button className="danger" onClick={() => deleteProduct(p)}>Delete</button></div></article>)}</div>{!products.length && !busy && <Empty text="No products returned by the API."/>}</section>}
        {tab === 'customers' && <section className="admin-panel customer-panel">
          <div className="admin-panel-head customer-panel-head">
            <div><span className="admin-kicker">CUSTOMER RELATIONSHIPS</span><h3>Customer directory</h3><p>Search profiles, review order history and manage account access.</p></div>
            <div className="admin-search customer-search"><Search size={16}/><input placeholder="Search name or email" value={customerSearch} onChange={e => { setCustomerSearch(e.target.value); setCustomerPage(1) }} onKeyDown={e => e.key === 'Enter' && loadData('customers')}/><button onClick={() => loadData('customers')}>Search</button></div>
          </div>
          <div className="customer-summary-row"><span><b>{customers.length}</b> customers on this page</span><span>Page {customerPage}</span></div>
          <div className="admin-table-wrap customer-table-wrap"><table><thead><tr><th>Customer</th><th>Email address</th><th>Orders</th><th>Account</th><th>Joined</th><th>Manage</th></tr></thead><tbody>{customers.map((c,i) => <tr key={c.id ?? i}>
            <td><div className="customer-identity"><span className="customer-avatar">{String(c.firstName?.[0] ?? c.email?.[0] ?? 'C').toUpperCase()}</span><span><b>{[c.firstName,c.lastName].filter(Boolean).join(' ') || 'Customer'}</b><small className="mono">{String(c.id ?? '').slice(0,12)}</small></span></div></td>
            <td>{val(c,'email')}</td><td>{val(c,'_count.orders','ordersCount')}</td><td><span className={statusClass(c.isActive === false ? 'inactive' : 'active')}>{c.isActive === false ? 'Suspended' : 'Active'}</span></td><td>{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—'}</td>
            <td><button className="customer-view-btn" onClick={() => openCustomer(c)} disabled={customerActionBusy}><Eye size={14}/> View</button></td>
          </tr>)}</tbody></table></div>
          {!customers.length && !busy && <Empty text="No customer records match this search."/>}
          <div className="customer-pagination"><button className="admin-secondary" disabled={customerPage <= 1 || busy} onClick={() => setCustomerPage(page => Math.max(1,page-1))}><ChevronLeft size={15}/> Previous</button><span>Page {customerPage}</span><button className="admin-secondary" disabled={!customerHasNext || busy} onClick={() => setCustomerPage(page => page+1)}>Next <ChevronRight size={15}/></button></div>
        </section>}
        {tab === 'payments' && <section className="admin-panel"><div className="admin-panel-head"><div><span className="admin-kicker">PAYMENT OPERATIONS</span><h3>Payments & refunds</h3><p>Inspect provider attempts and submit backend refund requests.</p></div></div><div className="admin-table-wrap"><table><thead><tr><th>Payment</th><th>Provider</th><th>Amount</th><th>Status</th><th>Order</th><th>Action</th></tr></thead><tbody>{payments.map((p,i) => <tr key={p.id ?? i}><td><b className="mono">{String(p.id ?? '—').slice(0,12)}</b></td><td>{val(p,'provider')}</td><td>{money(Number(p.amount ?? 0))}</td><td><span className={statusClass(p.status)}>{val(p,'status')}</span></td><td>{val(p,'orderNumber','orderId')}</td><td><button className="admin-small-btn" disabled={String(p.status).toUpperCase() !== 'SUCCEEDED'} onClick={() => { setRefundTarget(p); setRefundAmount(String(p.amount ?? '')) }}>Refund</button></td></tr>)}</tbody></table></div>{!payments.length && !busy && <Empty text="No payment records returned by the API."/>}</section>}
        {tab === 'global-map' && <GlobalOrderMap />}
        {tab === 'notifications' && <section className="admin-panel"><div className="admin-panel-head"><div><span className="admin-kicker">SYSTEM INBOX</span><h3>Captured notifications</h3><p>Webhook and provider notifications recorded by the backend.</p></div></div><div className="admin-notification-list">{notifications.map((n,i) => <article key={n.id ?? i}><div className="admin-notif-icon"><Bell size={17}/></div><div><b>{val(n,'type','event','provider','title')}</b><p>{val(n,'message','description','status')}</p><small>{n.createdAt ? new Date(n.createdAt).toLocaleString() : 'Timestamp unavailable'}</small></div><span className={statusClass(n.status)}>{val(n,'status')}</span></article>)}</div>{!notifications.length && !busy && <Empty text="No captured notifications returned by the API."/>}</section>}
        {busy && <div className="admin-loading"><RefreshCw size={16} className="spin"/> Syncing with backend…</div>}
      </div>
    </main>
    {selectedCustomer && <div className="admin-modal-backdrop customer-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setSelectedCustomer(null)}>
      <section className="customer-drawer" role="dialog" aria-modal="true" aria-label="Customer details">
        <header className="customer-drawer-head"><div><span className="admin-kicker">CUSTOMER PROFILE</span><h2>{[selectedCustomer.firstName,selectedCustomer.lastName].filter(Boolean).join(' ') || 'Customer details'}</h2><p>{selectedCustomer.email}</p></div><button type="button" className="admin-modal-close" onClick={() => setSelectedCustomer(null)} aria-label="Close customer details"><X/></button></header>
        <div className="customer-drawer-content">
          <div className="customer-profile-stats"><div><small>ACCOUNT STATUS</small><b className={selectedCustomer.isActive === false ? 'customer-state-off' : 'customer-state-on'}>{selectedCustomer.isActive === false ? 'Suspended' : 'Active'}</b></div><div><small>ROLE</small><b>{selectedCustomer.role}</b></div><div><small>ORDERS</small><b>{val(selectedCustomer,'_count.orders')}</b></div><div><small>JOINED</small><b>{selectedCustomer.createdAt ? new Date(selectedCustomer.createdAt).toLocaleDateString() : '—'}</b></div></div>
          <section className="customer-drawer-section"><div className="customer-section-title"><h3>Profile information</h3>{!customerEdit && <button className="admin-text-btn" onClick={() => setCustomerEdit(true)}><Pencil size={14}/> Edit profile</button>}</div>
            {customerEdit ? <div className="customer-edit-grid"><label>First name<input value={customerDraft.firstName} onChange={e => setCustomerDraft(d => ({...d,firstName:e.target.value}))}/></label><label>Last name<input value={customerDraft.lastName} onChange={e => setCustomerDraft(d => ({...d,lastName:e.target.value}))}/></label><label className="customer-wide">Email address<input type="email" required value={customerDraft.email} onChange={e => setCustomerDraft(d => ({...d,email:e.target.value}))}/></label><div className="customer-drawer-actions customer-wide"><button className="admin-secondary" onClick={() => { setCustomerDraft({ email: String(selectedCustomer.email ?? ''), firstName: String(selectedCustomer.firstName ?? ''), lastName: String(selectedCustomer.lastName ?? '') }); setCustomerEdit(false) }}>Cancel</button><button className="admin-primary" disabled={customerActionBusy} onClick={saveCustomer}><Save size={14}/> Save changes</button></div></div> : <div className="customer-info-grid"><div><small>FIRST NAME</small><b>{selectedCustomer.firstName || '—'}</b></div><div><small>LAST NAME</small><b>{selectedCustomer.lastName || '—'}</b></div><div className="customer-wide"><small>EMAIL</small><b>{selectedCustomer.email}</b></div></div>}
          </section>
          <section className="customer-drawer-section"><div className="customer-section-title"><h3>Account access</h3><span className="admin-kicker">ADMIN CONTROLS</span></div>
            <div className="customer-access-row"><div><b>Account status</b><small>{selectedCustomer.isActive === false ? 'This user cannot sign in or use existing JWT sessions.' : 'This account can sign in normally.'}</small></div><button className={selectedCustomer.isActive === false ? 'customer-action-btn activate' : 'customer-action-btn suspend'} disabled={customerActionBusy} onClick={() => toggleCustomerStatus(selectedCustomer)}>{selectedCustomer.isActive === false ? <UserCheck size={15}/> : <UserX size={15}/>} {selectedCustomer.isActive === false ? 'Activate' : 'Suspend'}</button></div>
            <div className="customer-access-row"><div><b>Administrator role</b><small>{selectedCustomer.role === 'ADMIN' ? 'Can access the administration workspace.' : 'Standard customer permissions.'}</small></div><select value={selectedCustomer.role} disabled={customerActionBusy} onChange={e => changeCustomerRole(selectedCustomer,e.target.value as 'CUSTOMER'|'ADMIN')}><option value="CUSTOMER">Customer</option><option value="ADMIN">Administrator</option></select></div>
            <p className="customer-safety-note"><ShieldCheck size={15}/> The backend prevents self-demotion and protects the last active administrator. Account history is retained; this console does not hard-delete customers.</p>
          </section>
          <section className="customer-drawer-section"><div className="customer-section-title"><h3>Recent orders</h3><span className="admin-kicker">LATEST 10</span></div>
            {customerOrders.length ? <div className="customer-order-list">{customerOrders.map((order:any) => <article key={order.id}><div><b>#{order.orderNumber ?? order.id}</b><small>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Date unavailable'}</small></div><div><b>{money(Number(order.total ?? 0))}</b><small>{order.currency ?? 'USD'}</small></div><span className={statusClass(order.status)}>{String(order.status ?? 'Unknown').replaceAll('_',' ')}</span></article>)}</div> : <Empty text="No orders are linked to this customer."/>}
          </section>
        </div>
        {customerActionBusy && <div className="customer-drawer-busy"><RefreshCw size={15} className="spin"/> Updating customer record…</div>}
      </section>
    </div>}
    {refundTarget && <div className="admin-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setRefundTarget(null)}><form className="admin-modal" onSubmit={submitRefund}><button type="button" className="admin-modal-close" onClick={() => setRefundTarget(null)}><X/></button><span className="admin-kicker">PAYMENT ACTION</span><h3>Issue a refund</h3><p>Refund request will be sent to the backend and payment provider. Use sandbox transactions only.</p><label>Refund amount (USD)<input type="number" min="0.01" max={Number(refundTarget.amount ?? 0)} step="0.01" required value={refundAmount} onChange={e => setRefundAmount(e.target.value)}/></label><label>Reason<input required value={refundReason} onChange={e => setRefundReason(e.target.value)}/></label><div className="admin-form-actions"><button type="button" className="admin-secondary" onClick={() => setRefundTarget(null)}>Cancel</button><button className="admin-primary">Submit refund</button></div></form></div>}
  </div>
}

function OrdersTable({ rows, onUpdate }: { rows: any[]; onUpdate: (order: any, status: string) => void }) {
  return <div className="admin-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Fulfillment</th><th>Update</th></tr></thead><tbody>{rows.map((o,i) => <tr key={o.id ?? i}><td><b className="mono">#{val(o,'orderNumber','id')}</b></td><td>{val(o,'email','customerEmail','user.email')}</td><td>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}</td><td>{money(Number(o.total ?? o.totalAmount ?? 0))}</td><td><span className={statusClass(o.paymentStatus ?? o.status)}>{val(o,'paymentStatus','status')}</span></td><td>{val(o,'fulfillmentStatus')}</td><td><select aria-label="Update fulfillment" value="" onChange={e => e.target.value && onUpdate(o,e.target.value)}><option value="">Update…</option><option value="PROCESSING">Processing</option><option value="SHIPPED">Shipped</option><option value="DELIVERED">Delivered</option><option value="CANCELLED">Cancelled</option></select></td></tr>)}</tbody></table>{!rows.length && <Empty text="No orders returned by the API."/>}</div>
}
function Empty({ text }: { text: string }) { return <div className="admin-empty"><ArrowDownLeft size={19}/>{text}</div> }

type GlobalMapMarker = {
    email?: string
    name?: string
    orderCount?: number
    totalPurchaseAmount?: number
    currency?: string
    firstOrderAt?: string
    location?: {
      country?: string
      city?: string | null
      coordinates?: { latitude?: number; longitude?: number; level?: string } | null
    }
  }

type GlobalMapPayload = {
  generatedAt?: string
  customerCount?: number
  countryCounts?: Array<{ country: string; customerCount: number }>
  markers?: GlobalMapMarker[]
  note?: string
}

declare global {
  interface Window { Cesium?: any }
}

let cesiumLoader: Promise<any> | null = null

function loadCesium(): Promise<any> {
  if (window.Cesium) return Promise.resolve(window.Cesium)
  if (cesiumLoader) return cesiumLoader

  cesiumLoader = new Promise((resolve, reject) => {
    const cssId = 'shoppex-cesium-widgets-css'
    if (!document.getElementById(cssId)) {
      const link = document.createElement('link')
      link.id = cssId
      link.rel = 'stylesheet'
      link.href = 'https://cesium.com/downloads/cesiumjs/releases/1.127/Build/Cesium/Widgets/widgets.css'
      document.head.appendChild(link)
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-shoppex-cesium]')
    if (existing) {
      existing.addEventListener('load', () => window.Cesium ? resolve(window.Cesium) : reject(new Error('Cesium library did not initialize.')), { once: true })
      existing.addEventListener('error', () => reject(new Error('Could not load CesiumJS. Check the internet connection.')), { once: true })
      return
    }

    const script = document.createElement('script')
    script.dataset.shoppexCesium = 'true'
    script.src = 'https://cesium.com/downloads/cesiumjs/releases/1.127/Build/Cesium/Cesium.js'
    script.async = true
    script.onload = () => window.Cesium ? resolve(window.Cesium) : reject(new Error('Cesium library did not initialize.'))
    script.onerror = () => reject(new Error('Could not load CesiumJS. Check the internet connection.'))
    document.head.appendChild(script)
  }).catch(error => {
    cesiumLoader = null
    throw error
  })
  return cesiumLoader
}


function GlobalOrderMap() {
  const [data, setData] = useState<GlobalMapPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [mapError, setMapError] = useState('')
  const [selected, setSelected] = useState<GlobalMapMarker | null>(null)
const [cameraTracking, setCameraTracking] = useState(false)
  const globeRef = useRef<HTMLDivElement | null>(null)
  const dataRef = useRef<GlobalMapPayload | null>(null)

  const refreshData = useCallback(async () => {
    setRefreshing(true)

    try {
      const result = await api<GlobalMapPayload>('/admin/global-order-map')
      dataRef.current = result
      setData(result)
      setMapError('')
    } catch (error) {
      setMapError(
        error instanceof Error
          ? error.message
          : 'Could not load Global Order Map data.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  const flyToMarker = useCallback((marker: GlobalMapMarker) => {
    const c = marker.location?.coordinates
    const lat = Number(c?.latitude)
    const lon = Number(c?.longitude)
    const viewer = (globeRef.current as any)?.__cesiumViewer

    if (
      viewer &&
      !viewer.isDestroyed() &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      window.Cesium
    ) {
      viewer.camera.flyTo({
        destination: window.Cesium.Cartesian3.fromDegrees(lon, lat, 2500000),
        duration: 1.2,
      })
    }
  }, [])

  const toggleCameraTrack = useCallback((marker: GlobalMapMarker) => {
    const c = marker.location?.coordinates
    const lat = Number(c?.latitude)
    const lon = Number(c?.longitude)
    const viewer = (globeRef.current as any)?.__cesiumViewer
    const Cesium = window.Cesium

    if (!viewer || viewer.isDestroyed() || !Cesium) return

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

    setCameraTracking(prev => {
      const next = !prev
      if (next) {
        // Cesium infoBox 카메라 버튼과 유사하게 대상 좌표로 접근/시점 고정
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(lon, lat - 3.2, 1400000),
          orientation: {
            heading: Cesium.Math.toRadians(0),
            pitch: Cesium.Math.toRadians(-52),
            roll: 0,
          },
          duration: 1.1,
        })
      } else {
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(lon, lat, 2500000),
          orientation: {
            heading: Cesium.Math.toRadians(0),
            pitch: Cesium.Math.toRadians(-90),
            roll: 0,
          },
          duration: 0.9,
        })
      }
      return next
    })
  }, [])

  useEffect(() => {
    if (!selected) {
      setCameraTracking(false)
    }
  }, [selected])

  const updateMarkers = useCallback(() => {
    const viewer = (globeRef.current as any)?.__cesiumViewer
    const Cesium = window.Cesium

    if (!viewer || viewer.isDestroyed() || !Cesium) return

    viewer.entities.removeAll()

    const markers = dataRef.current?.markers ?? []
    const pinCanvas = document.createElement('canvas')
    pinCanvas.width = 128
    pinCanvas.height = 160

    const ctx = pinCanvas.getContext('2d')!

    const glow = ctx.createRadialGradient(64, 65, 5, 64, 65, 58)
    glow.addColorStop(0, 'rgba(65,210,255,0.65)')
    glow.addColorStop(0.5, 'rgba(35,160,255,0.20)')
    glow.addColorStop(1, 'rgba(35,160,255,0)')

    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 128, 160)

    ctx.beginPath()
    ctx.moveTo(64, 145)
    ctx.bezierCurveTo(52, 122, 22, 91, 22, 61)
    ctx.bezierCurveTo(22, 8, 106, 8, 106, 61)
    ctx.bezierCurveTo(106, 91, 76, 122, 64, 145)
    ctx.closePath()

    const pinGradient = ctx.createLinearGradient(25, 20, 100, 125)
    pinGradient.addColorStop(0, '#d9fbff')
    pinGradient.addColorStop(0.25, '#49d9ff')
    pinGradient.addColorStop(0.65, '#087de9')
    pinGradient.addColorStop(1, '#073b91')

    ctx.fillStyle = pinGradient
    ctx.shadowColor = '#35cfff'
    ctx.shadowBlur = 22
    ctx.fill()

    ctx.shadowBlur = 0
    ctx.strokeStyle = '#a8f3ff'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(64, 59, 16, 0, Math.PI * 2)
    ctx.fillStyle = '#eaffff'
    ctx.shadowColor = '#55eaff'
    ctx.shadowBlur = 20
    ctx.fill()

    ctx.beginPath()
    ctx.arc(64, 59, 8, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()

    ctx.shadowBlur = 0

    markers.forEach((marker, index) => {
      const coords = marker.location?.coordinates
      const lat = Number(coords?.latitude)
      const lon = Number(coords?.longitude)

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) return

      const entity = viewer.entities.add({
        id: `customer-${index}-${marker.email ?? 'unknown'}`,
        name: marker.name || marker.email || 'Customer',
        position: Cesium.Cartesian3.fromDegrees(lon, lat, 1000),
        billboard: {
          image: pinCanvas,
          width: 38,
          height: 48,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          scaleByDistance: new Cesium.NearFarScalar(100000, 1.0, 15000000, 0.55),
          disableDepthTestDistance: 0,
        },
        label: {
          text: marker.name || marker.email || 'Customer',
          font: '12px sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -52),
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 9000000),
        },
        description:
          `<strong>${String(marker.name || 'Customer')}</strong><br/>` +
          `${String(marker.email || '')}<br/>` +
          `Orders: ${Number(marker.orderCount || 0)}<br/>` +
          `Purchases: ${String(marker.currency || 'USD')} ` +
          `${Number(marker.totalPurchaseAmount || 0).toFixed(2)}`,
      })

      entity.properties = new Cesium.PropertyBag({
        customerEmail: marker.email || '',
      })
    })
  }, [])

  useEffect(() => {
    updateMarkers()
  }, [data, updateMarkers])

  useEffect(() => {
    let cancelled = false
    let viewer: any = null

    const initialize = async () => {
      try {
        const Cesium = await loadCesium()

        if (cancelled || !globeRef.current) return

        viewer = new Cesium.Viewer(globeRef.current, {
          baseLayer: new Cesium.ImageryLayer(
            new Cesium.UrlTemplateImageryProvider({
              url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              credit: '© OpenStreetMap contributors',
            })
          ),
          terrainProvider: new Cesium.EllipsoidTerrainProvider(),
          baseLayerPicker: false,
          geocoder: false,
          homeButton: false,
          sceneModePicker: false,
          navigationHelpButton: false,
          animation: false,
          timeline: false,
          fullscreenButton: false,
          infoBox: true,
          selectionIndicator: true,
        })

        ;(globeRef.current as any).__cesiumViewer = viewer

        viewer.scene.globe.enableLighting = true
        viewer.scene.globe.showGroundAtmosphere = true
        viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#030817')

        viewer.scene.skyAtmosphere.show = true
        viewer.scene.skyAtmosphere.hueShift = -0.08
        viewer.scene.skyAtmosphere.saturationShift = 0.25
        viewer.scene.skyAtmosphere.brightnessShift = 0.15

        viewer.selectedEntityChanged.addEventListener((entity: any) => {
          if (!entity) {
            setSelected(null)
            return
          }

          const email = entity.properties?.customerEmail?.getValue?.()
          const match = dataRef.current?.markers?.find(marker => marker.email === email)
          setSelected(match ?? null)
        })

        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(0, 20, 22000000),
          duration: 1.5,
        })

        updateMarkers()
      } catch (error) {
        if (!cancelled) {
          setMapError(
            error instanceof Error
              ? error.message
              : 'Cesium globe could not be initialized.'
          )
        }
      }
    }

    void initialize()

    return () => {
      cancelled = true

      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy()
      }

      if (globeRef.current) {
        delete (globeRef.current as any).__cesiumViewer
      }
    }
  }, [updateMarkers])

  const markerCount =
    data?.markers?.filter(marker => {
      const c = marker.location?.coordinates
      const lat = Number(c?.latitude)
      const lon = Number(c?.longitude)

      return (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180
      )
    }).length ?? 0

  const countryList = data?.countryCounts ?? []
  const maxCountryCount = Math.max(1, ...countryList.map(c => Number(c.customerCount || 0)))
  const totalOrdersSum = (data?.markers ?? []).reduce((acc, m) => acc + Number(m.orderCount || 0), 0)
  const totalRevenueSum = (data?.markers ?? []).reduce((acc, m) => acc + Number(m.totalPurchaseAmount || 0), 0)

 return (
    <section className="admin-panel global-map-panel full-globe-hud">
      <div className="full-globe-canvas-wrap">
        <div
          className="global-map-globe full-globe-viewer"
          ref={(node) => { globeRef.current = node }}
        />
        <div className="full-globe-vignette" />
      </div>

      <div className="full-globe-overlay">
        {/* 상단 헤더 & 3개 핵심 KPI */}
        <div className="full-globe-top-bar">
          <div className="full-globe-header-card">
            <div>
              <span className="admin-kicker">CUSTOMER GEOGRAPHY</span>
              <h3>Global Order Map</h3>
              <p>One marker per customer, using the cached first-order location.</p>
            </div>

            <div className="global-map-meta">
              <span className="admin-live">
                <i />
                MANUAL REFRESH
              </span>

              <button
                className="admin-secondary"
                onClick={() => void refreshData()}
                disabled={refreshing}
              >
                <RefreshCw size={14} />
                {refreshing ? 'Refreshing...' : 'Refresh data'}
              </button>
            </div>
          </div>

          {mapError && (
            <div className="admin-alert">
              <X size={16} />
              <span>{mapError}</span>
            </div>
          )}

          <div className="full-globe-kpi-row">
            <article className="hud-float-card full-globe-kpi">
              <small>UNIQUE CUSTOMERS</small>
              <strong>{loading ? '—' : data?.customerCount ?? 0}</strong>
            </article>

            <article className="hud-float-card full-globe-kpi">
              <small>COUNTRIES</small>
              <strong>{loading ? '—' : countryList.length}</strong>
            </article>

            <article className="hud-float-card full-globe-kpi">
              <small>MAPPED CUSTOMERS</small>
              <strong>{loading ? '—' : markerCount}</strong>
            </article>
          </div>
        </div>

        {/* 중앙 좌·우 플로팅 패널 (중앙 지구본 중심 영역은 개방 유지) */}
        <div className="full-globe-mid-row">
          <aside className="full-globe-side-col">
            <div className="hud-float-card">
             <div className="hud-card-head">
                <span className="admin-kicker">TARGET TELEMETRY</span>
                
              </div>
              <h4 className="hud-card-title">Country Distribution</h4>
              <div className="hud-scroll-list">
                {countryList.length ? countryList.map(item => (
                  <div className="hud-insight-row" key={item.country}>
                    <span className="space-dot" />
                    <div className="hud-insight-copy">
                      <b>{item.country}</b>
                      <small>{item.customerCount} customer{item.customerCount === 1 ? '' : 's'}</small>
                    </div>
                    <span className="hud-pill-badge">{item.customerCount}</span>
                  </div>
                )) : <p className="hud-muted">No country breakdown yet.</p>}
              </div>
            </div>

            <div className="hud-float-card">
              <div className="hud-card-head">
                <span className="admin-kicker">TRACKED NODES</span>
                <Users size={15} />
              </div>
              <h4 className="hud-card-title">Customer Locations</h4>
              <div className="hud-scroll-list">
                {(data?.markers ?? []).map((marker, index) => {
                  const isSelected = selected?.email && selected.email === marker.email
                  return (
                    <button
                      type="button"
                      className={`hud-node-btn ${isSelected ? 'is-active' : ''}`}
                      key={`${marker.email}-${index}`}
                      onClick={() => {
                        setSelected(marker)
                        flyToMarker(marker)
                      }}
                    >
                      <span className="space-dot" />
                      <span className="hud-node-text">
                        <b>{marker.name || marker.email || 'Customer'}</b>
                        <small>{marker.location?.country || 'Unknown'} · {marker.orderCount ?? 0} orders</small>
                      </span>
                      <ChevronRight size={14} />
                    </button>
                  )
                })}
                {!(data?.markers ?? []).length && !loading && (
                  <p className="hud-muted">No mapped customer locations.</p>
                )}
              </div>
            </div>
          </aside>

          <div className="full-globe-center-spacer" />

          <aside className="full-globe-side-col">
            <div className="hud-float-card hud-target-card">
              <div className="hud-card-head">
                <span className="admin-kicker">TARGET TELEMETRY</span>
                {selected && (
                  <div className="hud-target-head-actions">
                    <button
                      type="button"
                      className={`hud-camera-btn ${cameraTracking ? 'is-tracking' : ''}`}
                      onClick={() => toggleCameraTrack(selected)}
                      title={cameraTracking ? 'Reset camera angle' : 'Focus & angle camera on target'}
                      aria-label="Toggle target camera view"
                    >
                      <Video size={14} />
                    </button>
                    {/* <button
                      type="button"
                      className="hud-clear-btn"
                      onClick={() => {
                        setCameraTracking(false)
                        setSelected(null)
                      }}
                      aria-label="Clear selected customer"
                    >
                      <X size={14} />
                    </button> */}
                  </div>
                )}
                {selected && (
                  <button
                    type="button"
                    className="hud-clear-btn"
                    onClick={() => setSelected(null)}
                    aria-label="Clear selected customer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {selected ? (
                <>
                  <h4 className="hud-target-name">{selected.name || 'Customer'}</h4>
                  <p className="hud-target-sub">{selected.email || 'Email unavailable'}</p>

                  <div className="hud-metrics-2x2">
                    <div className="hud-metric-cell">
                      <small>ORDERS</small>
                      <strong>{Number(selected.orderCount ?? 0)}</strong>
                    </div>
                    <div className="hud-metric-cell">
                      <small>PURCHASES</small>
                      <strong>{money(Number(selected.totalPurchaseAmount || 0))}</strong>
                    </div>
                    <div className="hud-metric-cell">
                      <small>COUNTRY</small>
                      <strong>{selected.location?.country || '—'}</strong>
                    </div>
                    <div className="hud-metric-cell">
                      <small>CITY</small>
                      <strong>{selected.location?.city || '—'}</strong>
                    </div>
                  </div>
                </>
              ) : (
                <div className="hud-empty-target">
                  <h4 className="hud-target-name">NO TARGET LOCKED</h4>
                  <p className="hud-target-sub">Select a customer marker or list item to inspect order telemetry.</p>
                </div>
              )}
            </div>

            <div className="hud-float-card">
              <div className="hud-card-head">
                <span className="admin-kicker">NETWORK SUMMARY</span>
                <Activity size={15} />
              </div>
              <div className="hud-summary-stack">
                <div className="hud-summary-box">
                  <strong>{loading ? '—' : data?.customerCount ?? 0}</strong>
                  <small>UNIQUE CUSTOMERS</small>
                </div>
                <div className="hud-summary-box">
                  <strong>{loading ? '—' : countryList.length}</strong>
                  <small>COUNTRIES</small>
                </div>
                <div className="hud-summary-box">
                  <strong>{loading ? '—' : totalOrdersSum}</strong>
                  <small>RECORDED ORDERS</small>
                </div>
              </div>
            </div>
          </aside>
          <div className="hud-float-card hud-radar-card">
              <div className="hud-card-head">
                <span className="admin-kicker">ORBITAL RADAR SCAN</span>
                <Activity size={15} />
              </div>

              <div className="hud-radar-stage">
                <div className="hud-radar-grid" />
                <div className="hud-radar-disc">
                  <div className="hud-radar-sweep" />
                  <div className="hud-radar-inner-ring" />
                  <div className="hud-radar-center-dot" />

                  {(data?.markers ?? []).map((marker, index) => {
                    const coords = marker.location?.coordinates
                    const lat = Number(coords?.latitude)
                    const lon = Number(coords?.longitude)

                    if (
                      !Number.isFinite(lat) ||
                      !Number.isFinite(lon) ||
                      lat < -90 ||
                      lat > 90 ||
                      lon < -180 ||
                      lon > 180
                    ) return null

                    // 원형 디스크 반경 내 상대 분포 좌표 계산 (-1 ~ 1 범위)
                    const normX = lon / 180
                    const normY = -lat / 90
                    const radiusFactor = Math.min(1, Math.hypot(normX, normY))
                    const angle = Math.atan2(normY, normX)
                    const clampedR = radiusFactor * 0.82
                    const leftPct = 50 + Math.cos(angle) * clampedR * 50
                    const topPct = 50 + Math.sin(angle) * clampedR * 50
                    const isSelected = selected?.email && selected.email === marker.email

                    return (
                      <button
                        type="button"
                        key={`radar-${marker.email}-${index}`}
                        className={`hud-radar-dot ${isSelected ? 'is-selected' : ''}`}
                        style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                        title={`${marker.name || marker.email || 'Customer'} (${marker.location?.country || 'Unknown'})`}
                        onClick={() => {
                          setSelected(marker)
                          flyToMarker(marker)
                        }}
                      />
                    )
                  })}
                </div>
              </div>

              <div className="hud-radar-caption">
                <span>RELATIVE NODE DISTRIBUTION</span>
                <strong>{markerCount} NODES</strong>
              </div>
            </div>
        </div>
        

        {/* 하단 플로팅 2단 위젯 */}
        <div className="full-globe-bottom-row">
          <div className="hud-float-card">
            <div className="hud-card-head">
              <span className="admin-kicker">ORDER VOLUME SNAPSHOT</span>
              <ShoppingCart size={15} />
            </div>
            <div className="hud-bottom-metrics">
              <div>
                <small>MAPPED NODES</small>
                <strong>{markerCount}</strong>
              </div>
              <div>
                <small>TOTAL ORDERS</small>
                <strong>{totalOrdersSum}</strong>
              </div>
              <div>
                <small>CUMULATIVE VALUE</small>
                <strong>{money(totalRevenueSum)}</strong>
              </div>
            </div>
          </div>

          <div className="hud-float-card">
            <div className="hud-card-head">
              <span className="admin-kicker">REGIONAL SHARE BARS</span>
              <Globe size={15} />
            </div>
            <div className="hud-bar-list">
              {countryList.slice(0, 5).map(item => {
                const pct = Math.round((Number(item.customerCount || 0) / maxCountryCount) * 100)
                return (
                  <div className="hud-bar-item" key={item.country}>
                    <div className="hud-bar-label">
                      <span>{item.country}</span>
                      <b>{item.customerCount}</b>
                    </div>
                    <div className="hud-bar-track">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
              {!countryList.length && <p className="hud-muted">No regional distribution data.</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
