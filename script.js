// =====================================================
// CONFIGURAÇÃO DO SUPABASE
// =====================================================
const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
const SUPABASE_ANON_KEY = "SUA_CHAVE_ANON_PUBLICA";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// =====================================================
// UTILITÁRIOS
// =====================================================
const $ = (sel) => document.querySelector(sel);

const brl = (v) =>
  Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Evita injeção de HTML (XSS)
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

// Só aceita URLs http/https para imagens
const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "");

let toastTimer;
function toast(msg, isError = false) {
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast" + (isError ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}

const openEl = (id) => $("#" + id).classList.remove("hidden");
const closeEl = (id) => $("#" + id).classList.add("hidden");

// =====================================================
// ESTADO
// =====================================================
const state = {
  products: [],
  cart: loadCart(), // [{ id, qty }]
  isAdmin: false,
};

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("cart")) || [];
  } catch {
    return [];
  }
}
function saveCart() {
  try {
    localStorage.setItem("cart", JSON.stringify(state.cart));
  } catch {}
}

// =====================================================
// CRUD DE PRODUTOS (Supabase)
// =====================================================
async function fetchProducts() {
  const { data, error } = await db
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    toast("Erro ao carregar produtos: " + error.message, true);
    return;
  }
  state.products = data;
  // remove do carrinho produtos que não existem mais
  state.cart = state.cart.filter((i) => data.some((p) => p.id === i.id));
  saveCart();
  renderProducts();
  renderCart();
}

async function createProduct(payload) {
  const { error } = await db.from("products").insert(payload);
  if (error) throw error;
}

async function updateProduct(id, payload) {
  const { error } = await db.from("products").update(payload).eq("id", id);
  if (error) throw error;
}

async function deleteProduct(id) {
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) throw error;
}

// =====================================================
// RENDER: PRODUTOS
// =====================================================
function renderProducts() {
  const term = $("#search").value.toLowerCase().trim();
  const list = state.products.filter((p) =>
    p.name.toLowerCase().includes(term)
  );

  if (!list.length) {
    $("#products").innerHTML = '<p class="empty">Nenhum produto encontrado.</p>';
    return;
  }

  $("#products").innerHTML = list
    .map((p) => {
      const img = safeUrl(p.image_url);
      return `
      <article class="card">
        <div class="card__img">
          ${img ? `<img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy" />` : "🧼"}
        </div>
        <div class="card__body">
          <h3 class="card__title">${esc(p.name)}</h3>
          <p class="card__desc">${esc(p.description || "")}</p>
          <div class="card__price">${brl(p.price)}</div>
          <button class="btn btn--primary" data-action="add" data-id="${p.id}">
            Adicionar ao carrinho
          </button>
          ${
            state.isAdmin
              ? `<div class="card__admin">
                  <button class="btn btn--ghost btn--sm" data-action="edit" data-id="${p.id}">✏️ Editar</button>
                  <button class="btn btn--danger btn--sm" data-action="delete" data-id="${p.id}">🗑️ Excluir</button>
                </div>`
              : ""
          }
        </div>
      </article>`;
    })
    .join("");
}

// =====================================================
// CARRINHO
// =====================================================
function cartDetailed() {
  return state.cart
    .map((i) => {
      const p = state.products.find((x) => x.id === i.id);
      return p ? { ...p, qty: i.qty } : null;
    })
    .filter(Boolean);
}

function cartTotal() {
  return cartDetailed().reduce((sum, i) => sum + Number(i.price) * i.qty, 0);
}

function addToCart(id) {
  const item = state.cart.find((i) => i.id === id);
  if (item) item.qty += 1;
  else state.cart.push({ id, qty: 1 });
  saveCart();
  renderCart();
  toast("Produto adicionado ao carrinho ✅");
}

function changeQty(id, delta) {
  const item = state.cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart = state.cart.filter((i) => i.id !== id);
  saveCart();
  renderCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter((i) => i.id !== id);
  saveCart();
  renderCart();
}

function renderCart() {
  const items = cartDetailed();
  const count = items.reduce((s, i) => s + i.qty, 0);
  $("#cartCount").textContent = count;
  $("#cartTotal").textContent = brl(cartTotal());

  if (!items.length) {
    $("#cartItems").innerHTML =
      '<p class="empty">Seu carrinho está vazio 🧼</p>';
    return;
  }

  $("#cartItems").innerHTML = items
    .map(
      (i) => `
    <div class="cart-item">
      <div class="cart-item__info">
        <strong>${esc(i.name)}</strong>
        <small>${brl(i.price)} cada</small>
        <div class="qty">
          <button data-cart="dec" data-id="${i.id}" aria-label="Diminuir">−</button>
          <span>${i.qty}</span>
          <button data-cart="inc" data-id="${i.id}" aria-label="Aumentar">+</button>
        </div>
      </div>
      <div class="cart-item__right">
        <strong>${brl(Number(i.price) * i.qty)}</strong><br />
        <button class="link-danger" data-cart="remove" data-id="${i.id}">Remover</button>
      </div>
    </div>`
    )
    .join("");
}

function openCart() {
  openEl("cartOverlay");
  openEl("cartDrawer");
}
function closeCart() {
  closeEl("cartOverlay");
  closeEl("cartDrawer");
}

// =====================================================
// CHECKOUT (salva o pedido no Supabase)
// =====================================================
async function submitOrder(e) {
  e.preventDefault();
  const items = cartDetailed();
  if (!items.length) return toast("Seu carrinho está vazio.", true);

  const f = new FormData(e.target);
  const order = {
    customer_name: f.get("name").trim(),
    customer_phone: f.get("phone").trim(),
    customer_address: f.get("address").trim(),
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      price: Number(i.price),
      qty: i.qty,
    })),
    total: cartTotal(),
  };

  // Obs.: não usamos .select() aqui pois visitantes só têm permissão de INSERT
  const { error } = await db.from("orders").insert(order);
  if (error) return toast("Erro ao enviar pedido: " + error.message, true);

  state.cart = [];
  saveCart();
  renderCart();
  e.target.reset();
  closeEl("checkoutModal");
  closeCart();
  toast("Pedido realizado com sucesso! 🎉 Entraremos em contato.");
}

// =====================================================
// AUTENTICAÇÃO DO ADMIN
// =====================================================
function applyAuth(session) {
  state.isAdmin = !!session;
  $("#adminBar").classList.toggle("hidden", !state.isAdmin);
  $("#btnAdmin").classList.toggle("hidden", state.isAdmin);
  renderProducts();
}

async function login(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const { error } = await db.auth.signInWithPassword({
    email: f.get("email"),
    password: f.get("password"),
  });
  if (error) return toast("Login inválido: " + error.message, true);
  e.target.reset();
  closeEl("loginModal");
  toast("Bem-vindo, admin! 👋");
}

async function logout() {
  await db.auth.signOut();
  toast("Você saiu.");
}

// =====================================================
// FORMULÁRIO DE PRODUTO (criar / editar)
// =====================================================
function openProductForm(product = null) {
  const form = $("#productForm");
  form.reset();
  form.id.value = product ? product.id : "";
  form.name.value = product ? product.name : "";
  form.description.value = product ? product.description || "" : "";
  form.price.value = product ? product.price : "";
  form.image_url.value = product ? product.image_url || "" : "";
  $("#productModalTitle").textContent = product ? "Editar produto" : "Novo produto";
  openEl("productModal");
}

async function saveProduct(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const id = f.get("id");
  const payload = {
    name: f.get("name").trim(),
    description: f.get("description").trim(),
    price: parseFloat(f.get("price")),
    image_url: f.get("image_url").trim(),
  };

  if (!payload.name || isNaN(payload.price) || payload.price < 0) {
    return toast("Preencha nome e preço válidos.", true);
  }

  try {
    if (id) await updateProduct(id, payload);
    else await createProduct(payload);
    closeEl("productModal");
    toast(id ? "Produto atualizado ✅" : "Produto criado ✅");
    await fetchProducts();
  } catch (err) {
    toast("Erro ao salvar: " + err.message, true);
  }
}

async function handleDelete(id) {
  const p = state.products.find((x) => x.id === id);
  if (!p || !confirm(`Excluir "${p.name}"?`)) return;
  try {
    await deleteProduct(id);
    toast("Produto excluído 🗑️");
    await fetchProducts();
  } catch (err) {
    toast("Erro ao excluir: " + err.message, true);
  }
}

// =====================================================
// PEDIDOS (admin)
// =====================================================
async function showOrders() {
  openEl("ordersModal");
  $("#ordersList").innerHTML = "<p>Carregando...</p>";

  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("#ordersList").innerHTML = "<p>Erro: " + esc(error.message) + "</p>";
    return;
  }
  if (!data.length) {
    $("#ordersList").innerHTML = '<p class="empty">Nenhum pedido ainda.</p>';
    return;
  }

  $("#ordersList").innerHTML = data
    .map(
      (o) => `
    <div class="order">
      <strong>${esc(o.customer_name)}</strong> — ${esc(o.customer_phone)}<br />
      <small>${new Date(o.created_at).toLocaleString("pt-BR")}</small>
      <p>📍 ${esc(o.customer_address)}</p>
      <ul>
        ${(o.items || [])
          .map((i) => `<li>${Number(i.qty)}x ${esc(i.name)} — ${brl(i.price)}</li>`)
          .join("")}
      </ul>
      <strong>Total: ${brl(o.total)}</strong>
    </div>`
    )
    .join("");
}

// =====================================================
// EVENTOS
// =====================================================
function bindEvents() {
  // Vitrine (delegação de eventos)
  $("#products").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "add") addToCart(id);
    if (action === "edit") openProductForm(state.products.find((p) => p.id === id));
    if (action === "delete") handleDelete(id);
  });

  // Carrinho
  $("#cartItems").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cart]");
    if (!btn) return;
    const { cart, id } = btn.dataset;
    if (cart === "inc") changeQty(id, 1);
    if (cart === "dec") changeQty(id, -1);
    if (cart === "remove") removeFromCart(id);
  });

  $("#btnCart").addEventListener("click", openCart);
  $("#cartOverlay").addEventListener("click", closeCart);
  $("#btnClear").addEventListener("click", () => {
    state.cart = [];
    saveCart();
    renderCart();
  });

  $("#btnCheckout").addEventListener("click", () => {
    if (!state.cart.length) return toast("Seu carrinho está vazio.", true);
    $("#checkoutTotal").textContent = brl(cartTotal());
    openEl("checkoutModal");
  });
  $("#checkoutForm").addEventListener("submit", submitOrder);

  // Busca
  $("#search").addEventListener("input", renderProducts);

  // Admin
  $("#btnAdmin").addEventListener("click", () => openEl("loginModal"));
  $("#loginForm").addEventListener("submit", login);
  $("#btnLogout").addEventListener("click", logout);
  $("#btnNewProduct").addEventListener("click", () => openProductForm());
  $("#productForm").addEventListener("submit", saveProduct);
  $("#btnOrders").addEventListener("click", showOrders);

  // Botões de fechar (✕)
  document.querySelectorAll("[data-close]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const target = btn.dataset.close;
      if (target === "cart") closeCart();
      else closeEl(target);
    })
  );

  // Fechar modal clicando fora
  document.querySelectorAll(".modal").forEach((m) =>
    m.addEventListener("click", (e) => {
      if (e.target === m) m.classList.add("hidden");
    })
  );
}

// =====================================================
// INICIALIZAÇÃO
// =====================================================
async function init() {
  bindEvents();

  const { data } = await db.auth.getSession();
  applyAuth(data.session);
  db.auth.onAuthStateChange((_event, session) => applyAuth(session));

  await fetchProducts();
}

init();
