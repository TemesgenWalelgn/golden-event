
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { siteConfig } from "@/config/site";

interface Product {
  id: string;
  title?: string;
  price: number | string;
  description: {
    am?: string;
    en?: string;
    om?: string;
  };
  images: string[];
  type: string;
  subCategory: string;
  visible?: boolean;
}

type Language = "am" | "en" | "om";

const labels = {
  am: {
    back: "ወደ ዋናው ገጽ",
    price: "ዋጋ",
    includes: "የጥቅሉ ዝርዝር",
    order: "ይህንን ጥቅል ይዘዙ",
    contact: "በቴሌግራም ያግኙን።",
    notFound: "ይህ ጥቅል አልተገኘም።",
    loading: "በመጫን ላይ...",
    unavailable: "ዋጋውን ለማወቅ ያግኙን።",
  },
  en: {
    back: "Back to Store",
    price: "Package Price",
    includes: "Package Details",
    order: "Order This Package",
    contact: "Contact us on Telegram to arrange your order.",
    notFound: "This package could not be found.",
    loading: "Loading package...",
    unavailable: "Contact us for pricing.",
  },
  om: {
    back: "Gara Fuula Jalqabaatti",
    price: "Gatii Paakajii",
    includes: "Ibsa Paakajii",
    order: "Paakajii Kana Ajajaa",
    contact: "Ajaja keessan qindeessuuf Telegram irratti nu qunnamaa.",
    notFound: "Paakajiin kun hin argamne.",
    loading: "Fe'amaa jira...",
    unavailable: "Gatii isaa beekuuf nu qunnamaa.",
  },
};

export default function ProductDetails() {
  const params = useParams();
  const id = params.id as string;

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [lang, setLang] = useState<Language>("am");

  const t = labels[lang];

  useEffect(() => {
    let active = true;

    async function fetchProduct() {
      try {
        const snapshot = await getDoc(doc(db, "products", id));

        if (!active) return;

        if (snapshot.exists()) {
          const data = snapshot.data();

          if (data.visible === false) {
            setProduct(null);
          } else {
            setProduct({
              id: snapshot.id,
              ...data,
              images:
                data.images ||
                (data.imageUrl ? [data.imageUrl] : []),
            } as Product);
          }
        } else {
          setProduct(null);
        }
      } catch (error) {
        console.error("Error loading product:", error);
        if (active) setProduct(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    if (id) fetchProduct();

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] text-[#8b7658]">
        {t.loading}
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f4] px-5 text-center">
        <span className="mb-5 text-5xl">🎁</span>
        <h1 className="mb-6 text-xl font-semibold text-[#332b22]">
          {t.notFound}
        </h1>
        <Link
          href="/"
          className="rounded-full bg-[#b58b50] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#98713c]"
        >
          {t.back}
        </Link>
      </main>
    );
  }

  const images = product.images || [];

  const description =
    product.description?.[lang] ||
    product.description?.am ||
    product.description?.en ||
    "";

  const tab = siteConfig.tabs.find(
    (item) => item.id === product.type
  );

  const productTitle =
    product.title ||
    `${tab?.galleryTitle || tab?.prefix || "Package"} ${
      product.subCategory || ""
    }`.trim();

  const telegramMessage = encodeURIComponent(
    `ሰላም @${siteConfig.telegramUsername}፣

I would like to order this package:

Product: ${productTitle}
Price: ${
      product.type === "decor"
        ? "Please confirm"
        : `${Number(product.price).toLocaleString()} ETB`
    }
Category: ${product.subCategory}

${description}

Please provide more information about ordering and delivery. Thank you!`
  );

  const telegramUrl =
    `https://t.me/${siteConfig.telegramUsername}?text=${telegramMessage}`;

  return (
    <main className="min-h-screen bg-[#faf8f4] text-[#332b22]">

      {/* Header */}
      <header className="border-b border-[#eee5d8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Link
            href="/"
            className="text-sm font-medium text-[#806b50] transition hover:text-[#b58b50]"
          >
            ← {t.back}
          </Link>

          <Link href="/" className="flex items-center gap-2">
            <img
              src={siteConfig.logoUrl}
              alt={siteConfig.name[lang]}
              className="h-10 w-auto object-contain"
            />
          </Link>

          <div className="flex gap-1">
            {(["am", "en", "om"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                  lang === code
                    ? "bg-[#b58b50] text-white"
                    : "text-[#806b50] hover:bg-[#eee5d8]"
                }`}
              >
                {code === "am" ? "አማ" : code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Product */}
      <section className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-14">
        <div className="grid items-start gap-9 lg:grid-cols-2 lg:gap-16">

          {/* Images */}
          <div>
            <div className="overflow-hidden rounded-[26px] border border-[#eee5d8] bg-white p-2 shadow-sm">
              <div className="aspect-[4/5] overflow-hidden rounded-[20px] bg-[#f2ede5]">
                {images.length > 0 ? (
                  <img
                    src={images[activeImage] || images[0]}
                    alt={productTitle}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-6xl">
                    🎁
                  </div>
                )}
              </div>
            </div>

            {images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`View image ${index + 1}`}
                    aria-pressed={activeImage === index}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${
                      activeImage === index
                        ? "border-[#b58b50]"
                        : "border-transparent"
                    }`}
                  >
                    <img
                      src={image}
                      alt={`${productTitle} ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Information */}
          <div className="py-2 lg:py-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-[#b58b50]">
              {tab?.galleryTitle || tab?.prefix || "Special Collection"}
            </p>

            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
              {productTitle}
            </h1>

            <div className="my-7 h-px w-20 bg-[#c7a36e]" />

            {product.type !== "decor" && (
              <div className="mb-8 rounded-2xl border border-[#eadcc7] bg-[#f5efe5] p-5">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9a8464]">
                  {t.price}
                </p>

                <p className="text-3xl font-semibold text-[#9b743e]">
                  {product.price !== undefined && product.price !== ""
                    ? `${Number(product.price).toLocaleString()} ETB`
                    : t.unavailable}
                </p>
              </div>
            )}

            <div className="mb-8">
              <h2 className="mb-4 text-lg font-semibold">
                {t.includes}
              </h2>

              <p className="whitespace-pre-line text-sm leading-8 text-[#81776a] sm:text-base">
                {description || "—"}
              </p>
            </div>

            <div className="mb-8 border-t border-[#e9dfd1] pt-5">
              <p className="text-xs text-[#938779]">
                {product.subCategory}
              </p>
            </div>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-3 rounded-full bg-[#b58b50] px-8 py-4 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#98713c]"
            >
              {t.order}
              <span>↗</span>
            </a>

            <p className="mt-4 text-center text-xs leading-6 text-[#a19789]">
              {t.contact}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
