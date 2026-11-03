import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  Heart,
  Leaf,
  Menu,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import type { CartItem, OrderResponse, Product } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const CATEGORIES = ["Everything", "For the home", "Wear & carry", "Everyday"];
const CATEGORY_VALUES: Record<string, string> = {
  Everything: "All",
  "For the home": "Home",
  "Wear & carry": "Accessories",
  Everyday: "Everyday",
};

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function readStoredCart(): CartItem[] {
  try {
    const stored = localStorage.getItem("common-goods-cart");
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCartItem);
  } catch (error) {
    console.warn("Saved cart data could not be read; starting with an empty cart.", error);
    return [];
  }
}

function isCartItem(item: unknown): item is CartItem {
  if (
    typeof item !== "object" ||
    item === null ||
    !("product" in item) ||
    !("quantity" in item)
  ) {
    return false;
  }
  const product = item.product;
  return (
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0 &&
    item.quantity <= 20 &&
    typeof product === "object" &&
    product !== null &&
    "id" in product &&
    typeof product.id === "string" &&
    "name" in product &&
    typeof product.name === "string" &&
    "category" in product &&
    typeof product.category === "string" &&
    "price_cents" in product &&
    typeof product.price_cents === "number" &&
    "description" in product &&
    typeof product.description === "string" &&
    "tag" in product &&
    typeof product.tag === "string" &&
    "image_url" in product &&
    typeof product.image_url === "string" &&
    "alt_text" in product &&
    typeof product.alt_text === "string" &&
    "featured" in product &&
    typeof product.featured === "boolean"
  );
}

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return localStorage.getItem("common-goods-theme") === "dark" ? "dark" : "light";
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [orderComplete, setOrderComplete] = useState<OrderResponse | null>(null);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const cartDrawerRef = useRef<HTMLElement>(null);
  const checkoutDialogRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce(
    (total, item) => total + item.product.price_cents * item.quantity,
    0,
  );

  useEffect(() => {
    const controller = new AbortController();
    async function loadProducts() {
      setIsLoading(true);
      setLoadError("");
      try {
        const response = await fetch(`${API_URL}/api/products`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
        const data: Product[] = await response.json();
        setProducts(data);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(
          error instanceof Error
            ? `${error.message} Make sure the API is running, then try again.`
            : "The catalog could not be loaded. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void loadProducts();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    document.body.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#171a18" : "#f7f5ef",
    );
    localStorage.setItem("common-goods-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("common-goods-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!cartOpen && !checkoutOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCheckoutOpen(false);
        setCartOpen(false);
        return;
      }
      if (event.key === "Tab") {
        const dialog = cartOpen ? cartDrawerRef.current : checkoutDialogRef.current;
        if (!dialog) return;
        const focusable = dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]',
        );
        const first = focusable.item(0);
        const last = focusable.item(focusable.length - 1);
        if (!first || !last) {
          event.preventDefault();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [cartOpen, checkoutOpen]);

  useEffect(() => {
    const activeDialog = cartOpen
      ? cartDrawerRef.current
      : checkoutOpen
        ? checkoutDialogRef.current
        : null;
    const inactiveDialog = cartOpen
      ? checkoutDialogRef.current
      : cartDrawerRef.current;
    inactiveDialog?.toggleAttribute("inert", true);
    if (activeDialog) {
      activeDialog.toggleAttribute("inert", false);
      activeDialog.querySelector<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled])',
      )?.focus();
    } else {
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    }
  }, [cartOpen, checkoutOpen]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === "All" || product.category === category;
      const matchesQuery =
        !normalizedQuery ||
        `${product.name} ${product.description} ${product.category}`
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesFavorite = !favoritesOnly || favorites.includes(product.id);
      return matchesCategory && matchesQuery && matchesFavorite;
    });
  }, [category, favorites, favoritesOnly, products, query]);

  function addToCart(product: Product) {
    setCart((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(item.quantity + 1, 20) }
            : item,
        );
      }
      return [...current, { product, quantity: 1 }];
    });
    setNotice(`${product.name} added to your bag`);
  }

  function changeQuantity(productId: string, delta: number) {
    setCart((current) =>
      current
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function toggleFavorite(productId: string) {
    setFavorites((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  }

  async function submitCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutBusy(true);
    setCheckoutError("");
    const formData = new FormData(event.currentTarget);
    const payload = {
      customer_name: String(formData.get("name") ?? ""),
      customer_email: String(formData.get("email") ?? ""),
      shipping_address: String(formData.get("address") ?? ""),
      items: cart.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
      })),
    };

    try {
      const response = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        const detail = Array.isArray(result.detail)
          ? result.detail.map((issue: { msg: string }) => issue.msg).join(" ")
          : result.detail;
        throw new Error(detail || "Your demo order could not be placed.");
      }
      setOrderComplete(result as OrderResponse);
      setCart([]);
      setCheckoutError("");
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : "Something went wrong. Please try again.",
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setEmail("");
    setNotice("Signup preview only — connect a mailing-list service to collect addresses.");
  }

  function selectNavigationCategory(nextCategory: string) {
    setCategory(nextCategory);
    setFavoritesOnly(false);
    setMenuOpen(false);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      <div className="announcement">
        <span className="announcement-spark">✳</span> A LITTLE SOMETHING EXTRA
        <span className="announcement-divider">—</span>
        free shipping on orders over $75
        <span className="announcement-spark">✳</span>
      </div>

      <header className="site-header">
        <a className="brand" href="#top" aria-label="Common Goods home">
          common<span>.</span>goods
        </a>
        <nav className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
          <button type="button" onClick={() => selectNavigationCategory("All")}>Shop all</button>
          <button type="button" onClick={() => selectNavigationCategory("Home")}>Home</button>
          <button type="button" onClick={() => selectNavigationCategory("Accessories")}>Accessories</button>
          <a href="#our-story" onClick={() => setMenuOpen(false)}>Our story</a>
        </nav>
        <div className="header-actions">
          <button
            className={`bulb-control ${theme === "light" ? "is-on" : ""}`}
            type="button"
            aria-label={`Switch to ${theme === "light" ? "night" : "day"} mode`}
            aria-pressed={theme === "dark"}
            title={`Switch to ${theme === "light" ? "night" : "day"} mode`}
            onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
          >
            <span className="bulb-cord" aria-hidden="true"><i /></span>
            <span className="bulb-art" aria-hidden="true">
              <span className="bulb-glass" />
              <span className="bulb-base" />
            </span>
            <span className="bulb-label">{theme === "light" ? "Light is on" : "Night mode"}</span>
          </button>
          <button
            className={`icon-button favorite-filter ${favoritesOnly ? "is-selected" : ""}`}
            type="button"
            aria-label={favoritesOnly ? "Show all products" : "Show favorites"}
            aria-pressed={favoritesOnly}
            onClick={() => {
              setFavoritesOnly((current) => !current);
              document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Heart size={20} fill={favoritesOnly ? "currentColor" : "none"} />
          </button>
          <button
            className="icon-button bag-button"
            type="button"
            aria-label={`Open shopping bag, ${cartCount} items`}
            onClick={(event) => {
              returnFocusRef.current = event.currentTarget;
              setCartOpen(true);
            }}
          >
            <ShoppingBag size={20} />
            <span className="cart-count">{cartCount}</span>
          </button>
          <button
            className="menu-toggle icon-button"
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((current) => !current)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow"><span /> Thoughtfully picked, always</p>
            <h1 id="hero-title">Good things for <em>every day.</em></h1>
            <p className="hero-description">
              The little things that make home feel more like you. Discover considered
              pieces for living, giving, and everything in between.
            </p>
            <a className="button-primary" href="#shop">
              Find your something <ArrowRight size={16} aria-hidden="true" />
            </a>
            <div className="hero-aside"><ArrowDownRight size={16} /> Good things, chosen slowly.</div>
          </div>
          <div className="hero-image-wrap">
            <img
              className="hero-image"
              src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1400&q=85"
              alt="Warm living room styled with natural textures and considered home pieces"
            />
            <div className="hero-image-caption"><span>THE EVERYDAY EDIT</span><em>Make room for good.</em></div>
            <span className="hero-stamp">THOUGHTFULLY<br />SOURCED<br />WITH CARE</span>
          </div>
        </section>

        <section className="benefits" aria-label="Our promises">
          <div className="benefit">
            <Truck aria-hidden="true" />
            <p><strong>Free shipping</strong><span>On orders over $75</span></p>
          </div>
          <div className="benefit">
            <ShieldCheck aria-hidden="true" />
            <p><strong>Made to last</strong><span>And made with care</span></p>
          </div>
          <div className="benefit">
            <Leaf aria-hidden="true" />
            <p><strong>A small shop</strong><span>With a big heart</span></p>
          </div>
        </section>

        <section className="collection section-shell" id="shop" aria-labelledby="collection-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow"><span /> A few of our favorites</p>
              <h2 id="collection-title">The good stuff<span>.</span></h2>
            </div>
            <p>Every piece has a purpose. Every detail has a little thought behind it.</p>
          </div>
          <div className="catalog-controls">
            <div className="category-list" role="group" aria-label="Filter products by category">
              {CATEGORIES.map((label) => {
                const value = CATEGORY_VALUES[label];
                return (
                  <button
                    className={`category-button ${category === value ? "active" : ""}`}
                    type="button"
                    key={label}
                    aria-pressed={category === value}
                    onClick={() => {
                      setCategory(value);
                      setFavoritesOnly(false);
                    }}
                  >
                    {label}
                  </button>
                );
              })}
              <button
                className={`category-button saved-filter ${favoritesOnly ? "active" : ""}`}
                type="button"
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((current) => !current)}
              >
                Saved ({favorites.length})
              </button>
            </div>
            <label className="search-field">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search products</span>
              <input
                type="search"
                placeholder="Find your something..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={14} /></button>}
            </label>
          </div>

          {isLoading ? (
            <div className="product-grid" aria-label="Loading products">
              {Array.from({ length: 4 }, (_, index) => <div className="product-skeleton" key={index} />)}
            </div>
          ) : loadError ? (
            <div className="catalog-message error-message" role="alert">
              <p>{loadError}</p>
              <button className="button-outline" type="button" onClick={() => window.location.reload()}>Try again</button>
            </div>
          ) : visibleProducts.length ? (
            <div className="product-grid" aria-live="polite">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-image-wrap">
                    <img className="product-image" src={product.image_url} alt={product.alt_text} loading="lazy" />
                    <span className="product-tag">{product.tag}</span>
                    <button
                      className={`favorite-button ${favorites.includes(product.id) ? "is-favorite" : ""}`}
                      type="button"
                      aria-label={`${favorites.includes(product.id) ? "Remove from" : "Add to"} favorites: ${product.name}`}
                      aria-pressed={favorites.includes(product.id)}
                      onClick={() => toggleFavorite(product.id)}
                    >
                      <Heart size={17} fill={favorites.includes(product.id) ? "currentColor" : "none"} />
                    </button>
                    <button className="quick-add" type="button" onClick={() => addToCart(product)}>
                      Add to bag <Plus size={14} />
                    </button>
                  </div>
                  <div className="product-info">
                    <p className="product-category">{product.category}</p>
                    <div className="product-name-row">
                      <h3>{product.name}</h3>
                      <span>{formatPrice(product.price_cents)}</span>
                    </div>
                    <p className="product-description">{product.description}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="catalog-message">
              <p>{favoritesOnly && favorites.length === 0 ? "Save a few favorites and they'll show up here." : "Nothing here just yet. Try another search or category."}</p>
              <button className="button-outline" type="button" onClick={() => { setCategory("All"); setQuery(""); setFavoritesOnly(false); }}>See everything</button>
            </div>
          )}
          {!isLoading && !loadError && visibleProducts.length > 0 && (
            <p className="results-note">{visibleProducts.length} considered good thing{visibleProducts.length === 1 ? "" : "s"}</p>
          )}
        </section>

        <section className="story-band" id="our-story">
          <div className="story-image-wrap">
            <img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1100&q=85" alt="Thoughtfully arranged small independent goods shop" loading="lazy" />
          </div>
          <div className="story-copy">
            <p className="eyebrow"><span /> A note from us</p>
            <h2>Less, but<br /><em>more meaningful.</em></h2>
            <p>We believe the things you live with should earn their place. So we look for thoughtful materials, honest makers, and everyday objects that feel just right.</p>
            <a className="text-link" href="#newsletter">A little more about us <ArrowRight size={15} /></a>
            <span className="story-asterisk">✳</span>
          </div>
        </section>

        <section className="newsletter section-shell" id="newsletter">
          <div>
            <p className="eyebrow"><span /> A good note, now and then</p>
            <h2>Good notes,<br /><em>once in a while.</em></h2>
            <p className="newsletter-copy">New finds, thoughtful reads, and 10% off your first order. No noise.</p>
          </div>
          <form className="newsletter-form" onSubmit={subscribe}>
            <label className="sr-only" htmlFor="newsletter-email">Your email address</label>
            <input id="newsletter-email" type="email" placeholder="Your email address" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <button type="submit" aria-label="Subscribe to the newsletter"><ArrowRight size={18} /></button>
            <p>By signing up, you agree to occasional good news. Unsubscribe whenever.</p>
          </form>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand" href="#top">common<span>.</span>goods</a>
        <p>Small things. Good days. © {new Date().getFullYear()} Common Goods</p>
        <nav aria-label="Footer navigation"><a href="#our-story">Our story</a><a href="#shop">Shop</a><a href="mailto:hello@commongoods.example">Say hello</a></nav>
      </footer>

      {(cartOpen || checkoutOpen) && <button className="page-backdrop" type="button" aria-label="Close dialog" onClick={() => { setCartOpen(false); setCheckoutOpen(false); }} />}
      <aside
        ref={cartDrawerRef}
        className={`cart-drawer ${cartOpen ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        aria-hidden={!cartOpen}
      >
        <div className="drawer-heading">
          <div><p className="eyebrow"><span /> YOUR LITTLE HAUL</p><h2>Your bag <span>({cartCount})</span></h2></div>
          <button className="icon-button" type="button" aria-label="Close shopping bag" onClick={() => setCartOpen(false)}><X size={20} /></button>
        </div>
        <div className="cart-lines">
          {cart.length === 0 ? (
            <div className="empty-bag"><ShoppingBag size={28} /><p>Your bag is taking a little break.</p><button className="text-link" type="button" onClick={() => setCartOpen(false)}>Find something you love <ArrowRight size={15} /></button></div>
          ) : cart.map(({ product, quantity }) => (
            <div className="cart-line" key={product.id}>
              <img src={product.image_url} alt="" />
              <div className="cart-line-details"><h3>{product.name}</h3><span>{formatPrice(product.price_cents)}</span>
                <div className="quantity-control">
                  <button type="button" aria-label={`Decrease ${product.name} quantity`} onClick={() => changeQuantity(product.id, -1)}><Minus size={12} /></button>
                  <span>{quantity}</span>
                  <button type="button" aria-label={`Increase ${product.name} quantity`} onClick={() => changeQuantity(product.id, 1)} disabled={quantity >= 20}><Plus size={12} /></button>
                </div>
              </div>
              <strong>{formatPrice(product.price_cents * quantity)}</strong>
            </div>
          ))}
        </div>
        <div className="drawer-bottom">
          <div className="shipping-note"><Truck size={15} />{subtotal >= 7500 ? "Your shipping is on us." : `You're ${formatPrice(7500 - subtotal)} away from free shipping.`}</div>
          <div className="subtotal-row"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
          <p className="tax-note">Shipping and taxes calculated at checkout.</p>
          <button className="button-primary checkout-button" type="button" disabled={!cart.length} onClick={() => { setCartOpen(false); setCheckoutOpen(true); setOrderComplete(null); }}>
            Continue to checkout <ArrowRight size={16} />
          </button>
          <p className="demo-note">Portfolio demo · no payment will be collected</p>
        </div>
      </aside>

      {checkoutOpen && (
        <section ref={checkoutDialogRef} className="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
          <div className="checkout-heading">
            <div><p className="eyebrow"><span /> DEMO CHECKOUT</p><h2 id="checkout-title">{orderComplete ? "It's a good day." : "A few details."}</h2></div>
            <button className="icon-button" type="button" aria-label="Close checkout" onClick={() => setCheckoutOpen(false)}><X size={20} /></button>
          </div>
          {orderComplete ? (
            <div className="order-success" role="status">
              <span className="success-icon"><Check size={23} /></span>
              <p className="order-kicker">DEMO ORDER PLACED</p>
              <h3>Thanks, {orderComplete.customer_name.split(" ")[0]}.</h3>
              <p>Your demo order <strong>{orderComplete.order_number}</strong> is saved. No payment was taken.</p>
              <p className="order-total">Order total <strong>{formatPrice(orderComplete.subtotal_cents)}</strong></p>
              <button className="button-primary" type="button" onClick={() => setCheckoutOpen(false)}>Back to the good stuff <ArrowRight size={16} /></button>
            </div>
          ) : (
            <>
              <div className="checkout-summary"><span>{cartCount} item{cartCount === 1 ? "" : "s"}</span><strong>{formatPrice(subtotal)}</strong></div>
              <form className="checkout-form" onSubmit={submitCheckout}>
                <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
                <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
                <label>Shipping address<textarea name="address" autoComplete="street-address" required minLength={8} maxLength={300} rows={3} /></label>
                {checkoutError && <p className="form-error" role="alert">{checkoutError}</p>}
                <button className="button-primary" type="submit" disabled={checkoutBusy || !cart.length}>
                  {checkoutBusy ? "Saving your demo order..." : "Place demo order"} <ArrowRight size={16} />
                </button>
                <p className="demo-note">This project simulates checkout. No card details or payment are collected.</p>
              </form>
            </>
          )}
        </section>
      )}

      {notice && <div className="toast" role="status" aria-live="polite">{notice}</div>}
    </>
  );
}

export default App;
