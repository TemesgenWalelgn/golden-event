
"use client";

import { useState, useEffect } from "react";
import { siteConfig } from "@/config/site";
import { db, auth } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  query,
  where,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { CldUploadWidget } from "next-cloudinary";
import {
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Settings,
  Users,
  ShoppingCart,
  TrendingUp,
  Moon,
  Sun,
  Plus,
  LogOut,
  Package,
  Copy,
  GripVertical,
  ArrowUpRight,
  X,
  ImagePlus,
  Sparkles,
} from "lucide-react";

interface Product {
  id: string;
  price: number | string;
  description: { am: string; en: string; om: string };
  images: string[];
  type: string;
  subCategory: string;
  visible?: boolean;
  createdAt?: any;
}

interface TempSubCategory {
  id: string;
  type: string;
  enabled: boolean;
  order: number;
  name: { am: string; en: string; om: string };
  createdAt?: any;
}

export default function AdminDashboard() {
  const router = useRouter();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState(siteConfig.tabs[0]?.id || "surprise");
  const [activeSub, setActiveSub] = useState("all");
  const [products, setProducts] = useState<Product[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [analytics, setAnalytics] = useState({
    totalPageViews: 0,
    totalOrdersClicked: 0,
  });

  const [tempSubCategories, setTempSubCategories] = useState<TempSubCategory[]>([]);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [editingTempId, setEditingTempId] = useState<string | null>(null);

  // Theme states
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [eventTheme, setEventTheme] = useState("none");
  const [eventEnabled, setEventEnabled] = useState(false);
  const [eventAnimation, setEventAnimation] = useState(true);
  const [eventParticles, setEventParticles] = useState(false);
  const [savingEventTheme, setSavingEventTheme] = useState(false);
  const [showEventPanel, setShowEventPanel] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);

  const cloudName =
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dmp2grjb1";

  const uploadPreset =
    siteConfig.uploadPreset ||
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET ||
    "golden_event";

  const tAdmin = siteConfig.translations.en;

  const [subCategoryOrder, setSubCategoryOrder] = useState<
    Record<string, string[]>
  >({});
  const [draggedSub, setDraggedSub] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState("newest");
  const [copyingProduct, setCopyingProduct] = useState<Product | null>(null);
  const [copyTargetSub, setCopyTargetSub] = useState("");

  const [tempForm, setTempForm] = useState({
    type: activeTab,
    enabled: true,
    name: { am: "", en: "", om: "" },
  });

  const getInitialFormState = (): Omit<Product, "id"> => ({
    price: "",
    description: { am: "", en: "", om: "" },
    images: [],
    type: activeTab,
    subCategory: activeSub !== "all" ? activeSub : "",
  });

  const [product, setProduct] =
    useState<Omit<Product, "id">>(getInitialFormState());

  // ----------------------------------------------------
  // AUTHENTICATION
  // ----------------------------------------------------

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
        router.push("/admin/login");
      }
    });

    return () => unsubscribe();
  }, [router]);

  // ----------------------------------------------------
  // ANALYTICS
  // ----------------------------------------------------

  useEffect(() => {
    if (!isAuthenticated) return;

    return onSnapshot(doc(db, "analytics", "overview"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();

        setAnalytics({
          totalPageViews: data.totalPageViews || 0,
          totalOrdersClicked: data.totalOrdersClicked || 0,
        });
      }
    });
  }, [isAuthenticated]);

  // ----------------------------------------------------
  // THEME PREFERENCES
  // ----------------------------------------------------

  useEffect(() => {
    const cachedDark = localStorage.getItem(
      `${siteConfig.storagePrefix}_dark_mode`
    );

    if (cachedDark !== null) {
      setIsDarkMode(cachedDark === "true");
    }

    const cachedTheme = localStorage.getItem(
      `${siteConfig.storagePrefix}_theme_name`
    );

    const cachedEnabled = localStorage.getItem(
      `${siteConfig.storagePrefix}_theme_enabled`
    );

    if (cachedTheme) setEventTheme(cachedTheme);
    if (cachedEnabled !== null) {
      setEventEnabled(cachedEnabled === "true");
    }
  }, []);

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;

    setIsDarkMode(newMode);

    localStorage.setItem(
      `${siteConfig.storagePrefix}_dark_mode`,
      String(newMode)
    );
  };

  // ----------------------------------------------------
  // FIRESTORE LISTENERS
  // ----------------------------------------------------

  useEffect(() => {
    if (!isAuthenticated) return;

    return onSnapshot(
      query(collection(db, "temporarySubCategories")),
      (snapshot) => {
        const data = snapshot.docs.map(
          (item) =>
            ({
              id: item.id,
              ...item.data(),
            }) as TempSubCategory
        );

        data.sort((a, b) =>
          (a.order ?? 0) !== (b.order ?? 0)
            ? (a.order ?? 0) - (b.order ?? 0)
            : (a.createdAt?.toMillis?.() ?? 0) -
              (b.createdAt?.toMillis?.() ?? 0)
        );

        setTempSubCategories(data);
      }
    );
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;

    return onSnapshot(doc(db, "settings", "eventTheme"), (snapshot) => {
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
    });
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;

    return onSnapshot(doc(db, "settings", "subCategoryOrder"), (snapshot) => {
      if (snapshot.exists()) {
        setSubCategoryOrder(snapshot.data().orders || {});
      }
    });
  }, [isAuthenticated]);

  // ----------------------------------------------------
  // CATEGORY MANAGEMENT
  // ----------------------------------------------------

  const getSubCategoriesForTab = (tab: string) => {
    const configTab = siteConfig.tabs.find((t) => t.id === tab);
    const normal = configTab ? configTab.defaultSubs : ["all"];

    const temporary = tempSubCategories
      .filter((item) => item.type === tab && item.enabled)
      .map((item) => item.id);

    const available = [...normal, ...temporary];
    const saved = subCategoryOrder[tab] || [];

    return [
      ...saved.filter((id) => available.includes(id)),
      ...available.filter((id) => !saved.includes(id)),
    ];
  };

  const saveSubCategoryOrder = async (tab: string, order: string[]) => {
    try {
      const nextOrders = {
        ...subCategoryOrder,
        [tab]: order,
      };

      setSubCategoryOrder(nextOrders);

      await setDoc(
        doc(db, "settings", "subCategoryOrder"),
        { orders: nextOrders },
        { merge: true }
      );
    } catch (error) {
      alert("Failed to save subcategory order.");
    }
  };

  const handleSubDrop = async (targetSub: string) => {
    if (!draggedSub || draggedSub === targetSub) {
      setDraggedSub(null);
      return;
    }

    const current = getSubCategoriesForTab(activeTab);
    const from = current.indexOf(draggedSub);
    const to = current.indexOf(targetSub);

    if (from < 0 || to < 0) {
      setDraggedSub(null);
      return;
    }

    const next = [...current];

    next.splice(from, 1);
    next.splice(to, 0, draggedSub);

    setDraggedSub(null);

    await saveSubCategoryOrder(activeTab, next);
  };

  const getSubCategories = () => getSubCategoriesForTab(activeTab);

  // ----------------------------------------------------
  // PRODUCT SORTING
  // ----------------------------------------------------

  const sortProductList = (items: Product[]) => {
    return [...items].sort((a, b) => {
      if (sortOption === "priceLow") {
        return Number(a.price) - Number(b.price);
      }

      if (sortOption === "priceHigh") {
        return Number(b.price) - Number(a.price);
      }

      const aTime = a.createdAt?.toMillis?.() ?? 0;
      const bTime = b.createdAt?.toMillis?.() ?? 0;

      return sortOption === "oldest"
        ? aTime - bTime
        : bTime - aTime;
    });
  };

  // ----------------------------------------------------
  // PRODUCT FETCHING
  // ----------------------------------------------------

  const fetchProducts = async () => {
    const q = query(
      collection(db, "products"),
      where("type", "==", activeTab)
    );

    const snapshot = await getDocs(q);

    let data = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
      images:
        docSnap.data().images ||
        (docSnap.data().imageUrl ? [docSnap.data().imageUrl] : []),
    })) as Product[];

    data = Array.from(
      new Map(data.map((item) => [item.id, item])).values()
    );

    if (activeSub !== "all") {
      data = data.filter((p) => p.subCategory === activeSub);
    }

    setProducts(sortProductList(data));
  };

  useEffect(() => {
    setActiveSub("all");
  }, [activeTab]);

  useEffect(() => {
    if (activeSub === "all") return;

    const isTemporary = tempSubCategories.some(
      (item) => item.id === activeSub
    );

    if (
      isTemporary &&
      !tempSubCategories.find((item) => item.id === activeSub)?.enabled
    ) {
      setActiveSub("all");
    }
  }, [tempSubCategories, activeSub]);

  useEffect(() => {
    if (!isAuthenticated) return;

    setProduct((prev) => ({
      ...prev,
      type: activeTab,
    }));

    fetchProducts();
  }, [activeTab, activeSub, isAuthenticated]);

  useEffect(() => {
    setProducts((prev) => sortProductList(prev));
  }, [sortOption]);

  // ----------------------------------------------------
  // DUPLICATE PRODUCT
  // ----------------------------------------------------

  const duplicateProduct = async () => {
    if (!copyingProduct || !copyTargetSub) return;

    if (copyTargetSub === copyingProduct.subCategory) {
      return alert("The package is already in this subcategory.");
    }

    try {
      let targetTabType = copyingProduct.type;

      const targetTempSub = tempSubCategories.find(
        (item) => item.id === copyTargetSub
      );

      if (targetTempSub) {
        targetTabType = targetTempSub.type;
      } else {
        const owningTab = siteConfig.tabs.find((t) =>
          t.defaultSubs.includes(copyTargetSub)
        );

        if (owningTab) {
          targetTabType = owningTab.id;
        }
      }

      const snapshot = await getDocs(
        query(
          collection(db, "products"),
          where("type", "==", targetTabType)
        )
      );

      const duplicateExists = snapshot.docs.some((item) => {
        const data = item.data();

        return (
          data.subCategory === copyTargetSub &&
          Number(data.price) === Number(copyingProduct.price) &&
          JSON.stringify(data.description || {}) ===
            JSON.stringify(copyingProduct.description || {}) &&
          JSON.stringify(data.images || []) ===
            JSON.stringify(copyingProduct.images || [])
        );
      });

      if (duplicateExists) {
        return alert(
          "A similar package already exists in the destination subcategory."
        );
      }

      const { id, ...productWithoutId } = copyingProduct;

      await addDoc(collection(db, "products"), {
        ...productWithoutId,
        type: targetTabType,
        subCategory: copyTargetSub,
        createdAt: serverTimestamp(),
      });

      setCopyingProduct(null);
      setCopyTargetSub("");
      setActiveTab(targetTabType);
      setActiveSub(copyTargetSub);

      fetchProducts();
    } catch (error) {
      alert("Failed to duplicate package.");
    }
  };

  // ----------------------------------------------------
  // EVENT THEME
  // ----------------------------------------------------

  const saveEventTheme = async () => {
    setSavingEventTheme(true);

    try {
      await setDoc(doc(db, "settings", "eventTheme"), {
        event: eventTheme,
        enabled: eventEnabled,
        animation: eventAnimation,
        particles: eventParticles,
      });

      if (typeof window !== "undefined") {
        localStorage.setItem(
          `${siteConfig.storagePrefix}_theme_name`,
          eventTheme
        );

        localStorage.setItem(
          `${siteConfig.storagePrefix}_theme_enabled`,
          eventEnabled ? "true" : "false"
        );
      }
    } catch (error) {
      alert("Failed to save event theme.");
    } finally {
      setSavingEventTheme(false);
    }
  };

  // ----------------------------------------------------
  // TEMPORARY SUBCATEGORIES
  // ----------------------------------------------------

  const resetTempForm = () => {
    setEditingTempId(null);

    setTempForm({
      type: activeTab,
      enabled: true,
      name: {
        am: "",
        en: "",
        om: "",
      },
    });
  };

  const openTempConfigForEdit = (temp: TempSubCategory) => {
    setEditingTempId(temp.id);

    setTempForm({
      type: temp.type,
      enabled: temp.enabled,
      name: {
        am: temp.name?.am || "",
        en: temp.name?.en || "",
        om: temp.name?.om || "",
      },
    });
  };

  const saveTempSubCategory = async () => {
    if (
      !tempForm.name.am.trim() &&
      !tempForm.name.en.trim() &&
      !tempForm.name.om.trim()
    ) {
      return alert("Please enter at least one name.");
    }

    try {
      if (editingTempId) {
        await updateDoc(
          doc(db, "temporarySubCategories", editingTempId),
          {
            type: tempForm.type,
            enabled: tempForm.enabled,
            name: tempForm.name,
          }
        );
      } else {
        const sameType = tempSubCategories.filter(
          (item) => item.type === tempForm.type
        );

        const nextOrder =
          sameType.length > 0
            ? Math.max(...sameType.map((item) => item.order ?? 0)) + 1
            : 1;

        await addDoc(collection(db, "temporarySubCategories"), {
          type: tempForm.type,
          enabled: tempForm.enabled,
          order: nextOrder,
          name: tempForm.name,
          createdAt: serverTimestamp(),
        });
      }

      resetTempForm();
    } catch (error) {
      alert("Failed to save temporary subcategory.");
    }
  };

  const toggleTempSubCategory = async (temp: TempSubCategory) => {
    try {
      await updateDoc(doc(db, "temporarySubCategories", temp.id), {
        enabled: !temp.enabled,
      });
    } catch (error) {
      alert("Failed to change visibility.");
    }
  };

  const deleteTempSubCategory = async (id: string) => {
    if (
      !confirm(
        "Delete this temporary subcategory? Products assigned to it will remain in Firebase but will no longer appear under a menu category."
      )
    ) {
      return;
    }

    try {
      await deleteDoc(doc(db, "temporarySubCategories", id));
    } catch (error) {
      alert("Failed to delete temporary subcategory.");
    }
  };

  // ----------------------------------------------------
  // PRODUCT ACTIONS
  // ----------------------------------------------------

  const removeImage = (index: number) => {
    setProduct((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;

    try {
      await deleteDoc(doc(db, "products", id));
      fetchProducts();
    } catch (error) {
      alert("Failed to delete product. Please check your connection.");
    }
  };

  const toggleVisibility = async (
    id: string,
    currentVisible?: boolean
  ) => {
    try {
      await updateDoc(doc(db, "products", id), {
        visible: !currentVisible,
      });

      fetchProducts();
    } catch (error) {
      alert("Failed to update product visibility.");
    }
  };

  const handleEdit = (p: Product) => {
    const { id, ...productData } = p;

    setProduct({
      ...productData,
      images: productData.images || [],
      description: productData.description || {
        am: "",
        en: "",
        om: "",
      },
    });

    setEditingId(p.id);
    setIsAdding(true);
  };

  const closeProductForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setProduct(getInitialFormState());
  };

  // ----------------------------------------------------
  // LOADING SCREEN
  // ----------------------------------------------------

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--brand-bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-[var(--brand-gold-light)] border-t-[var(--brand-gold)] animate-spin" />
          <span className="text-sm text-[var(--text-muted)] font-semibold">
            Verifying access...
          </span>
        </div>
      </div>
    );
  }

  const conversionRate =
    analytics.totalPageViews > 0
      ? (
          (analytics.totalOrdersClicked / analytics.totalPageViews) *
          100
        ).toFixed(1)
      : "0.0";

  const activeTabName =
    (tAdmin.tabs as any)[activeTab] || activeTab;

  // ----------------------------------------------------
  // MAIN UI
  // ----------------------------------------------------

  return (
    <div
      suppressHydrationWarning
      className={`min-h-screen ${
        isDarkMode ? "dark" : ""
      } ${
        eventEnabled && eventTheme !== "none"
          ? `theme-${eventTheme}`
          : ""
      } theme-page flex flex-col transition-colors duration-300`}
    >
      {eventEnabled && eventParticles && (
        <div className="event-particles">
          {[...Array(15)].map((_, i) => (
            <span key={i}></span>
          ))}
        </div>
      )}

      
{/* ------------------------------------------------
    HEADER
------------------------------------------------ */}

<header className="store-header sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/90 backdrop-blur-xl shadow-sm">
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 min-h-[68px] md:min-h-[78px] flex items-center justify-between gap-3">

    {/* BRAND */}
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--brand-gold)] flex-shrink-0">
        <Sparkles size={21} />
      </div>

      <div className="min-w-0">
        <p className="text-base md:text-xl font-black text-[var(--text-primary)] tracking-tight leading-tight">
          {siteConfig.name.en.split(" ")[0]}
          <span className="text-[var(--brand-gold)]"> Admin</span>
        </p>

        <p className="text-[10px] md:text-xs text-[var(--text-muted)] font-medium mt-0.5 hidden sm:block">
          Store management dashboard
        </p>
      </div>
    </div>

    {/* HEADER ACTIONS */}
    <div className="flex items-center gap-2 flex-shrink-0">

      {/* ADD PACKAGE / BACK */}
      {!isAdding ? (
        <button
          onClick={() => {
            setProduct(getInitialFormState());
            setIsAdding(true);
            setShowSettingsMenu(false);
          }}
          className="h-10 px-3.5 sm:px-5 rounded-full bg-[var(--brand-gold)] text-[var(--text-on-gold)] flex items-center justify-center gap-1.5 text-xs font-bold shadow-sm hover:opacity-90 transition-all"
        >
          <Plus size={16} />
          <span>Add Package</span>
        </button>
      ) : (
        <button
          onClick={closeProductForm}
          className="h-10 px-4 rounded-full bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-bold hover:bg-[var(--surface-hover)] transition-all"
        >
          Back
        </button>
      )}

      {/* SETTINGS DROPDOWN */}
      <div className="relative">
        <button
          onClick={() => setShowSettingsMenu((prev) => !prev)}
          aria-expanded={showSettingsMenu}
          className={`h-10 px-3.5 sm:px-4 rounded-full border flex items-center justify-center gap-2 text-xs font-bold transition-all ${
            showSettingsMenu
              ? "bg-[var(--surface-secondary)] border-[var(--brand-gold-light)] text-[var(--brand-gold)]"
              : "bg-[var(--surface-secondary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--brand-gold)]"
          }`}
        >
          <Settings size={17} />
          <span className="hidden sm:inline">Settings</span>
        </button>

        {showSettingsMenu && (
          <>
            {/* CLICK OUTSIDE */}
            <button
              type="button"
              aria-label="Close settings menu"
              onClick={() => setShowSettingsMenu(false)}
              className="fixed inset-0 z-40 cursor-default"
            />

            {/* MENU */}
            <div className="absolute right-0 top-full mt-3 w-56 sm:w-60 bg-[var(--surface-card)] border border-[var(--border-subtle)] rounded-2xl shadow-xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">

              <p className="px-3 pt-2 pb-2 text-[10px] uppercase tracking-[0.15em] font-bold text-[var(--text-muted)]">
                Preferences
              </p>

              {/* DAY / NIGHT */}
              <button
                onClick={() => {
                  toggleDarkMode();
                  setShowSettingsMenu(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left hover:bg-[var(--surface-secondary)] transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                  {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
                </div>

                <div className="flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    {isDarkMode ? "Light Mode" : "Dark Mode"}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    Switch dashboard appearance
                  </p>
                </div>
              </button>

              {/* EVENT THEME */}
              <button
                onClick={() => {
                  setShowSettingsMenu(false);
                  setShowEventPanel(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left hover:bg-[var(--surface-secondary)] transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                  <Sparkles size={17} />
                </div>

                <div className="flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    Event Theme
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    Seasonal storefront appearance
                  </p>
                </div>
              </button>

              {/* CATEGORY SETUP */}
              <button
                onClick={() => {
                  resetTempForm();
                  setShowSettingsMenu(false);
                  setShowConfigModal(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left hover:bg-[var(--surface-secondary)] transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                  <Package size={17} />
                </div>

                <div className="flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    Category Setup
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    Create and manage categories
                  </p>
                </div>
              </button>

            </div>
          </>
        )}
      </div>

      {/* EXIT */}
      <button
        onClick={() => signOut(auth)}
        className="h-10 w-10 sm:w-auto sm:px-4 rounded-full bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center gap-2 hover:bg-red-100 dark:hover:bg-red-950/50 transition-all"
        title="Exit admin"
      >
        <LogOut size={16} />
        <span className="hidden sm:inline text-xs font-bold">
          Exit
        </span>
      </button>

    </div>
  </div>
</header>


      {/* ------------------------------------------------
          EVENT THEME MODAL
      ------------------------------------------------ */}

      {showEventPanel && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-lg rounded-[28px] p-5 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-9 h-9 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                    <Sparkles size={18} />
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-[var(--text-primary)]">
                    Event Theme
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Control the seasonal design on both pages.
                </p>
              </div>

              <button
                onClick={() => setShowEventPanel(false)}
                className="w-9 h-9 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] flex items-center justify-center hover:text-[var(--text-primary)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Enable Event Theme
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Turn seasonal design on or off.
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={eventEnabled}
                  onChange={(e) => setEventEnabled(e.target.checked)}
                  className="w-5 h-5 accent-[var(--brand-gold)]"
                />
              </label>

              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-2">
                  Choose Event
                </label>

                <select
                  value={eventTheme}
                  onChange={(e) => setEventTheme(e.target.value)}
                  className="w-full p-3.5 border border-[var(--border-subtle)] rounded-2xl text-sm bg-[var(--brand-bg)] text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)]"
                >
                  <option value="none">Normal Default Theme</option>
                  <option value="newyear">🇪🇹 Ethiopian New Year</option>
                  <option value="valentine">❤️ Valentine's Day</option>
                  <option value="christmas">🎄 Christmas</option>
                  <option value="muslim">☪️ Muslim Holy Day</option>
                  <option value="fathers">👔 Father's Day</option>
                  <option value="mothers">🌷 Mother's Day</option>
                </select>
              </div>

              <label className="flex items-center justify-between p-4 rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-subtle)] cursor-pointer">
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  Animations
                </span>
                <input
                  type="checkbox"
                  checked={eventAnimation}
                  onChange={(e) => setEventAnimation(e.target.checked)}
                  className="w-5 h-5 accent-[var(--brand-gold)]"
                />
              </label>

              <label className="flex items-center justify-between p-4 rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-subtle)] cursor-pointer">
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  Background Effects
                </span>
                <input
                  type="checkbox"
                  checked={eventParticles}
                  onChange={(e) => setEventParticles(e.target.checked)}
                  className="w-5 h-5 accent-[var(--brand-gold)]"
                />
              </label>

              <button
                onClick={saveEventTheme}
                disabled={savingEventTheme}
                className="w-full py-3.5 bg-[var(--brand-gold)] text-[var(--text-on-gold)] rounded-full font-bold text-sm shadow-sm hover:opacity-90 transition-all disabled:opacity-50"
              >
                {savingEventTheme ? "Saving..." : "Save Event Theme"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------
          TEMPORARY SUBCATEGORY MODAL
      ------------------------------------------------ */}

      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-2xl rounded-[28px] p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-9 h-9 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                    <Settings size={18} />
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-[var(--text-primary)]">
                    Temporary Categories
                  </h2>
                </div>

                <p className="text-xs text-[var(--text-muted)]">
                  Create and manage additional storefront categories.
                </p>
              </div>

              <button
                onClick={() => {
                  setShowConfigModal(false);
                  resetTempForm();
                }}
                className="w-9 h-9 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] flex items-center justify-center hover:text-[var(--text-primary)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] mb-6">
              <h3 className="font-extrabold text-sm text-[var(--text-primary)] mb-4">
                {editingTempId
                  ? "Edit Temporary Category"
                  : "Create New Category"}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <select
                  value={tempForm.type}
                  onChange={(e) =>
                    setTempForm((prev) => ({
                      ...prev,
                      type: e.target.value,
                    }))
                  }
                  className="p-3 border border-[var(--border-subtle)] rounded-xl text-sm bg-[var(--surface-card)] text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)]"
                >
                  {siteConfig.tabs.map((tab) => (
                    <option key={tab.id} value={tab.id}>
                      {(tAdmin.tabs as any)[tab.id] || tab.id}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Name (Amharic)"
                  value={tempForm.name.am}
                  onChange={(e) =>
                    setTempForm((prev) => ({
                      ...prev,
                      name: { ...prev.name, am: e.target.value },
                    }))
                  }
                  className="p-3 border border-[var(--border-subtle)] rounded-xl text-sm bg-[var(--surface-card)] text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)]"
                />

                <input
                  type="text"
                  placeholder="Name (English)"
                  value={tempForm.name.en}
                  onChange={(e) =>
                    setTempForm((prev) => ({
                      ...prev,
                      name: { ...prev.name, en: e.target.value },
                    }))
                  }
                  className="p-3 border border-[var(--border-subtle)] rounded-xl text-sm bg-[var(--surface-card)] text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)]"
                />

                <input
                  type="text"
                  placeholder="Name (Afaan Oromo)"
                  value={tempForm.name.om}
                  onChange={(e) =>
                    setTempForm((prev) => ({
                      ...prev,
                      name: { ...prev.name, om: e.target.value },
                    }))
                  }
                  className="p-3 border border-[var(--border-subtle)] rounded-xl text-sm bg-[var(--surface-card)] text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)]"
                />
              </div>

              <label className="flex items-center gap-3 p-3 bg-[var(--surface-card)] rounded-xl border border-[var(--border-subtle)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={tempForm.enabled}
                  onChange={(e) =>
                    setTempForm((prev) => ({
                      ...prev,
                      enabled: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[var(--brand-gold)]"
                />
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  Visible to customers
                </span>
              </label>

              <div className="flex gap-2 mt-4">
                <button
                  onClick={saveTempSubCategory}
                  className="flex-1 py-3 bg-[var(--brand-gold)] text-[var(--text-on-gold)] rounded-full font-bold text-sm hover:opacity-90 transition-all"
                >
                  {editingTempId ? "Update Category" : "Create Category"}
                </button>

                {editingTempId && (
                  <button
                    onClick={resetTempForm}
                    className="px-5 py-3 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-full font-bold text-sm"
                  >
                    New
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-[var(--text-primary)]">
                  Existing Categories
                </h3>
                <span className="text-xs text-[var(--text-muted)]">
                  {tempSubCategories.length} total
                </span>
              </div>

              {tempSubCategories.length === 0 ? (
                <div className="p-7 text-center rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-subtle)]">
                  <Package
                    size={25}
                    className="mx-auto mb-2 text-[var(--text-muted)]"
                  />
                  <p className="text-xs text-[var(--text-muted)]">
                    No temporary categories created yet.
                  </p>
                </div>
              ) : (
                tempSubCategories.map((temp) => (
                  <div
                    key={temp.id}
                    className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[var(--text-primary)]">
                          {temp.name.en ||
                            temp.name.am ||
                            temp.name.om ||
                            "Unnamed"}
                        </span>

                        <span className="text-[10px] uppercase font-bold px-2.5 py-1 rounded-full bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          {temp.type}
                        </span>

                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                            temp.enabled
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                              : "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                          }`}
                        >
                          {temp.enabled ? "Visible" : "Hidden"}
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                        AM: {temp.name.am || "-"} · OM: {temp.name.om || "-"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => toggleTempSubCategory(temp)}
                        className="px-3 py-2 rounded-full text-xs font-bold bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--brand-gold)] transition-all"
                      >
                        {temp.enabled ? "Disable" : "Enable"}
                      </button>

                      <button
                        onClick={() => openTempConfigForEdit(temp)}
                        className="w-9 h-9 bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] rounded-full flex items-center justify-center hover:text-[var(--brand-gold)] transition-all"
                        title="Edit"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        onClick={() => deleteTempSubCategory(temp.id)}
                        className="w-9 h-9 bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400 rounded-full flex items-center justify-center hover:bg-red-100 transition-all"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------
          DUPLICATE PRODUCT MODAL
      ------------------------------------------------ */}

      {copyingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-md rounded-[28px] p-5 sm:p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-9 h-9 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                    <Copy size={17} />
                  </div>
                  <h2 className="text-lg font-black text-[var(--text-primary)]">
                    Duplicate Package
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Copy this package into another category.
                </p>
              </div>

              <button
                onClick={() => {
                  setCopyingProduct(null);
                  setCopyTargetSub("");
                }}
                className="w-9 h-9 rounded-full bg-[var(--surface-secondary)] text-[var(--text-muted)] flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-subtle)] mb-5">
              <p className="text-xs font-bold text-[var(--text-muted)]">
                Current package
              </p>

              {copyingProduct.type !== "decor" && (
                <p className="text-lg font-black text-[var(--brand-gold)] mt-1">
                  {Number(copyingProduct.price).toLocaleString()} ETB
                </p>
              )}

              <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                {copyingProduct.description.en ||
                  copyingProduct.description.am}
              </p>
            </div>

            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-2">
              Destination category
            </label>

            <select
              value={copyTargetSub}
              onChange={(e) => setCopyTargetSub(e.target.value)}
              className="w-full p-3.5 border border-[var(--border-subtle)] rounded-2xl text-sm bg-[var(--brand-bg)] text-[var(--text-primary)] outline-none focus:border-[var(--brand-gold)] mb-5"
            >
              <option value="">Select destination</option>

              {getSubCategories()
                .filter(
                  (cat) =>
                    cat !== "all" &&
                    cat !== copyingProduct.subCategory
                )
                .map((cat, index) => {
                  const temp = tempSubCategories.find(
                    (item) => item.id === cat
                  );

                  const translationKey =
                    (tAdmin.subs as any)[activeTab]?.[cat] || cat;

                  return (
                    <option key={`${cat}-${index}`} value={cat}>
                      {temp
                        ? (
                            temp.name.en ||
                            temp.name.am ||
                            temp.name.om ||
                            "Special"
                          ).toUpperCase()
                        : translationKey.toUpperCase()}
                    </option>
                  );
                })}
            </select>

            <button
              onClick={duplicateProduct}
              disabled={!copyTargetSub}
              className="w-full py-3.5 bg-[var(--brand-gold)] text-[var(--text-on-gold)] rounded-full font-bold text-sm hover:opacity-90 transition-all disabled:opacity-40"
            >
              Duplicate Package
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------
          MAIN CONTENT
      ------------------------------------------------ */}

      <main className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-7 md:pt-10 pb-12">
        {!isAdding && (
          <>
            {/* PAGE INTRO */}
            <div className="mb-7 md:mb-9">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <p className="text-[10px] md:text-xs uppercase tracking-[0.2em] font-bold text-[var(--brand-gold)] mb-2">
                    Welcome back
                  </p>

                  <h1 className="text-2xl md:text-4xl font-black tracking-tight text-[var(--text-primary)]">
                    Dashboard
                  </h1>

                  <p className="text-xs md:text-sm text-[var(--text-muted)] mt-2">
                    Monitor your store and manage your packages.
                  </p>
                </div>

                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-bold text-[var(--brand-gold)] hover:opacity-75 transition-opacity"
                >
                  View Storefront
                  <ArrowUpRight size={15} />
                </a>
              </div>
            </div>

            {/* ANALYTICS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-5 mb-9">
              <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] rounded-[22px] p-4 md:p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                    <Users size={19} />
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                    Store traffic
                  </span>
                </div>

                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Store Visits
                </p>

                <p className="text-2xl md:text-3xl font-black text-[var(--text-primary)] mt-1 tabular-nums">
                  {analytics.totalPageViews.toLocaleString()}
                </p>
              </div>

              <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] rounded-[22px] p-4 md:p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                    <ShoppingCart size={19} />
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                    Customer interest
                  </span>
                </div>

                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Orders Initiated
                </p>

                <p className="text-2xl md:text-3xl font-black text-[var(--brand-gold)] mt-1 tabular-nums">
                  {analytics.totalOrdersClicked.toLocaleString()}
                </p>
              </div>

              <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] rounded-[22px] p-4 md:p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <TrendingUp size={19} />
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                    Engagement
                  </span>
                </div>

                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Conversion
                </p>

                <p className="text-2xl md:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {conversionRate}%
                </p>
              </div>
            </div>
          </>
        )}

        {/* INVENTORY HEADING */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
          <div>
            <p className="text-[10px] md:text-xs uppercase tracking-[0.18em] font-bold text-[var(--brand-gold)] mb-1.5">
              {isAdding ? "Package editor" : "Your catalog"}
            </p>

            <h2 className="text-xl md:text-2xl font-black text-[var(--text-primary)]">
              {isAdding
                ? `${editingId ? "Edit" : "Add"} ${activeTabName}`
                : "Manage Inventory"}
            </h2>

            <p className="text-xs text-[var(--text-muted)] mt-1">
              {isAdding
                ? "Enter package details and upload its images."
                : "Choose a collection to manage its packages."}
            </p>
          </div>

          {!isAdding && (
            <div className="text-xs text-[var(--text-muted)] font-semibold">
              {products.length}{" "}
              {products.length === 1 ? "package" : "packages"} shown
            </div>
          )}
        </div>

        {/* CATEGORY TABS */}
        {!isAdding && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-none">
              {siteConfig.tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`category-pill flex-shrink-0 px-5 py-2.5 rounded-full border text-xs md:text-sm font-bold transition-all ${
                    activeTab === tab.id
                      ? "bg-[var(--brand-gold)] text-[var(--text-on-gold)] border-[var(--brand-gold)] shadow-sm"
                      : "bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--brand-gold-light)] hover:text-[var(--brand-gold)]"
                  }`}
                >
                  {(tAdmin.tabs as any)[tab.id] || tab.id}
                </button>
              ))}
            </div>

            {/* SUBCATEGORY + SORT */}
            <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] rounded-2xl p-3 md:p-4 mb-7 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="hidden sm:block text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)] flex-shrink-0">
                    Filter:
                  </span>

                  <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 lg:pb-0">
                    {getSubCategories().map((sub) => {
                      const temp = tempSubCategories.find(
                        (item) => item.id === sub
                      );

                      const translationKey =
                        (tAdmin.subs as any)[activeTab]?.[sub] || sub;

                      return (
                        <button
                          key={sub}
                          draggable
                          onDragStart={() => setDraggedSub(sub)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleSubDrop(sub)}
                          onClick={() => setActiveSub(sub)}
                          title="Drag to change position"
                          className={`subcategory-pill flex-shrink-0 px-3.5 py-2 rounded-full text-[11px] md:text-xs font-bold transition-all flex items-center gap-1.5 ${
                            activeSub === sub
                              ? "bg-[var(--surface-secondary)] text-[var(--brand-gold-dark)] border border-[var(--brand-gold-light)] dark:text-[var(--brand-gold)]"
                              : "bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-secondary)]"
                          }`}
                        >
                          <GripVertical
                            size={12}
                            className="opacity-40"
                          />

                          {temp
                            ? (
                                temp.name.en ||
                                temp.name.am ||
                                "Special"
                              ).toUpperCase()
                            : translationKey.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <select
                  value={sortOption}
                  onChange={(e) => {
                    setSortOption(e.target.value);
                    setProducts((prev) => sortProductList(prev));
                  }}
                  className="sort-control self-start lg:self-auto w-full lg:w-auto px-4 py-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-xs font-bold text-[var(--text-secondary)] outline-none focus:border-[var(--brand-gold)]"
                  title="Sort package list"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="priceLow">Price: Low to High</option>
                  <option value="priceHigh">Price: High to Low</option>
                </select>
              </div>
            </div>
          </>
        )}

        {/* ------------------------------------------------
            ADD / EDIT PRODUCT FORM
        ------------------------------------------------ */}

        {isAdding ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();

              if (product.images.length === 0) {
                return alert("Please upload at least one image!");
              }

              setLoading(true);

              try {
                const productData = {
                  ...product,
                  price:
                    activeTab === "decor"
                      ? 0
                      : Number(product.price),
                };

                if (editingId) {
                  await updateDoc(
                    doc(db, "products", editingId),
                    productData
                  );
                } else {
                  await addDoc(collection(db, "products"), {
                    ...productData,
                    visible: true,
                    createdAt: serverTimestamp(),
                  });
                }

                setProduct(getInitialFormState());
                setEditingId(null);
                setIsAdding(false);
                await fetchProducts();
              } catch (error) {
                alert("Failed to save product. Please try again.");
              } finally {
                setLoading(false);
              }
            }}
            className="max-w-2xl mx-auto bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-7 md:p-8 rounded-[28px] shadow-sm"
          >
            <div className="flex items-center gap-3 pb-5 mb-6 border-b border-[var(--border-subtle)]">
              <div className="w-11 h-11 rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)]">
                <Package size={21} />
              </div>

              <div>
                <h3 className="text-base md:text-lg font-black text-[var(--text-primary)]">
                  {editingId ? "Update Package" : "New Package"}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Add the package details below.
                </p>
              </div>
            </div>

            <label className="block text-xs font-bold text-[var(--text-secondary)] mb-2">
              Subcategory
            </label>

            <select
              className="w-full p-3.5 mb-5 border border-[var(--border-subtle)] rounded-2xl bg-[var(--brand-bg)] text-[var(--text-primary)] font-medium focus:border-[var(--brand-gold)] outline-none text-sm"
              value={product.subCategory || ""}
              onChange={(e) =>
                setProduct({
                  ...product,
                  subCategory: e.target.value,
                })
              }
              required
            >
              <option value="" disabled>
                Select Subcategory
              </option>

              {getSubCategories()
                .filter((c) => c !== "all")
                .map((cat) => {
                  const temp = tempSubCategories.find(
                    (item) => item.id === cat
                  );

                  const translationKey =
                    (tAdmin.subs as any)[activeTab]?.[cat] || cat;

                  return (
                    <option key={cat} value={cat}>
                      {temp
                        ? (
                            temp.name.en ||
                            temp.name.am ||
                            temp.name.om ||
                            "Special"
                          ).toUpperCase()
                        : translationKey.toUpperCase()}
                    </option>
                  );
                })}
            </select>

            {activeTab !== "decor" && (
              <>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-2">
                  Price (ETB)
                </label>

                <input
                  className="w-full p-3.5 mb-5 border border-[var(--border-subtle)] rounded-2xl bg-[var(--brand-bg)] text-[var(--text-primary)] font-medium focus:border-[var(--brand-gold)] outline-none text-sm"
                  type="number"
                  min="0"
                  placeholder="e.g. 1500"
                  value={product.price}
                  onChange={(e) =>
                    setProduct({
                      ...product,
                      price: e.target.value,
                    })
                  }
                  required
                />
              </>
            )}

            <div className="space-y-3 mb-6">
              <label className="block text-xs font-bold text-[var(--text-secondary)]">
                Descriptions
              </label>

              {(["am", "en", "om"] as const).map((lang) => (
                <div key={lang}>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-[var(--text-muted)] mb-1.5">
                    {lang === "am"
                      ? "Amharic"
                      : lang === "en"
                        ? "English"
                        : "Afaan Oromo"}
                  </label>

                  <textarea
                    className="w-full p-3.5 border border-[var(--border-subtle)] rounded-2xl bg-[var(--brand-bg)] text-[var(--text-primary)] font-medium min-h-[90px] focus:border-[var(--brand-gold)] outline-none text-sm resize-y"
                    placeholder={`Description (${lang.toUpperCase()})`}
                    value={product.description[lang]}
                    onChange={(e) =>
                      setProduct({
                        ...product,
                        description: {
                          ...product.description,
                          [lang]: e.target.value,
                        },
                      })
                    }
                    required={lang === "am"}
                  />
                </div>
              ))}
            </div>

            {/* IMAGES */}
            <div className="mb-7">
              <div className="flex items-center justify-between mb-3">
                <label className="text-xs font-bold text-[var(--text-secondary)]">
                  Package Images
                </label>

                <span className="text-[10px] font-bold text-[var(--text-muted)]">
                  {product.images.length}/
                  {activeTab === "surprise" ? "1" : "3"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-3">
                {product.images.map((url, i) => (
                  <div
                    key={`${url}-${i}`}
                    className="relative aspect-square rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-secondary)]"
                  >
                    <img
                      src={url}
                      className="w-full h-full object-cover"
                      alt={`Package image ${i + 1}`}
                    />

                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      className="absolute top-2 right-2 w-7 h-7 bg-black/70 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                      title="Remove image"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {(activeTab === "surprise"
                ? product.images.length < 1
                : product.images.length < 3) && (
                <CldUploadWidget
                  uploadPreset={uploadPreset}
                  options={{ cloudName: cloudName }}
                  onSuccess={(res: any) => {
                    if (res?.info?.secure_url) {
                      setProduct((prev) => ({
                        ...prev,
                        images: [
                          ...prev.images,
                          res.info.secure_url,
                        ],
                      }));
                    }

                    if (typeof document !== "undefined") {
                      document.body.style.overflow = "auto";
                      document.body.style.position = "static";
                    }
                  }}
                >
                  {({ open }) => (
                    <button
                      type="button"
                      onClick={() => open?.()}
                      className="w-full py-4 bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-dashed border-[var(--brand-gold-light)] rounded-2xl font-bold text-xs md:text-sm hover:text-[var(--brand-gold)] hover:bg-[var(--surface-hover)] transition-all flex items-center justify-center gap-2"
                    >
                      <ImagePlus size={18} />
                      Upload Package Image
                    </button>
                  )}
                </CldUploadWidget>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[var(--brand-gold)] text-[var(--text-on-gold)] rounded-full font-bold text-sm md:text-base shadow-sm hover:opacity-90 transition-all disabled:opacity-50"
            >
              {loading
                ? "Saving..."
                : editingId
                  ? "Update Package"
                  : "Save Package"}
            </button>

            <button
              type="button"
              onClick={closeProductForm}
              className="w-full mt-3 py-2.5 text-[var(--text-muted)] text-xs font-semibold hover:text-[var(--text-primary)] transition-colors"
            >
              Cancel
            </button>
          </form>
        ) : (
          /* ------------------------------------------------
             PRODUCT GRID
          ------------------------------------------------ */

          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {products.length === 0 ? (
              <div className="col-span-full py-16 px-5 text-center bg-[var(--surface-card)] border border-[var(--border-subtle)] rounded-[26px]">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--brand-gold)] mb-4">
                  <Package size={25} />
                </div>

                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  No packages found
                </h3>

                <p className="text-xs text-[var(--text-muted)] mt-2">
                  There are no packages in this category yet.
                </p>

                <button
                  onClick={() => {
                    setProduct(getInitialFormState());
                    setIsAdding(true);
                  }}
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--brand-gold)] text-[var(--text-on-gold)] text-xs font-bold"
                >
                  <Plus size={15} />
                  Add Package
                </button>
              </div>
            ) : (
              products.map((p, index) => {
                const tabConfig = siteConfig.tabs.find(
                  (t) => t.id === p.type
                );

                const titlePrefix = tabConfig
                  ? tabConfig.prefix
                  : "PKG";

                const tempCategory = tempSubCategories.find(
                  (item) => item.id === p.subCategory
                );

                const categoryLabel =
                  tempCategory?.name?.en ||
                  (tAdmin.subs as any)[p.type]?.[p.subCategory] ||
                  p.subCategory;

                return (
                  <article
                    key={p.id}
                    className={`product-card theme-card group bg-[var(--surface-card)] rounded-[22px] md:rounded-[26px] overflow-hidden border border-[var(--border-subtle)] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 ${
                      p.visible === false ? "opacity-60" : ""
                    } ${
                      eventAnimation ? "theme-animate" : ""
                    }`}
                  >
                    {/* IMAGE */}
                    <div className="relative aspect-[4/4.2] overflow-hidden bg-[var(--surface-secondary)]">
                      {p.images?.[0] ? (
                        <img
                          src={p.images[0]}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          alt={`Package ${index + 1}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                          <ImagePlus size={28} />
                        </div>
                      )}

                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2">
                        <span className="max-w-[80%] truncate bg-white/90 dark:bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-full text-[9px] md:text-[10px] text-[var(--text-primary)] dark:text-white font-bold shadow-sm">
                          {categoryLabel}
                        </span>

                        {p.visible === false && (
                          <span className="bg-red-600/90 text-white px-2 py-1.5 rounded-full text-[9px] font-bold">
                            Hidden
                          </span>
                        )}
                      </div>
                    </div>

                    {/* PRODUCT DETAILS */}
                    <div className="p-3 sm:p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[9px] md:text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]">
                          {titlePrefix} {index + 1}
                        </span>

                        <span className="text-[9px] font-semibold text-[var(--text-muted)]">
                          {p.images?.length || 0}{" "}
                          {p.images?.length === 1 ? "image" : "images"}
                        </span>
                      </div>

                      {p.type !== "decor" && (
                        <p className="text-base md:text-lg font-black text-[var(--brand-gold)] mb-2">
                          {Number(p.price).toLocaleString()}{" "}
                          <span className="text-[10px] md:text-xs font-bold">
                            ETB
                          </span>
                        </p>
                      )}

                      <p className="text-[10px] sm:text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3 min-h-[42px]">
                        {p.description?.en || p.description?.am || "No description"}
                      </p>

                      {/* ACTIONS */}
                      <div className="grid grid-cols-4 gap-1.5 pt-3 mt-3 border-t border-[var(--border-subtle)]">
                        <button
                          onClick={() =>
                            toggleVisibility(p.id, p.visible)
                          }
                          className={`h-9 rounded-xl flex items-center justify-center transition-all ${
                            p.visible === false
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
                              : "bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--brand-gold)]"
                          }`}
                          title="Toggle visibility"
                        >
                          {p.visible === false ? (
                            <EyeOff size={15} />
                          ) : (
                            <Eye size={15} />
                          )}
                        </button>

                        <button
                          onClick={() => handleEdit(p)}
                          className="h-9 rounded-xl flex items-center justify-center bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--brand-gold)] transition-all"
                          title="Edit package"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          onClick={() => {
                            setCopyingProduct(p);
                            setCopyTargetSub("");
                          }}
                          className="h-9 rounded-xl flex items-center justify-center bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--brand-gold)] transition-all"
                          title="Duplicate package"
                        >
                          <Copy size={15} />
                        </button>

                        <button
                          onClick={() => handleDelete(p.id)}
                          className="h-9 rounded-xl flex items-center justify-center bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400 hover:bg-red-100 transition-all"
                          title="Delete package"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </main>

      {/* ------------------------------------------------
          FOOTER
      ------------------------------------------------ */}

      <footer className="bg-[var(--surface-card)] border-t border-[var(--border-subtle)] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-7 md:py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <h3 className="text-sm font-black text-[var(--text-primary)]">
              {siteConfig.name.en.split(" ")[0]}
              <span className="text-[var(--brand-gold)]"> Admin</span>
            </h3>

            <p className="text-[10px] text-[var(--text-muted)] mt-1">
              Store management and package administration.
            </p>
          </div>

          <div className="text-[10px] text-[var(--text-muted)] flex flex-col items-center sm:items-end gap-1.5">
            <p>
              Developed by{" "}
              <a
                href="https://t.me/temesgenwalelign"
                target="_blank"
                rel="noreferrer"
                className="text-[var(--brand-gold)] font-bold hover:underline"
              >
                Temesgen Walelgn
              </a>
            </p>

            <p>
              © {new Date().getFullYear()} {siteConfig.name.en}. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
