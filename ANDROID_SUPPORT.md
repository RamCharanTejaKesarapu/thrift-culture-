# Thrift Culture — Android PWA, Mobile UX & APK Packaging Guide

Thrift Culture (`https://thrift-culture.netlify.app`) is configured as an **installable Android Progressive Web App (PWA)** with mobile-first ergonomics and Trusted Web Activity (TWA) APK readiness.

---

## 1. Install Directly on Android Phones (No Play Store Needed)
1. Open **https://thrift-culture.netlify.app** in **Google Chrome**, **Samsung Internet**, or **Microsoft Edge** on Android.
2. Tap the **Install TC Android App** bottom banner (or tap Chrome's **⋮ Menu → Add to Home screen / Install app**).
3. Thrift Culture installs to your Android launcher with its adaptive `TC` icon (`public/icons/icon-maskable-512.png`), launches full-screen in **standalone app mode** (`theme_color: #0A0A0A`), and exposes Android app shortcuts (**Shop**, **AI Stylist**, **Outfits**, **Rewards**).

---

## 2. Android-Specific UX & Platform Features Implemented
- **Web App Manifest (`src/app/manifest.ts` → `/manifest.webmanifest`):** Defines standalone app launch, portrait orientation lock preference, obsidian splash background `#0A0A0A`, 192px/512px normal + maskable icons (`public/icons/`), and Android launcher shortcuts.
- **Service Worker & Offline Screen (`public/sw.js`, `src/app/offline/page.tsx`):** Caches static branding/storefront assets with stale-while-revalidate and provides a branded offline fallback if connectivity drops—while strictly bypassing `/api/` and `/admin` so prices, stock, bag, and loyalty ledger remain real-time.
- **In-App Android Install Bridge (`src/components/AndroidPwaBridge.tsx`):** Captures `beforeinstallprompt`, offers a dismissible 14-day install prompt banner above the mobile nav bar, and exposes a trigger button inside the mobile menu drawer.
- **Thumb-Zone Mobile Bottom Nav (`src/components/MobileBottomNav.tsx`):** Fixed bottom app bar on phones (`< 768px`) giving instant one-handed navigation to **Home**, **Shop**, **Stylist**, **Saved** (with badge), and **Bag** (with badge), safely padded above Android gesture navigation bars (`pb-safe`).
- **Dynamic Viewport Drawers (`CartDrawer.tsx`, `AiStylistDrawer.tsx`, `SearchModal.tsx`):** Uses `100dvh` (`h-dvh`) and safe-area insets so Android Chrome's collapsing address bar and on-screen keyboard never obscure Checkout or AI Stylist inputs.
- **Rear Camera Visual Search:** Dedicated **Use Camera** action (`accept="image/*" capture="environment"`) alongside gallery uploads in both `SearchModal` and `/stylist`.
- **Native Android Share Sheet (`src/lib/share.ts`):** Product detail, Outfit Builder links, and Referral links use `navigator.share()` (opening WhatsApp, Instagram, Telegram, Nearby Share, Messages) with clipboard copy fallback.

---

## 3. Packaging a Google Play Store `.apk` / `.aab` (Optional)
If you want to distribute Thrift Culture as an Android binary (`.apk` / `.aab`) via a **Trusted Web Activity (TWA)** using a machine with Android SDK installed:

1. Generate the TWA project with Bubblewrap:
   ```bash
   npx @bubblewrap/cli init --manifest https://thrift-culture.netlify.app/manifest.webmanifest
   npx @bubblewrap/cli build
   ```
2. Copy the SHA-256 signing fingerprint generated for your keystore into [`public/.well-known/assetlinks.json`](public/.well-known/assetlinks.json) (`sha256_cert_fingerprints` and matching `package_name`) and redeploy so the Android APK verifies domain ownership without showing a Chrome custom-tab URL bar.
