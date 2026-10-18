# Rencana Implementasi Stage F1

## 1. AuthProvider (src/contexts/AuthContext.jsx)
- Buat context dengan state: user, token, loading
- Fungsi: login(), logout(), validateSession()
- Simpan token di localStorage
- Validasi sesi dengan GET /auth/me saat load
- Export useAuth() hook

## 2. lib/menu.js (data konfigurasi menu)
- Export: MENU_GROUPS (array dengan group, items, path, icon, roles)
- Group: Dashboard, Data Master, Marketplace, Live Streaming, Laporan, Analisis, Pusat Rekomendasi, Log Aktivitas
- Helper: getMenuForRole(role), getAllPaths()

## 3. Login Page (src/features/auth/LoginPage.jsx)
- Refactor dari App.jsx
- Card centered, logo Technovo, input email/password dengan show/hide
- Error handling dari backend
- Redirect ke /dashboard setelah login

## 4. ProtectedRoute & RoleRoute (src/components/layout/ProtectedRoute.jsx)
- ProtectedRoute: redirect ke /login dengan state returnTo
- RoleRoute: cek role user, tampilkan 403 jika tidak sesuai
- 404 Page

## 5. AppLayout (src/components/layout/AppLayout.jsx)
- Sidebar: 230px, collapsible groups, auto-open aktif, lavender active state
- Topbar: welcome text, notification bell dengan dropdown, role badge, avatar
- Mobile: drawer dengan hamburger menu

## 6. Routing (src/App.jsx)
- Lazy load semua halaman
- Routes dengan ProtectedRoute/RoleRoute sesuai kebutuhan
- 404 fallback

## 7. Profil Page (src/features/profil/ProfilPage.jsx)
- Data akun (readonly)
- Form ganti password dengan validasi
- Tombol logout

## 8. Placeholder Pages
- Buat halaman "Segera hadir" untuk semua route yang belum diimplementasi
- Sesuai dengan matriks akses di CLAUDE.md

## 9. Tests (src/tests/)
- lib/menu.test.js: getMenuForRole, getAllPaths
- ProtectedRoute.test.jsx
- RoleRoute.test.jsx

## File yang perlu diubah/dihapus:
- Refactor App.jsx (pindahkan logic ke components)
- Hapus logic login dari App.jsx

## Struktur folder setelah refactor:
```
src/
  contexts/
    AuthContext.jsx
  features/
    auth/
      LoginPage.jsx
    profil/
      ProfilPage.jsx
    dev/
      DevGallery.jsx
    placeholder/
      PlaceholderPage.jsx
  components/
    layout/
      AppLayout.jsx
      ProtectedRoute.jsx
      Sidebar.jsx
      Topbar.jsx
  pages/
    (placeholder pages per modul)
  lib/
    menu.js (baru)
  App.jsx (refactor)
  tests/
    lib/menu.test.js
    components/ProtectedRoute.test.jsx
    components/RoleRoute.test.jsx
```
