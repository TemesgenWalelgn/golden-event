
"use client";

import { useState, useEffect } from "react";
import { siteConfig } from "@/config/site";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  increment
} from "firebase/firestore";

interface Product {
  id: string;
  title?: string;
  price: number | string;
  description: { am: string; en: string; om: string };
  images: string[];
  type: string;
  subCategory: string;
  visible?: boolean;
}

interface TempSubCategory {
  id: string;
  type: string;
  enabled: boolean;
  order?: number;
  name: { am: string; en: string; om: string };
}

export default function UserPage() {
  const [lang, setLang] = useState<"am" | "en" | "om">("am");
  const [activeTab, setActiveTab] = useState(siteConfig.tabs[0]?.id || "surprise");
  const [activeSub, setActiveSub] = useState("all");

  const [userManuallySelected, setUserManuallySelected] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [tempSubs, setTempSubs] = useState<TempSubCategory[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [isDataLoading, setIsDataLoading] = useState(true);

  const [isDarkMode, setIsDarkMode] = useState(false);
  const [eventTheme, setEventTheme] = useState("none");
  const [eventEnabled, setEventEnabled] = useState(false);
  const [eventAnimation, setEventAnimation] = useState(true);
  const [eventParticles, setEventParticles] = useState(false);

  const [subCategoryOrder, setSubCategoryOrder] = useState<Record<string, string[]>>({});
  const [sortOption, setSortOption] = useState("priceLow");

  const t = siteConfig.translations[lang];
  const hero = siteConfig.hero;



  // =====================================================
// STOREFRONT FEATURE VISIBILITY
// Set to true whenever you want to display a feature.
// =====================================================

const SHOW_LOGO = false;
const SHOW_HERO = false;
const SHOW_LANGUAGE_SELECTOR = false;

const SHOW_ONLY_MAIN_SUBCATEGORIES = true;
const SHOW_TEMP_SUBCATEGORIES = false;

const VISIBLE_SUBCATEGORY_IDS = ["all", "men", "women"];

  // =====================================================
  // THEME AND PREFERENCES
  // =====================================================

  useEffect(() => {
    const cachedDark = localStorage.getItem(`${siteConfig.storagePrefix}_dark_mode`);
    if (cachedDark !== null) setIsDarkMode(cachedDark === "true");
  }, []);

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    localStorage.setItem(`${siteConfig.storagePrefix}_dark_mode`, String(newMode));
  };

  useEffect(() => {
    const cachedTheme = localStorage.getItem(`${siteConfig.storagePrefix}_theme_name`);
    const cachedEnabled = localStorage.getItem(`${siteConfig.storagePrefix}_theme_enabled`);

    if (cachedTheme) setEventTheme(cachedTheme);
    if (cachedEnabled !== null) setEventEnabled(cachedEnabled === "true");
  }, []);

  // =====================================================
  // ANALYTICS
  // =====================================================

  useEffect(() => {
    const hasVisitedSession = sessionStorage.getItem(`${siteConfig.storagePrefix}_visited`);

    if (!hasVisitedSession) {
      setDoc(
        doc(db, "analytics", "overview"),
        { totalPageViews: increment(1) },
        { merge: true }
      ).catch(err => console.error("Error recording page view:", err));

      sessionStorage.setItem(`${siteConfig.storagePrefix}_visited`, "true");
    }
  }, []);

  // =====================================================
  // FIRESTORE LISTENERS
  // =====================================================

  useEffect(() => {
    return onSnapshot(
      collection(db, "temporarySubCategories"),
      snapshot => {
        const data = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        } as TempSubCategory));

        setTempSubs(
          data
            .filter(item => item.enabled)
            .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
        );
      },
      error => console.error("Temporary categories:", error)
    );
  }, []);

  useEffect(() => {
    return onSnapshot(
      doc(db, "settings", "eventTheme"),
      snapshot => {
        if (!snapshot.exists()) {
          setEventTheme("none");
          setEventEnabled(false);
          setEventAnimation(true);
          setEventParticles(false);
          return;
        }

        const data = snapshot.data();

        setEventTheme(data.event || "none");
        setEventEnabled(data.enabled === true);
        setEventAnimation(data.animation !== false);
        setEventParticles(data.particles === true);
      },
      error => console.error("Event theme:", error)
    );
  }, []);

  useEffect(() => {
    return onSnapshot(
      doc(db, "settings", "subCategoryOrder"),
      snapshot => {
        if (snapshot.exists()) {
          setSubCategoryOrder(snapshot.data().orders || {});
        }
      },
      error => console.error("Subcategory order:", error)
    );
  }, []);

  // =====================================================
  // CATEGORY HELPERS
  // =====================================================

  const getSubCategoriesForTab = (tab: string) => {
  const configTab = siteConfig.tabs.find(item => item.id === tab);
  const normal = configTab ? configTab.defaultSubs : ["all"];

  const temporary = SHOW_TEMP_SUBCATEGORIES
    ? tempSubs.filter(item => item.type === tab).map(item => item.id)
    : [];

  const available = [...normal, ...temporary];

  if (SHOW_ONLY_MAIN_SUBCATEGORIES) {
    return VISIBLE_SUBCATEGORY_IDS.filter(id =>
      available.includes(id)
    );
  }

  const saved = subCategoryOrder[tab] || [];

  return [
    ...saved.filter(id => available.includes(id)),
    ...available.filter(id => !saved.includes(id))
  ];
};

  const getSubCategories = () => getSubCategoriesForTab(activeTab);

  const getSubName = (sub: string) => {
    const temp = tempSubs.find(item => item.id === sub);

    if (temp) {
      return temp.name?.[lang] || temp.name?.en || "Special";
    }

    return (t.subs as any)[activeTab]?.[sub] || sub;
  };

  const sortProductList = (items: Product[]) => {
    return [...items].sort((a, b) => {
      if (sortOption === "priceLow") {
        return Number(a.price) - Number(b.price);
      }

      if (sortOption === "priceHigh") {
        return Number(b.price) - Number(a.price);
      }

      return 0;
    });
  };

  useEffect(() => {
    setUserManuallySelected(false);
  }, [activeTab]);

  useEffect(() => {
    if (!userManuallySelected) {
      const orderedSubs = getSubCategoriesForTab(activeTab);

      if (orderedSubs.length > 0) {
        setActiveSub(
  orderedSubs.includes("all")
    ? "all"
    : orderedSubs[0]
);
      }
    }
  }, [activeTab, subCategoryOrder, tempSubs, userManuallySelected]);

  // =====================================================
  // LOAD PRODUCTS
  // =====================================================

  useEffect(() => {
    setIsDataLoading(true);

    const q = query(
      collection(db, "products"),
      where("type", "==", activeTab)
    );

    return onSnapshot(
      q,
      snapshot => {
        let data = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data(),
          images: item.data().images || (
            item.data().imageUrl ? [item.data().imageUrl] : []
          )
        } as Product));

        data = Array.from(
          new Map(data.map(item => [item.id, item])).values()
        );

        data = data.filter(item => item.visible !== false);

        const configTab = siteConfig.tabs.find(item => item.id === activeTab);
        const normalSubs = configTab ? configTab.defaultSubs : ["all"];
        const enabledTempSubs = tempSubs
          .filter(item => item.type === activeTab)
          .map(item => item.id);

        const allowedSubs = getSubCategoriesForTab(activeTab);

        if (activeSub !== "all") {
          data = data.filter(item => item.subCategory === activeSub);
        } else {
          data = data.filter(item => allowedSubs.includes(item.subCategory));
        }

        setProducts(sortProductList(data));
        setIsDataLoading(false);
      },
      error => {
        console.error("Products:", error);
        setIsDataLoading(false);
      }
    );
  }, [activeTab, activeSub, sortOption, tempSubs]);

  // =====================================================
  // SHARED PRODUCT TITLE
  // =====================================================

  const getProductTitle = (product: Product, index: number) => {
    const configTab = siteConfig.tabs.find(item => item.id === product.type);
    const prefix = configTab?.prefix || "PKG";
    const categoryName = getSubName(product.subCategory);

    return product.title?.trim()
      || `${prefix} ${index + 1} (${categoryName})`;
  };

  // =====================================================
  // SHARED TELEGRAM ORDER FUNCTION
  // =====================================================

  const handleOrder = (product: Product, index: number) => {
    const phrase = (t.orderPhrases as any)[product.type] || t.orderPhrases.default;
    const productTitle = getProductTitle(product, index);

    const description =
      product.description?.[lang] ||
      product.description?.am ||
      product.description?.en ||
      "";

    const imageUrl = product.images?.[0] || "";

    const priceText = product.type === "decor"
      ? ""
      : `\n💰 Price: ${Number(product.price).toLocaleString()} ETB`;

    const message = [
      `ሰላም @${siteConfig.telegramUsername}፣`,
      "",
      phrase,
      "",
      `📦 *${productTitle}*`,
      priceText ? priceText.trimStart() : "",
      "",
      "📝 *Description:*",
      description,
      "",
      imageUrl ? `🖼️ *Product image:*\n${imageUrl}` : "",
      "",
      t.callToAction
    ].filter((line, i, arr) => {
      return !(line === "" && arr[i - 1] === "");
    }).join("\n");

    setDoc(
      doc(db, "analytics", "overview"),
      {
        totalOrdersClicked: increment(1),
        [`packageClicks.${product.id}`]: increment(1)
      },
      { merge: true }
    ).catch(err => console.error("Error updating metrics:", err));

    setLoadingId(product.id);

    const telegramUrl =
      `https://t.me/${siteConfig.telegramUsername}?text=${encodeURIComponent(message)}`;

    window.open(telegramUrl, "_blank", "noopener,noreferrer");

    setTimeout(() => setLoadingId(null), 2000);
  };

  // =====================================================
  // POPUP CONTROLS
  // =====================================================

  useEffect(() => {
    if (!selectedProduct) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedProduct(null);
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedProduct]);

  const selectedProductIndex = selectedProduct
    ? products.findIndex(item => item.id === selectedProduct.id)
    : -1;

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <div
      suppressHydrationWarning
      className={`min-h-screen ${isDarkMode ? "dark" : ""} ${
        eventEnabled && eventTheme !== "none" ? `theme-${eventTheme}` : ""
      } theme-page flex flex-col transition-colors duration-300`}
    >
      {eventEnabled && eventParticles && (
        <div className="event-particles" aria-hidden="true">
          {[...Array(15)].map((_, i) => <span key={i}></span>)}
        </div>
      )}

      {/* HEADER */}
      <header className="store-header sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
          <a
            href="#top"
            className="flex min-w-0 items-center gap-2.5 sm:gap-3"
            aria-label={siteConfig.name[lang]}
          >
            {SHOW_LOGO && (
  <img
    src={siteConfig.logoUrl}
    alt={siteConfig.name.en}
    className="h-12 w-auto object-contain sm:h-14"
  />
)}

            <span className="flex min-w-0 flex-col justify-center">
              <span className="truncate text-lg font-extrabold tracking-wide text-[var(--brand-gold)] sm:text-2xl">
                {siteConfig.name[lang].split(" ")[0]}
              </span>

              <span className="mt-0.5 truncate text-[8px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)] sm:text-[10px]">
                {siteConfig.name[lang].split(" ").slice(1).join(" ")}
              </span>
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="icon-control"
              title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDarkMode ? "☀" : "☾"}
            </button>

            {SHOW_LANGUAGE_SELECTOR && (
  <div className="language-switch" aria-label="Choose language">
    {(["am", "en", "om"] as const).map(code => (
      <button
        key={code}
        type="button"
        onClick={() => setLang(code)}
        aria-pressed={lang === code}
        className={
          lang === code
            ? "language-option language-option-active"
            : "language-option"
        }
      >
        {code === "am" ? "አማ" : code.toUpperCase()}
      </button>
    ))}
  </div>
)}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main
        id="top"
        className="relative z-[2] mx-auto w-full max-w-7xl flex-grow px-4 pb-16 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pt-8"
      >
        {/* COMPACT HERO BANNER */}
        {SHOW_HERO && hero?.enabled && (
          <section className="compact-hero">
            <div className="compact-hero-content">
              {hero.showTitle && (
                <h1 className="compact-hero-title">
                  {hero.title?.[lang] || siteConfig.name[lang]}
                </h1>
              )}

              {hero.showTagline && (
                <p className="compact-hero-description">
                  {siteConfig.tagline[lang]}
                </p>
              )}

              {hero.showButton && (
                <a
                  href={hero.buttonLink || "#collections"}
                  className="compact-hero-button"
                >
                  {hero.buttonText?.[lang] || hero.buttonText?.en || "Explore Packages"}
                  <span aria-hidden="true"> →</span>
                </a>
              )}
            </div>

            <div className="compact-hero-photo">
              <img
                src={hero.image}
                alt={hero.title?.[lang] || siteConfig.name[lang]}
                fetchPriority="high"
              />
            </div>
          </section>
        )}

        {/* COLLECTION HEADING */}
        <section
          id="collections"
          className="packages-heading mb-6 text-center sm:mb-8"
        >
          <span className="eyebrow-label">
            A LITTLE JOY, BEAUTIFULLY DELIVERED
          </span>

          <h2 className="mx-auto mt-2 max-w-3xl text-2xl font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-3xl md:text-4xl">
            {t.collectionTitle}
          </h2>

          <div className="mx-auto mt-4 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-10 bg-[var(--brand-gold)]/40" />
            <span className="h-2 w-2 rotate-45 border border-[var(--brand-gold)] bg-[var(--brand-gold-light)]" />
            <span className="h-px w-10 bg-[var(--brand-gold)]/40" />
          </div>
        </section>

        {/* CATEGORY TABS */}
        <section aria-label="Product categories" className="mb-5">
          <div className="flex flex-wrap justify-center gap-2.5">
            {siteConfig.tabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`category-pill ${
                  activeTab === tab.id ? "category-pill-active" : ""
                }`}
              >
                {(t.tabs as any)[tab.id]}
              </button>
            ))}
          </div>
        </section>

        {/* SUBCATEGORIES */}
        <section aria-label="Subcategories" className="mb-8">
          <div className="flex flex-wrap justify-center gap-2">
            {getSubCategories().map((sub, index) => (
              <button
                key={`${sub}-${index}`}
                type="button"
                onClick={() => {
                  setActiveSub(sub);
                  setUserManuallySelected(true);
                }}
                aria-pressed={activeSub === sub}
                className={`subcategory-pill ${
                  activeSub === sub ? "subcategory-pill-active" : ""
                }`}
              >
                {getSubName(sub)}
              </button>
            ))}
          </div>
        </section>

        {/* SORT AND ITEM COUNT */}
        <div className="mb-5 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <p className="text-xs font-medium tracking-wide text-[var(--text-muted)] sm:text-sm">
            {isDataLoading
              ? "Loading collection…"
              : `${products.length} ${products.length === 1 ? "item" : "items"}`}
          </p>

          <label className="sort-control">
            <svg
              className="h-4 w-4 shrink-0 text-[var(--brand-gold)]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
                d="M4 6h16M7 12h10m-7 6h4"
              />
            </svg>

            <span className="hidden sm:inline">Sort</span>

            <select
              value={sortOption}
              onChange={e => setSortOption(e.target.value)}
              aria-label="Sort products by price"
              className="max-w-[130px] bg-transparent text-xs font-semibold text-[var(--text-primary)] outline-none sm:text-sm"
            >
              <option value="priceLow">Price: low to high</option>
              <option value="priceHigh">Price: high to low</option>
            </select>
          </label>
        </div>

        {/* PRODUCT GRID */}
        {isDataLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
              <div
                key={n}
                className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5 sm:rounded-3xl sm:p-3"
              >
                <div className="aspect-[4/4.5] animate-pulse rounded-xl bg-[var(--surface-secondary)] sm:rounded-2xl" />
                <div className="space-y-3 px-1 pb-1 pt-4">
                  <div className="h-4 w-2/5 animate-pulse rounded bg-[var(--surface-secondary)]" />
                  <div className="h-3 w-full animate-pulse rounded bg-[var(--surface-secondary)]" />
                  <div className="h-9 w-full animate-pulse rounded-lg bg-[var(--surface-secondary)]" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="empty-collection">
            <span className="mb-3 text-4xl" aria-hidden="true">✧</span>
            <p className="text-base font-semibold text-[var(--text-primary)]">
              No items found in this category.
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Please try another category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p, index) => {
              const configTab = siteConfig.tabs.find(item => item.id === p.type);
              const titlePrefix = configTab ? configTab.prefix : "PKG";
              const image = p.images?.[0] || "";
              const description =
                p.description?.[lang] ||
                p.description?.am ||
                p.description?.en ||
                "";

              return (
                <article
                  key={p.id}
                  className={`product-card theme-card ${
                    eventAnimation ? "theme-animate" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className="product-image-button"
                    aria-label={`View ${getProductTitle(p, index)} details`}
                  >
                    {image ? (
                      <img
                        src={image}
                        className="product-image"
                        alt={getProductTitle(p, index)}
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-4xl text-[var(--brand-gold)]">
                        ✧
                      </span>
                    )}

                    <span className="product-number">
                      {titlePrefix} {index + 1}
                    </span>

                    {p.images?.length > 1 && (
                      <span className="image-count">
                        {p.images.length} photos
                      </span>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col px-3 pb-3 pt-3 sm:px-4 sm:pb-4 sm:pt-4">
                    {p.type !== "decor" && (
                      <p className="mb-2 text-base font-bold tracking-tight text-[var(--brand-gold)] sm:text-lg">
                        {Number(p.price).toLocaleString()}
                        <span className="text-[10px] font-semibold tracking-wider">
                          {" "}ETB
                        </span>
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedProduct(p)}
                      className="mb-3 line-clamp-3 min-h-[3.8em] text-left text-[11px] leading-relaxed text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:text-sm"
                    >
                      {description}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOrder(p, index)}
                      disabled={loadingId === p.id}
                      className="order-button mt-auto"
                    >
                      {loadingId === p.id ? t.orderSuccess : t.orderButton}
                      <span aria-hidden="true">↗</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="relative z-[2] border-t border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-10 text-[var(--text-secondary)] sm:px-6 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-lg text-center md:text-left">
            <h2 className="text-xl font-bold tracking-tight text-[var(--brand-gold)]">
              {siteConfig.name[lang]}
            </h2>

            <p className="mt-2 max-w-md text-xs leading-6 text-[var(--text-muted)] sm:text-sm">
              {siteConfig.about[lang]}
            </p>

            <div className="mt-5 flex justify-center gap-3 md:justify-start">
              <a
                href={siteConfig.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok"
                className="social-link"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>

              <a
                href={siteConfig.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="social-link"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM18.406 4.155a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"
                  />
                </svg>
              </a>

              <a
                href={siteConfig.telegramChannel}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Telegram"
                className="social-link"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.223-.548.223l.188-2.85 5.18-4.686c.223-.195-.054-.285-.346-.096l-6.405 4.026-2.76-.86c-.6-.188-.615-.6.128-.89l10.816-4.167c.5-.188.943.116.807.905z" />
                </svg>
              </a>
            </div>

            <div className="mt-5 space-y-2 text-xs text-[var(--text-muted)] sm:text-sm">
              <p className="flex items-center justify-center gap-2 md:justify-start">
                <span className="text-[var(--brand-gold)]">☎</span>
                {t.footerContact}:{" "}
                <a href={`tel:${siteConfig.phoneRaw}`} className="footer-link">
                  {siteConfig.phoneDisplay}
                </a>
              </p>

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${siteConfig.mapSearchQuery}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 transition-colors hover:text-[var(--brand-gold)] md:justify-start"
              >
                <span className="text-[var(--brand-gold)]">⌖</span>
                {siteConfig.locationName[lang]}
              </a>
            </div>
          </div>

          <div className="text-center text-xs leading-6 text-[var(--text-muted)] md:pt-2 md:text-right">
            <p className="mb-2">
              Developed by{" "}
              <a
                href="https://t.me/temesgenwalelign"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--brand-gold)]"
              >
                Temesgen Walelgn
              </a>{" "}
              |{" "}
              <a href="tel:+251993370491" className="footer-link">
                +251 993 370 491
              </a>
            </p>

            <p>
              © {new Date().getFullYear()} {siteConfig.name[lang]}. {t.footerRights}
            </p>
          </div>
        </div>
      </footer>

      {/* PRODUCT DETAILS POPUP */}
      {selectedProduct && (
        <div
          className="product-modal-backdrop"
          onClick={() => setSelectedProduct(null)}
          role="presentation"
        >
          <div
            className="product-modal product-modal-aligned"
            role="dialog"
            aria-modal="true"
            aria-label="Product details"
            onClick={event => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              className="modal-close"
              aria-label="Close product details"
            >
              ×
            </button>

            <GalleryView
              product={selectedProduct}
              productIndex={Math.max(0, selectedProductIndex)}
              lang={lang}
              categoryName={getSubName(selectedProduct.subCategory)}
              productTitle={getProductTitle(
                selectedProduct,
                Math.max(0, selectedProductIndex)
              )}
              onOrder={() =>
                handleOrder(
                  selectedProduct,
                  Math.max(0, selectedProductIndex)
                )
              }
              orderText={t.orderButton}
              successText={t.orderSuccess}
              isOrdering={loadingId === selectedProduct.id}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ======================================================
// PRODUCT DETAILS GALLERY
// ======================================================

function GalleryView({
  product,
  lang,
  categoryName,
  productTitle,
  onOrder,
  orderText,
  successText,
  isOrdering
}: any) {
  const images: string[] = product.images?.length
    ? product.images
    : [];

  const [main, setMain] = useState(images[0] || "");

  useEffect(() => {
    setMain(product.images?.[0] || "");
  }, [product]);

  const configTab = siteConfig.tabs.find(
    item => item.id === product.type
  );

  const titlePrefix = configTab?.galleryTitle || "Package Detail";

  const description =
    product.description?.[lang] ||
    product.description?.am ||
    product.description?.en ||
    "";

  return (
    <div className="gallery-layout">
      {/* LEFT: IMAGE GALLERY */}
      <div className="gallery-visual">
        <div className="gallery-main-image">
          {main ? (
            <img
              src={main}
              alt={productTitle}
            />
          ) : (
            <div className="gallery-no-image">
              <span>✧</span>
              <p>No image available</p>
            </div>
          )}

          {images.length > 0 && (
            <span className="gallery-image-count">
              {Math.max(0, images.indexOf(main)) + 1} / {images.length}
            </span>
          )}
        </div>

        {images.length > 1 && (
          <div className="gallery-thumbnails">
            {images.map((img, i) => (
              <button
                key={`${img}-${i}`}
                type="button"
                onClick={() => setMain(img)}
                aria-label={`Show image ${i + 1}`}
                aria-pressed={main === img}
                className={`gallery-thumbnail ${
                  main === img ? "gallery-thumbnail-active" : ""
                }`}
              >
                <img
                  src={img}
                  alt={`Product image ${i + 1}`}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* RIGHT: PRODUCT DETAILS */}
      <div className="gallery-details">
        <div>
          <span className="eyebrow-label">
            {titlePrefix}
          </span>

          <h2 className="gallery-product-title">
            {productTitle || categoryName || titlePrefix}
          </h2>

          <div className="gallery-title-divider">
            <span />
            <small>
              {lang === "am"
                ? "ልዩ ጊዜዎችን በደስታ ያክብሩ"
                : lang === "om"
                  ? "Yeroo addaa gammachuudhaan kabajaa"
                  : "Made to make moments special"}
            </small>
          </div>
        </div>

        {product.type !== "decor" && (
          <div className="gallery-price">
            <p>
              {lang === "am"
                ? "የፓኬጁ ዋጋ"
                : lang === "om"
                  ? "Gatii Paakajii"
                  : "Package Price"}
            </p>

            <strong>
              {Number(product.price).toLocaleString()}
              <span> ETB</span>
            </strong>
          </div>
        )}

        <div className="gallery-description">
          <h3>
            <span>✧</span>
            {lang === "am"
              ? "የፓኬጁ ይዘት"
              : lang === "om"
                ? "Wantoota Paakajii Keessaa"
                : "What's Included"}
          </h3>

          <p>{description}</p>
        </div>

        <div className="gallery-order-area">
          <button
            type="button"
            onClick={onOrder}
            disabled={isOrdering}
            className="order-button gallery-order-button"
          >
            {isOrdering ? successText : orderText}
            <span aria-hidden="true">↗</span>
          </button>

          <p>
            {lang === "am"
              ? "ትዕዛዝዎን በቴሌግራም ያስተላልፉ"
              : lang === "om"
                ? "Ajaja keessan Telegram irratti ergaa"
                : "Place your order directly through Telegram"}
          </p>
        </div>
      </div>
    </div>
  );
}
