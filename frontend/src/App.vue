<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import {
  Search, ShoppingBag, Heart, ClipboardList, Sun, Moon,
  User, LogOut, Plus, Minus, Trash2, X, Star, Package,
  Truck, CircleCheck, Clock, SlidersHorizontal, ChevronDown,
  ArrowUpDown, Store, Mail, Phone, MapPin, ShoppingCart
} from 'lucide-vue-next'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

// Auth
const token = ref(null)
const user = ref(null)
const showAuth = ref(false)
const authMode = ref('login')
const authForm = ref({ email: '', name: '', password: '' })
const authError = ref('')
const authLoading = ref(false)

// App
const products = ref([])
const categories = ref([])
const orders = ref([])
const loading = ref(true)
const cart = ref([])
const favorites = ref([])
const showCart = ref(false)
const notification = ref('')
const search = ref('')
const activeCategory = ref('Todos')
const sortBy = ref('default')
const currentView = ref('shop')
const selectedProduct = ref(null)
const ordersPolling = ref(null)
const darkMode = ref(false)
const showProfile = ref(false)

function authHeaders() {
  return token.value ? { Authorization: `Bearer ${token.value}` } : {}
}
function isLoggedIn() { return !!token.value }

const cartCount = computed(() => cart.value.reduce((s, i) => s + i.qty, 0))
const cartTotal = computed(() => cart.value.reduce((s, i) => s + i.price * i.qty, 0))

const filteredProducts = computed(() => {
  let result = products.value.filter(p => {
    const ms = p.name.toLowerCase().includes(search.value.toLowerCase()) ||
      p.description.toLowerCase().includes(search.value.toLowerCase())
    const mc = activeCategory.value === 'Todos' || p.category === activeCategory.value
    return ms && mc
  })
  switch (sortBy.value) {
    case 'price-asc': result.sort((a, b) => a.price - b.price); break
    case 'price-desc': result.sort((a, b) => b.price - a.price); break
    case 'name': result.sort((a, b) => a.name.localeCompare(b.name)); break
    case 'rating': result.sort((a, b) => b.rating - a.rating); break
  }
  return result
})

const resultsText = computed(() => {
  const n = filteredProducts.value.length
  return `${n} producto${n !== 1 ? 's' : ''}`
})

function saveCart() { localStorage.setItem('cart', JSON.stringify(cart.value)) }
function saveFavorites() {
  localStorage.setItem('favorites', JSON.stringify(favorites.value))
  if (isLoggedIn()) {
    fetch(`${API}/auth/favorites`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ favorites: favorites.value }),
    }).catch(() => {})
  }
}

watch(cart, saveCart, { deep: true })
watch(favorites, saveFavorites, { deep: true })
watch(darkMode, (v) => {
  localStorage.setItem('darkMode', JSON.stringify(v))
  document.documentElement.setAttribute('data-theme', v ? 'dark' : 'light')
})

async function handleAuth() {
  authError.value = ''
  authLoading.value = true
  try {
    const endpoint = authMode.value === 'login' ? 'login' : 'register'
    const body = authMode.value === 'login'
      ? { email: authForm.value.email, password: authForm.value.password }
      : { ...authForm.value }
    const res = await fetch(`${API}/auth/${endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Error de autenticación')
    token.value = data.token
    user.value = data.user
    favorites.value = data.user.favorites || []
    localStorage.setItem('token', data.token)
    localStorage.setItem('user', JSON.stringify(data.user))
    showAuth.value = false
    authForm.value = { email: '', name: '', password: '' }
    notify(`Bienvenido, ${data.user.name}`)
  } catch (e) { authError.value = e.message }
  finally { authLoading.value = false }
}

function logout() {
  token.value = null; user.value = null; favorites.value = []; orders.value = []
  localStorage.removeItem('token'); localStorage.removeItem('user')
  showProfile.value = false; currentView.value = 'shop'; notify('Sesión cerrada')
}

onMounted(async () => {
  const savedTheme = localStorage.getItem('darkMode')
  if (savedTheme !== null) darkMode.value = JSON.parse(savedTheme)
  document.documentElement.setAttribute('data-theme', darkMode.value ? 'dark' : 'light')

  const savedToken = localStorage.getItem('token')
  const savedUser = localStorage.getItem('user')
  if (savedToken && savedUser) {
    token.value = savedToken; user.value = JSON.parse(savedUser)
    try {
      const res = await fetch(`${API}/auth/profile`, { headers: authHeaders() })
      if (res.ok) { const p = await res.json(); favorites.value = p.favorites || [] }
    } catch {}
  }
  try {
    const sc = localStorage.getItem('cart')
    if (sc) cart.value = JSON.parse(sc)
    if (!isLoggedIn()) { const sf = localStorage.getItem('favorites'); if (sf) favorites.value = JSON.parse(sf) }
  } catch {}

  try {
    const [pr, cr] = await Promise.all([fetch(`${API}/products`), fetch(`${API}/categories`)])
    products.value = await pr.json(); categories.value = ['Todos', ...(await cr.json())]
  } catch (e) { console.error(e) }
  finally { loading.value = false }
})

function addToCart(product) {
  if (product.stock <= 0) return notify('Sin stock disponible')
  const ex = cart.value.find(i => i.id === product.id)
  if (ex) { if (ex.qty >= product.stock) return notify('Stock máximo'); ex.qty++ }
  else cart.value.push({ ...product, qty: 1 })
  notify(`${product.name} agregado`)
}
function removeFromCart(id) { cart.value = cart.value.filter(i => i.id !== id) }
function updateQty(id, d) {
  const it = cart.value.find(i => i.id === id); if (!it) return
  const pr = products.value.find(p => p.id === id)
  const nq = it.qty + d
  if (nq <= 0) return removeFromCart(id)
  if (pr && nq > pr.stock) return notify('Stock máximo')
  it.qty = nq
}
function toggleFavorite(pid) {
  const i = favorites.value.indexOf(pid)
  if (i >= 0) favorites.value.splice(i, 1); else favorites.value.push(pid)
}
function isFav(pid) { return favorites.value.includes(pid) }

async function checkout() {
  if (!isLoggedIn()) { showCart.value = false; showAuth.value = true; return notify('Inicia sesión para comprar') }
  try {
    const res = await fetch(`${API}/orders`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ items: cart.value }),
    })
    if (!res.ok) throw new Error()
    const order = await res.json()
    cart.value = []; showCart.value = false
    const pr = await fetch(`${API}/products`); products.value = await pr.json()
    notify(`Orden #${order.id} confirmada`)
  } catch { notify('Error al procesar') }
}

async function loadOrders() {
  if (!isLoggedIn()) return
  const r = await fetch(`${API}/orders`, { headers: authHeaders() }); orders.value = await r.json()
}
function switchView(v) {
  if (v === 'orders' && !isLoggedIn()) { showAuth.value = true; return }
  if (currentView.value === v) { currentView.value = 'shop'; stopPoll(); return }
  currentView.value = v
  if (v === 'orders') { loadOrders(); startPoll() } else stopPoll()
}
function startPoll() { stopPoll(); ordersPolling.value = setInterval(loadOrders, 5000) }
function stopPoll() { if (ordersPolling.value) { clearInterval(ordersPolling.value); ordersPolling.value = null } }

function notify(msg) { notification.value = msg; setTimeout(() => notification.value = '', 2500) }
function fmtDate(iso) {
  return new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function stockLabel(s) {
  if (s <= 0) return { text: 'Agotado', cls: 'out' }
  if (s <= 5) return { text: `Quedan ${s}`, cls: 'low' }
  return { text: 'Disponible', cls: 'ok' }
}
function statusIcon(s) {
  return { pendiente: Clock, confirmado: Package, enviado: Truck, entregado: CircleCheck }[s] || Clock
}
function statusColor(s) {
  return { pendiente: '#f59e0b', confirmado: '#3b82f6', enviado: '#8b5cf6', entregado: '#22c55e' }[s] || '#f59e0b'
}
</script>

<template>
  <div class="app">
    <!-- Toast -->
    <Transition name="toast">
      <div v-if="notification" class="toast">{{ notification }}</div>
    </Transition>

    <!-- Nav -->
    <nav>
      <div class="nav-inner">
        <div class="nav-brand" @click="currentView = 'shop'; stopPoll()">
          <Store :size="22" />
          <span>Tienda Tech</span>
        </div>
        <div class="nav-actions">
          <button class="nav-btn" @click="darkMode = !darkMode" :title="darkMode ? 'Tema claro' : 'Tema oscuro'">
            <Sun v-if="darkMode" :size="18" />
            <Moon v-else :size="18" />
          </button>
          <button class="nav-btn" :class="{ active: currentView === 'favorites' }" @click="switchView('favorites')">
            <Heart :size="18" :fill="favorites.length ? 'currentColor' : 'none'" />
            <span class="nav-label">Favoritos</span>
            <span v-if="favorites.length" class="pill">{{ favorites.length }}</span>
          </button>
          <button class="nav-btn" :class="{ active: currentView === 'orders' }" @click="switchView('orders')">
            <ClipboardList :size="18" />
            <span class="nav-label">Órdenes</span>
          </button>
          <button class="nav-btn cart-trigger" @click="showCart = true">
            <ShoppingBag :size="18" />
            <span class="nav-label">Carrito</span>
            <span v-if="cartCount" class="pill accent">{{ cartCount }}</span>
          </button>
          <button v-if="!isLoggedIn()" class="nav-btn primary" @click="showAuth = true">
            <User :size="18" />
            <span class="nav-label">Entrar</span>
          </button>
          <button v-else class="nav-btn avatar-btn" @click="showProfile = !showProfile">
            <span class="avatar">{{ user.name.charAt(0) }}</span>
            <span class="nav-label">{{ user.name.split(' ')[0] }}</span>
          </button>
        </div>
      </div>
    </nav>

    <!-- Profile Popover -->
    <div v-if="showProfile" class="popover-bg" @click="showProfile = false"></div>
    <Transition name="pop">
      <div v-if="showProfile && isLoggedIn()" class="popover">
        <div class="popover-user">
          <span class="avatar lg">{{ user.name.charAt(0) }}</span>
          <div><strong>{{ user.name }}</strong><p>{{ user.email }}</p></div>
        </div>
        <div class="popover-stats">
          <div class="pstat"><span>{{ favorites.length }}</span><small>Favoritos</small></div>
          <div class="pstat"><span>{{ orders.length }}</span><small>Órdenes</small></div>
        </div>
        <button class="popover-logout" @click="logout"><LogOut :size="16" /> Cerrar sesión</button>
      </div>
    </Transition>

    <!-- Toolbar (search + filters) -->
    <section v-if="currentView === 'shop' || currentView === 'favorites'" class="toolbar">
      <div class="search-wrap">
        <Search :size="18" class="search-ico" />
        <input v-model="search" placeholder="Buscar productos..." />
      </div>
      <div class="toolbar-row">
        <div v-if="currentView === 'shop'" class="chips">
          <button v-for="c in categories" :key="c" :class="['chip', { on: activeCategory === c }]" @click="activeCategory = c">{{ c }}</button>
        </div>
        <div class="toolbar-end">
          <div class="sort-wrap">
            <ArrowUpDown :size="15" />
            <select v-model="sortBy">
              <option value="default">Relevancia</option>
              <option value="price-asc">Precio: menor</option>
              <option value="price-desc">Precio: mayor</option>
              <option value="name">Nombre A-Z</option>
              <option value="rating">Mejor valorados</option>
            </select>
          </div>
          <span class="count">{{ resultsText }}</span>
        </div>
      </div>
    </section>

    <!-- SHOP -->
    <main v-if="currentView === 'shop'">
      <div v-if="loading" class="grid">
        <div v-for="n in 8" :key="n" class="card skeleton"><div class="sk-img"></div><div class="sk-body"><div class="sk-line w60"></div><div class="sk-line w40"></div><div class="sk-line w80"></div></div></div>
      </div>
      <div v-else-if="!filteredProducts.length" class="empty">
        <Search :size="48" :stroke-width="1" />
        <p>No se encontraron productos</p>
        <button class="btn-ghost" @click="search = ''; activeCategory = 'Todos'">Limpiar filtros</button>
      </div>
      <TransitionGroup v-else name="card-anim" tag="div" class="grid">
        <div v-for="p in filteredProducts" :key="p.id" class="card" @click="selectedProduct = p">
          <div class="card-visual">
            <img :src="p.image" :alt="p.name" />
            <span :class="['stock-tag', stockLabel(p.stock).cls]">{{ stockLabel(p.stock).text }}</span>
            <button class="heart-btn" :class="{ liked: isFav(p.id) }" @click.stop="toggleFavorite(p.id)">
              <Heart :size="16" :fill="isFav(p.id) ? 'currentColor' : 'none'" />
            </button>
          </div>
          <div class="card-info">
            <span class="card-cat">{{ p.category }}</span>
            <h3>{{ p.name }}</h3>
            <div class="card-rating"><Star :size="13" fill="#f59e0b" stroke="none" /> {{ p.rating }}</div>
            <div class="card-bottom">
              <span class="card-price">${{ p.price.toFixed(2) }}</span>
              <button class="btn-add" :disabled="p.stock <= 0" @click.stop="addToCart(p)">
                <Plus :size="16" />
              </button>
            </div>
          </div>
        </div>
      </TransitionGroup>
    </main>

    <!-- FAVORITES -->
    <main v-else-if="currentView === 'favorites'">
      <h2 class="view-title"><Heart :size="22" /> Mis Favoritos</h2>
      <div v-if="!favorites.length" class="empty">
        <Heart :size="48" :stroke-width="1" />
        <p>No tienes favoritos aún</p>
        <button class="btn-ghost" @click="currentView = 'shop'">Explorar productos</button>
      </div>
      <div v-else class="grid">
        <div v-for="p in products.filter(x => favorites.includes(x.id))" :key="p.id" class="card" @click="selectedProduct = p">
          <div class="card-visual">
            <img :src="p.image" :alt="p.name" />
            <span :class="['stock-tag', stockLabel(p.stock).cls]">{{ stockLabel(p.stock).text }}</span>
            <button class="heart-btn liked" @click.stop="toggleFavorite(p.id)"><Heart :size="16" fill="currentColor" /></button>
          </div>
          <div class="card-info">
            <span class="card-cat">{{ p.category }}</span>
            <h3>{{ p.name }}</h3>
            <div class="card-rating"><Star :size="13" fill="#f59e0b" stroke="none" /> {{ p.rating }}</div>
            <div class="card-bottom">
              <span class="card-price">${{ p.price.toFixed(2) }}</span>
              <button class="btn-add" :disabled="p.stock <= 0" @click.stop="addToCart(p)"><Plus :size="16" /></button>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- ORDERS -->
    <main v-else-if="currentView === 'orders'">
      <h2 class="view-title"><ClipboardList :size="22" /> Historial de Órdenes</h2>
      <div v-if="!orders.length" class="empty">
        <ShoppingCart :size="48" :stroke-width="1" />
        <p>Aún no has hecho pedidos</p>
        <button class="btn-ghost" @click="currentView = 'shop'">Ir a la tienda</button>
      </div>
      <div v-else class="orders">
        <div v-for="o in orders" :key="o.id" class="ocard">
          <div class="ocard-top">
            <div>
              <span class="ocard-id">#{{ o.id }}</span>
              <span class="ocard-date">{{ fmtDate(o.date) }}</span>
            </div>
            <div class="ocard-right">
              <span class="ostatus" :style="{ '--sc': statusColor(o.status) }">
                <component :is="statusIcon(o.status)" :size="14" /> {{ o.status }}
              </span>
              <span class="ocard-total">${{ o.total.toFixed(2) }}</span>
            </div>
          </div>
          <div class="ocard-items">
            <div v-for="it in o.items" :key="it.id" class="oitem">
              <img :src="it.image" />
              <span class="oitem-name">{{ it.name }}</span>
              <span class="oitem-qty">x{{ it.qty }}</span>
              <span class="oitem-price">${{ (it.price * it.qty).toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Product Detail -->
    <Transition name="modal">
      <div v-if="selectedProduct" class="overlay" @click.self="selectedProduct = null">
        <div class="detail">
          <button class="close-x" @click="selectedProduct = null"><X :size="20" /></button>
          <img :src="selectedProduct.image" class="detail-img" />
          <div class="detail-body">
            <span class="card-cat">{{ selectedProduct.category }}</span>
            <h2>{{ selectedProduct.name }}</h2>
            <div class="card-rating"><Star :size="14" fill="#f59e0b" stroke="none" /> {{ selectedProduct.rating }} / 5</div>
            <p class="detail-desc">{{ selectedProduct.description }}</p>
            <div class="detail-foot">
              <div>
                <span class="detail-price">${{ selectedProduct.price.toFixed(2) }}</span>
                <span :class="['stock-inline', stockLabel(selectedProduct.stock).cls]">{{ stockLabel(selectedProduct.stock).text }}</span>
              </div>
              <div class="detail-actions">
                <button class="btn-outline" :class="{ liked: isFav(selectedProduct.id) }" @click="toggleFavorite(selectedProduct.id)">
                  <Heart :size="16" :fill="isFav(selectedProduct.id) ? 'currentColor' : 'none'" />
                  {{ isFav(selectedProduct.id) ? 'Guardado' : 'Favorito' }}
                </button>
                <button class="btn-primary" :disabled="selectedProduct.stock <= 0" @click="addToCart(selectedProduct)">
                  <ShoppingBag :size="16" />
                  {{ selectedProduct.stock <= 0 ? 'Agotado' : 'Agregar' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Auth Modal -->
    <Transition name="modal">
      <div v-if="showAuth" class="overlay" @click.self="showAuth = false">
        <div class="auth-card">
          <button class="close-x" @click="showAuth = false"><X :size="20" /></button>
          <div class="auth-header">
            <Store :size="32" />
            <h2>{{ authMode === 'login' ? 'Bienvenido' : 'Crear cuenta' }}</h2>
            <p>{{ authMode === 'login' ? 'Inicia sesión en tu cuenta' : 'Regístrate para comenzar' }}</p>
          </div>
          <form @submit.prevent="handleAuth" class="auth-form">
            <div v-if="authMode === 'register'" class="field">
              <label>Nombre</label>
              <input v-model="authForm.name" type="text" placeholder="Tu nombre" required />
            </div>
            <div class="field">
              <label>Email</label>
              <input v-model="authForm.email" type="email" placeholder="correo@ejemplo.com" required />
            </div>
            <div class="field">
              <label>Contraseña</label>
              <input v-model="authForm.password" type="password" placeholder="••••••••" required minlength="6" />
            </div>
            <p v-if="authError" class="field-error">{{ authError }}</p>
            <button type="submit" class="btn-primary full" :disabled="authLoading">
              {{ authLoading ? 'Cargando...' : (authMode === 'login' ? 'Iniciar sesión' : 'Crear cuenta') }}
            </button>
          </form>
          <p class="auth-toggle">
            {{ authMode === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?' }}
            <a @click="authMode = authMode === 'login' ? 'register' : 'login'; authError = ''">
              {{ authMode === 'login' ? 'Regístrate' : 'Inicia sesión' }}
            </a>
          </p>
        </div>
      </div>
    </Transition>

    <!-- Cart Drawer -->
    <Transition name="drawer">
      <div v-if="showCart" class="overlay cart-overlay" @click.self="showCart = false">
        <aside class="drawer">
          <div class="drawer-head">
            <h2><ShoppingBag :size="20" /> Carrito <span v-if="cartCount">({{ cartCount }})</span></h2>
            <button class="close-x sm" @click="showCart = false"><X :size="18" /></button>
          </div>
          <div v-if="!cart.length" class="drawer-empty">
            <ShoppingBag :size="40" :stroke-width="1" />
            <p>Tu carrito está vacío</p>
          </div>
          <div v-else class="drawer-items">
            <TransitionGroup name="cart-anim">
              <div v-for="it in cart" :key="it.id" class="ditem">
                <img :src="it.image" />
                <div class="ditem-info">
                  <h4>{{ it.name }}</h4>
                  <span class="ditem-unit">${{ it.price.toFixed(2) }}</span>
                  <div class="ditem-controls">
                    <button @click="updateQty(it.id, -1)"><Minus :size="14" /></button>
                    <span>{{ it.qty }}</span>
                    <button @click="updateQty(it.id, 1)"><Plus :size="14" /></button>
                  </div>
                </div>
                <div class="ditem-right">
                  <span class="ditem-total">${{ (it.price * it.qty).toFixed(2) }}</span>
                  <button class="ditem-rm" @click="removeFromCart(it.id)"><Trash2 :size="14" /></button>
                </div>
              </div>
            </TransitionGroup>
          </div>
          <div v-if="cart.length" class="drawer-foot">
            <div class="sumrow"><span>Subtotal</span><span>${{ cartTotal.toFixed(2) }}</span></div>
            <div class="sumrow"><span>Envío</span><span class="green">Gratis</span></div>
            <div class="sumrow total"><span>Total</span><span>${{ cartTotal.toFixed(2) }}</span></div>
            <button class="btn-primary full" @click="checkout">
              {{ isLoggedIn() ? 'Confirmar orden' : 'Inicia sesión para comprar' }}
            </button>
          </div>
        </aside>
      </div>
    </Transition>

    <!-- Footer -->
    <footer>
      <div class="foot-grid">
        <div>
          <h4><Store :size="16" /> Tienda Tech</h4>
          <p>Tu tienda de tecnología favorita. Proyecto demo full-stack con Vue.js y NestJS.</p>
        </div>
        <div>
          <h4>Categorías</h4>
          <ul>
            <li v-for="c in categories.filter(x => x !== 'Todos')" :key="c" @click="activeCategory = c; currentView = 'shop'">{{ c }}</li>
          </ul>
        </div>
        <div>
          <h4>Contacto</h4>
          <ul>
            <li><Mail :size="14" /> soporte@tiendatech.com</li>
            <li><Phone :size="14" /> +52 55 1234 5678</li>
            <li><MapPin :size="14" /> CDMX, México</li>
          </ul>
        </div>
      </div>
      <div class="foot-bottom">© 2026 Tienda Tech — Hecho con Vue.js + NestJS</div>
    </footer>
  </div>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root, [data-theme="light"] {
  --bg: #f5f5f7; --surface: #ffffff; --surface2: #f9f9fb;
  --border: rgba(0,0,0,0.08); --border2: rgba(0,0,0,0.04);
  --text: #1d1d1f; --text2: #6e6e73; --text3: #aeaeb2;
  --accent: #0071e3; --accent-hover: #0077ED;
  --green: #34c759; --orange: #ff9500; --red: #ff3b30; --pink: #ff2d55;
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.06);
  --shadow: 0 4px 24px rgba(0,0,0,0.06);
  --shadow-lg: 0 12px 40px rgba(0,0,0,0.1);
  --radius: 14px; --radius-sm: 10px; --radius-xs: 8px;
}

[data-theme="dark"] {
  --bg: #000000; --surface: #1c1c1e; --surface2: #2c2c2e;
  --border: rgba(255,255,255,0.08); --border2: rgba(255,255,255,0.04);
  --text: #f5f5f7; --text2: #a1a1a6; --text3: #636366;
  --accent: #0a84ff; --accent-hover: #409cff;
  --green: #30d158; --orange: #ff9f0a; --red: #ff453a; --pink: #ff375f;
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.3);
  --shadow: 0 4px 24px rgba(0,0,0,0.2);
  --shadow-lg: 0 12px 40px rgba(0,0,0,0.35);
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
  background: var(--bg); color: var(--text);
  -webkit-font-smoothing: antialiased; min-height: 100vh;
  transition: background 0.3s, color 0.3s;
}

.app { max-width: 1200px; margin: 0 auto; padding: 0 2rem 2rem; }

/* ===== NAV ===== */
nav {
  position: sticky; top: 0; z-index: 40;
  background: color-mix(in srgb, var(--surface) 80%, transparent);
  backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid var(--border);
  margin: 0 -2rem; padding: 0 2rem;
}
.nav-inner { display: flex; justify-content: space-between; align-items: center; height: 56px; }
.nav-brand {
  display: flex; align-items: center; gap: 0.5rem;
  font-weight: 700; font-size: 1.05rem; cursor: pointer; color: var(--text);
}
.nav-actions { display: flex; align-items: center; gap: 0.25rem; }

.nav-btn {
  position: relative; display: flex; align-items: center; gap: 0.4rem;
  padding: 0.45rem 0.75rem; border: none; border-radius: var(--radius-xs);
  background: transparent; color: var(--text2);
  font-size: 0.82rem; font-weight: 500; cursor: pointer;
  transition: all 0.15s ease;
}
.nav-btn:hover { background: var(--border); color: var(--text); }
.nav-btn.active { color: var(--accent); }
.nav-btn.primary { background: var(--accent); color: #fff; }
.nav-btn.primary:hover { background: var(--accent-hover); }

.pill {
  font-size: 0.65rem; font-weight: 700;
  background: var(--text3); color: var(--surface);
  padding: 0.1rem 0.4rem; border-radius: 10px; min-width: 18px; text-align: center;
}
.pill.accent { background: var(--accent); color: #fff; }

.avatar {
  width: 28px; height: 28px; border-radius: 50%;
  background: linear-gradient(135deg, var(--accent), var(--pink));
  display: flex; align-items: center; justify-content: center;
  font-size: 0.75rem; font-weight: 700; color: #fff; text-transform: uppercase;
}
.avatar.lg { width: 40px; height: 40px; font-size: 1rem; }

/* ===== POPOVER ===== */
.popover-bg { position: fixed; inset: 0; z-index: 70; }
.popover {
  position: fixed; top: 64px; right: 2rem;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 1.25rem;
  width: 260px; z-index: 80; box-shadow: var(--shadow-lg);
}
.pop-enter-active, .pop-leave-active { transition: all 0.2s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-8px) scale(0.96); }

.popover-user { display: flex; gap: 0.75rem; align-items: center; margin-bottom: 1rem; }
.popover-user strong { display: block; font-size: 0.9rem; }
.popover-user p { color: var(--text3); font-size: 0.78rem; }

.popover-stats { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
.pstat {
  flex: 1; text-align: center; padding: 0.5rem; border-radius: var(--radius-xs);
  background: var(--surface2);
}
.pstat span { display: block; font-size: 1.15rem; font-weight: 700; color: var(--accent); }
.pstat small { font-size: 0.7rem; color: var(--text3); }

.popover-logout {
  width: 100%; display: flex; align-items: center; justify-content: center; gap: 0.4rem;
  padding: 0.55rem; border: 1px solid var(--red); background: none;
  color: var(--red); border-radius: var(--radius-xs);
  font-size: 0.82rem; font-weight: 500; cursor: pointer; transition: all 0.15s;
}
.popover-logout:hover { background: var(--red); color: #fff; }

/* ===== TOOLBAR ===== */
.toolbar { padding: 1.5rem 0 1rem; }
.search-wrap {
  position: relative; margin-bottom: 0.75rem;
}
.search-ico { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--text3); }
.search-wrap input {
  width: 100%; padding: 0.7rem 1rem 0.7rem 2.6rem;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius); color: var(--text);
  font-size: 0.9rem; font-family: inherit; outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.search-wrap input::placeholder { color: var(--text3); }
.search-wrap input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 15%, transparent); }

.toolbar-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
.chips { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.chip {
  padding: 0.35rem 0.85rem; border-radius: 20px;
  background: var(--surface); border: 1px solid var(--border);
  color: var(--text2); font-size: 0.78rem; font-weight: 500;
  cursor: pointer; transition: all 0.15s; font-family: inherit;
}
.chip:hover { border-color: var(--text3); color: var(--text); }
.chip.on { background: var(--text); color: var(--bg); border-color: var(--text); }

.toolbar-end { display: flex; align-items: center; gap: 0.75rem; margin-left: auto; }
.sort-wrap {
  display: flex; align-items: center; gap: 0.3rem;
  color: var(--text2); font-size: 0.82rem;
}
.sort-wrap select {
  background: none; border: none; color: var(--text2);
  font-size: 0.82rem; font-family: inherit; cursor: pointer; outline: none;
}
.count { color: var(--text3); font-size: 0.78rem; }

/* ===== TOAST ===== */
.toast {
  position: fixed; top: 72px; right: 2rem;
  background: var(--surface); color: var(--text);
  padding: 0.7rem 1.2rem; border-radius: var(--radius);
  font-size: 0.85rem; font-weight: 500; z-index: 200;
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg);
}
.toast::before {
  content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
  background: var(--green); border-radius: var(--radius) 0 0 var(--radius);
}
.toast-enter-active, .toast-leave-active { transition: all 0.3s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(-10px); }

/* ===== EMPTY ===== */
.empty {
  text-align: center; padding: 5rem 0;
  display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
  color: var(--text3);
}
.empty p { font-size: 1rem; }

.btn-ghost {
  padding: 0.5rem 1.2rem; border-radius: var(--radius-xs);
  background: none; border: 1px solid var(--border);
  color: var(--text2); font-size: 0.85rem; font-weight: 500;
  cursor: pointer; font-family: inherit; transition: all 0.15s;
}
.btn-ghost:hover { border-color: var(--text3); color: var(--text); }

/* ===== SKELETON ===== */
.skeleton { pointer-events: none; }
.sk-img { width: 100%; aspect-ratio: 4/3; background: var(--surface2); animation: pulse 1.5s ease infinite; border-radius: var(--radius) var(--radius) 0 0; }
.sk-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
.sk-line { height: 12px; border-radius: 6px; background: var(--surface2); animation: pulse 1.5s ease infinite; }
.w60 { width: 60%; } .w40 { width: 40%; } .w80 { width: 80%; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }

/* ===== GRID ===== */
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.25rem;
}

.card-anim-enter-active { transition: all 0.35s ease; }
.card-anim-leave-active { transition: all 0.25s ease; }
.card-anim-enter-from { opacity: 0; transform: translateY(12px); }
.card-anim-leave-to { opacity: 0; transform: scale(0.95); }

.card {
  background: var(--surface); border-radius: var(--radius);
  overflow: hidden; cursor: pointer;
  border: 1px solid var(--border);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.card:hover { transform: translateY(-2px); box-shadow: var(--shadow); }

.card-visual { position: relative; overflow: hidden; }
.card-visual img { width: 100%; aspect-ratio: 4/3; object-fit: cover; transition: transform 0.4s ease; }
.card:hover .card-visual img { transform: scale(1.03); }

.stock-tag {
  position: absolute; top: 10px; left: 10px;
  padding: 0.2rem 0.55rem; border-radius: 6px;
  font-size: 0.68rem; font-weight: 600;
  backdrop-filter: blur(8px);
}
.stock-tag.ok { background: rgba(52,199,89,0.15); color: var(--green); }
.stock-tag.low { background: rgba(255,149,0,0.15); color: var(--orange); }
.stock-tag.out { background: rgba(255,59,48,0.15); color: var(--red); }

.heart-btn {
  position: absolute; top: 10px; right: 10px;
  width: 32px; height: 32px; border-radius: 50%;
  background: color-mix(in srgb, var(--surface) 70%, transparent);
  backdrop-filter: blur(8px); border: none;
  color: var(--text3); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.heart-btn:hover { transform: scale(1.1); }
.heart-btn.liked { color: var(--pink); }

.card-info { padding: 0.9rem 1rem 1rem; }
.card-cat { font-size: 0.7rem; font-weight: 500; color: var(--accent); text-transform: uppercase; letter-spacing: 0.5px; }
.card-info h3 { font-size: 0.9rem; font-weight: 600; margin: 0.25rem 0 0.2rem; line-height: 1.3; }
.card-rating { display: flex; align-items: center; gap: 0.3rem; color: var(--text2); font-size: 0.78rem; margin-bottom: 0.5rem; }

.card-bottom { display: flex; justify-content: space-between; align-items: center; }
.card-price { font-size: 1.1rem; font-weight: 700; letter-spacing: -0.5px; }

.btn-add {
  width: 34px; height: 34px; border-radius: 50%;
  background: var(--accent); border: none; color: #fff;
  cursor: pointer; display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.btn-add:hover { background: var(--accent-hover); transform: scale(1.05); }
.btn-add:disabled { background: var(--text3); cursor: not-allowed; transform: none; }

/* ===== VIEW TITLE ===== */
.view-title { font-size: 1.5rem; font-weight: 700; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 0.5rem; padding-top: 0.5rem; }

/* ===== ORDERS ===== */
.orders { display: flex; flex-direction: column; gap: 0.75rem; }
.ocard { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
.ocard-top {
  display: flex; justify-content: space-between; align-items: center;
  padding: 0.9rem 1.2rem; border-bottom: 1px solid var(--border2); flex-wrap: wrap; gap: 0.5rem;
}
.ocard-id { font-weight: 700; margin-right: 0.75rem; }
.ocard-date { color: var(--text3); font-size: 0.78rem; }
.ocard-right { display: flex; align-items: center; gap: 0.75rem; }

.ostatus {
  display: flex; align-items: center; gap: 0.3rem;
  padding: 0.25rem 0.65rem; border-radius: 20px;
  font-size: 0.72rem; font-weight: 600; text-transform: capitalize;
  color: var(--sc); background: color-mix(in srgb, var(--sc) 12%, transparent);
}
.ocard-total { font-size: 1.05rem; font-weight: 700; color: var(--green); }
.ocard-items { padding: 0.4rem 1.2rem; }
.oitem { display: flex; align-items: center; gap: 0.75rem; padding: 0.45rem 0; }
.oitem:not(:last-child) { border-bottom: 1px solid var(--border2); }
.oitem img { width: 34px; height: 34px; border-radius: 6px; object-fit: cover; }
.oitem-name { flex: 1; font-size: 0.82rem; }
.oitem-qty { color: var(--text3); font-size: 0.78rem; }
.oitem-price { font-weight: 600; font-size: 0.85rem; min-width: 70px; text-align: right; }

/* ===== DETAIL MODAL ===== */
.overlay {
  position: fixed; inset: 0; z-index: 50;
  background: rgba(0,0,0,0.4); backdrop-filter: blur(4px);
  display: flex; justify-content: center; align-items: center;
}
.modal-enter-active, .modal-leave-active { transition: all 0.3s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-from .detail, .modal-leave-to .detail,
.modal-enter-from .auth-card, .modal-leave-to .auth-card { transform: scale(0.95) translateY(10px); }

.close-x {
  position: absolute; top: 12px; right: 12px; z-index: 5;
  width: 32px; height: 32px; border-radius: 50%;
  background: color-mix(in srgb, var(--surface) 80%, transparent);
  backdrop-filter: blur(8px); border: none;
  color: var(--text2); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.close-x:hover { background: var(--surface); color: var(--text); }
.close-x.sm { width: 28px; height: 28px; position: static; }

.detail {
  background: var(--surface); border-radius: var(--radius); overflow: hidden;
  max-width: 560px; width: 90vw; position: relative;
  max-height: 90vh; overflow-y: auto; box-shadow: var(--shadow-lg);
  transition: transform 0.3s ease;
}
.detail-img { width: 100%; height: 260px; object-fit: cover; }
.detail-body { padding: 1.5rem; }
.detail-body h2 { font-size: 1.35rem; margin: 0.4rem 0 0.3rem; font-weight: 700; }
.detail-body .card-rating { margin-bottom: 0.75rem; }
.detail-desc { color: var(--text2); line-height: 1.65; margin-bottom: 1.5rem; font-size: 0.9rem; }

.detail-foot { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 1rem; }
.detail-price { font-size: 1.5rem; font-weight: 700; letter-spacing: -0.5px; }
.stock-inline { display: inline-block; margin-left: 0.6rem; font-size: 0.78rem; font-weight: 600; }
.detail-actions { display: flex; gap: 0.5rem; }

.btn-outline {
  display: flex; align-items: center; gap: 0.35rem;
  padding: 0.55rem 1rem; border-radius: var(--radius-xs);
  background: none; border: 1px solid var(--border);
  color: var(--text2); font-size: 0.85rem; font-weight: 500;
  cursor: pointer; font-family: inherit; transition: all 0.15s;
}
.btn-outline:hover { border-color: var(--text3); color: var(--text); }
.btn-outline.liked { color: var(--pink); border-color: var(--pink); }

.btn-primary {
  display: flex; align-items: center; justify-content: center; gap: 0.4rem;
  padding: 0.55rem 1.25rem; border-radius: var(--radius-xs);
  background: var(--accent); border: none; color: #fff;
  font-size: 0.85rem; font-weight: 600; cursor: pointer;
  font-family: inherit; transition: all 0.15s;
}
.btn-primary:hover { background: var(--accent-hover); }
.btn-primary:disabled { background: var(--text3); cursor: not-allowed; }
.btn-primary.full { width: 100%; padding: 0.75rem; font-size: 0.9rem; border-radius: var(--radius); }

/* ===== AUTH ===== */
.auth-card {
  background: var(--surface); border-radius: var(--radius); padding: 2rem;
  max-width: 380px; width: 90vw; position: relative;
  box-shadow: var(--shadow-lg); transition: transform 0.3s ease;
}
.auth-header { text-align: center; margin-bottom: 1.5rem; }
.auth-header h2 { font-size: 1.4rem; margin: 0.75rem 0 0.25rem; font-weight: 700; }
.auth-header p { color: var(--text3); font-size: 0.85rem; }

.auth-form { display: flex; flex-direction: column; gap: 0.9rem; }
.field { display: flex; flex-direction: column; gap: 0.3rem; }
.field label { font-size: 0.8rem; font-weight: 600; color: var(--text2); }
.field input {
  padding: 0.7rem 0.9rem; background: var(--surface2);
  border: 1px solid var(--border); border-radius: var(--radius-xs);
  color: var(--text); font-size: 0.9rem; font-family: inherit; outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.field input::placeholder { color: var(--text3); }
.field input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 15%, transparent); }

.field-error {
  text-align: center; color: var(--red); font-size: 0.82rem;
  background: color-mix(in srgb, var(--red) 8%, transparent);
  padding: 0.5rem; border-radius: var(--radius-xs);
}

.auth-toggle { text-align: center; margin-top: 1.25rem; color: var(--text3); font-size: 0.82rem; }
.auth-toggle a { color: var(--accent); cursor: pointer; font-weight: 600; }
.auth-toggle a:hover { text-decoration: underline; }

/* ===== CART DRAWER ===== */
.cart-overlay { justify-content: flex-end; align-items: stretch; }
.drawer-enter-active, .drawer-leave-active { transition: all 0.3s ease; }
.drawer-enter-from, .drawer-leave-to { opacity: 0; }
.drawer-enter-from .drawer, .drawer-leave-to .drawer { transform: translateX(100%); }

.drawer {
  width: 400px; max-width: 100vw; background: var(--surface);
  display: flex; flex-direction: column;
  border-left: 1px solid var(--border);
  transition: transform 0.3s ease;
}
.drawer-head {
  display: flex; justify-content: space-between; align-items: center;
  padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--border);
}
.drawer-head h2 { font-size: 1.1rem; font-weight: 700; display: flex; align-items: center; gap: 0.5rem; }
.drawer-head span { color: var(--text3); font-weight: 400; }

.drawer-empty {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  color: var(--text3); gap: 0.5rem;
}

.drawer-items { flex: 1; overflow-y: auto; padding: 0.5rem; }

.cart-anim-enter-active { transition: all 0.25s ease; }
.cart-anim-leave-active { transition: all 0.2s ease; }
.cart-anim-enter-from { opacity: 0; transform: translateX(12px); }
.cart-anim-leave-to { opacity: 0; height: 0; padding: 0; margin: 0; }

.ditem {
  display: flex; gap: 0.75rem; padding: 0.75rem;
  border-radius: var(--radius-xs);
  transition: background 0.15s;
}
.ditem:hover { background: var(--surface2); }
.ditem img { width: 56px; height: 56px; border-radius: var(--radius-xs); object-fit: cover; }
.ditem-info { flex: 1; }
.ditem-info h4 { font-size: 0.85rem; font-weight: 600; margin-bottom: 0.15rem; }
.ditem-unit { font-size: 0.75rem; color: var(--text3); }

.ditem-controls {
  display: flex; align-items: center; gap: 0.5rem; margin-top: 0.35rem;
}
.ditem-controls button {
  width: 26px; height: 26px; border-radius: 50%;
  background: var(--surface2); border: 1px solid var(--border);
  color: var(--text); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.ditem-controls button:hover { background: var(--border); }
.ditem-controls span { min-width: 20px; text-align: center; font-weight: 600; font-size: 0.85rem; }

.ditem-right { display: flex; flex-direction: column; align-items: flex-end; justify-content: space-between; }
.ditem-total { font-weight: 700; font-size: 0.9rem; }
.ditem-rm {
  width: 26px; height: 26px; border-radius: 50%;
  background: none; border: none;
  color: var(--text3); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.ditem-rm:hover { color: var(--red); }

.drawer-foot { padding: 1.25rem 1.5rem; border-top: 1px solid var(--border); }
.sumrow { display: flex; justify-content: space-between; padding: 0.25rem 0; font-size: 0.85rem; color: var(--text2); }
.sumrow.total { border-top: 1px solid var(--border); margin-top: 0.5rem; padding-top: 0.75rem; color: var(--text); font-weight: 700; font-size: 1.1rem; }
.green { color: var(--green); font-weight: 600; }
.drawer-foot .btn-primary { margin-top: 1rem; }

/* ===== FOOTER ===== */
footer { margin-top: 4rem; padding-top: 2rem; border-top: 1px solid var(--border); }
.foot-grid { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 2.5rem; margin-bottom: 2rem; }
.foot-grid h4 { font-size: 0.9rem; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.4rem; }
.foot-grid p { color: var(--text2); font-size: 0.82rem; line-height: 1.6; }
.foot-grid ul { list-style: none; }
.foot-grid li {
  color: var(--text2); font-size: 0.82rem; padding: 0.2rem 0;
  cursor: pointer; transition: color 0.15s;
  display: flex; align-items: center; gap: 0.4rem;
}
.foot-grid li:hover { color: var(--accent); }
.foot-bottom { text-align: center; padding: 1.5rem 0; border-top: 1px solid var(--border); color: var(--text3); font-size: 0.75rem; }

/* ===== RESPONSIVE ===== */
@media (max-width: 1024px) {
  .grid { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 768px) {
  .grid { grid-template-columns: repeat(2, 1fr); }
  .nav-label { display: none; }
  .nav-brand span { display: none; }
  .foot-grid { grid-template-columns: 1fr; gap: 1.5rem; }
  .toolbar-row { flex-direction: column; align-items: flex-start; }
  .toolbar-end { width: 100%; justify-content: space-between; }
}
@media (max-width: 480px) {
  .app { padding: 0 1rem 1rem; }
  nav { margin: 0 -1rem; padding: 0 1rem; }
  .grid { grid-template-columns: 1fr; }
  .detail-foot { flex-direction: column; align-items: stretch; }
  .detail-actions { justify-content: stretch; }
  .detail-actions button { flex: 1; }
}
</style>
