import { useState, useRef, useEffect } from 'react';
import { Bell, LogOut, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/components/ui';
import { ROLE_LABELS } from '@/lib/menu';
import api from '@/api/client';
import { toast } from 'sonner';

/**
 * Topbar komponen
 * - Welcome text dengan nama user
 * - Notification bell dengan dropdown
 * - Role badge
 * - Avatar dengan inisial
 */
export function Topbar({ user, onMenuClick }) {
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const notifRef = useRef(null);
  const avatarRef = useRef(null);

  // Fetch notifikasi
  const { data: notifData, isLoading: notifLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const response = await api.get('/notifikasi', { params: { page: 1, limit: 10 } });
      return response.data;
    },
    enabled: Boolean(user),
    staleTime: 30000, // 30 detik
  });

  const notifications = notifData?.data || [];
  const unreadCount = notifData?.meta?.belum_dibaca || 0;

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (avatarRef.current && !avatarRef.current.contains(event.target)) {
        setAvatarOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Mark semua sudah dibaca
  const markAllRead = async () => {
    try {
      await api.patch('/notifikasi/baca-semua');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifikasi'] });
    } catch (error) {
      toast.error(error?.message || 'Gagal menandai notifikasi dibaca');
    }
  };

  // Mark satu notifikasi dibaca
  const markRead = async (id) => {
    try {
      await api.patch(`/notifikasi/${id}/baca`);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifikasi'] });
    } catch (error) {
      toast.error(error?.message || 'Gagal menandai notifikasi dibaca');
    }
  };

  return (
    <header className="h-16 bg-white border-b border-border px-4 flex items-center justify-between sticky top-0 z-30">
      {/* Kiri: Menu button (mobile) + Welcome */}
      <div className="flex items-center gap-4">
        {/* Mobile menu button */}
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
          aria-label="Buka menu"
        >
          <Menu size={20} />
        </button>

        <p className="hidden text-sm text-gray-500 sm:block">
          Selamat datang, <b className="text-gray-800">{user?.nama || 'Pengguna'}</b>
        </p>
      </div>

      {/* Kanan: Notifikasi + Role + Avatar */}
      <div className="flex items-center gap-3">
        {/* Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi'}
            aria-expanded={notifOpen}
            aria-haspopup="true"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-red text-white text-[10px] font-bold rounded-full">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {/* Dropdown Notification */}
          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-[min(340px,90vw)] bg-white rounded-xl border border-border shadow-lg overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <h3 className="text-sm font-semibold text-gray-800">Notifikasi</h3>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs text-primary hover:text-primary-hover"
                  >
                    Tandai semua dibaca
                  </button>
                )}
              </div>

              {/* List */}
              <div className="max-h-[360px] overflow-y-auto">
                {notifLoading ? (
                  <div className="p-8 text-center">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-gray-500 mt-2">Memuat...</p>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-8 text-center">
                    <Bell size={24} className="mx-auto text-gray-300 mb-2" />
                    <p className="text-sm text-gray-500">Belum ada notifikasi</p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <button
                      key={notif.id_notifikasi}
                      onClick={() => {
                        markRead(notif.id_notifikasi);
                        setNotifOpen(false);
                      }}
                      className={cn(
                        'w-full px-4 py-3 text-left border-b border-border last:border-0 transition-colors',
                        notif.sudah_dibaca
                          ? 'hover:bg-gray-50'
                          : 'bg-primary-light/40 hover:bg-primary-light/60'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        {!notif.sudah_dibaca && (
                          <span className="w-2 h-2 mt-1.5 rounded-full bg-primary flex-shrink-0" />
                        )}
                        <div className={cn('flex-1 min-w-0', !notif.sudah_dibaca && 'ml-0')}>
                          <p className="text-sm font-medium text-gray-800 line-clamp-1">
                            {notif.judul}
                          </p>
                          <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">
                            {notif.pesan}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t border-border p-2 text-center">
                <Link to="/notifikasi" onClick={() => setNotifOpen(false)} className="text-xs font-medium text-primary hover:underline">Lihat semua notifikasi</Link>
              </div>
            </div>
          )}
        </div>

        {/* Role Badge */}
        <span className="hidden sm:inline-flex px-2.5 py-1 text-xs font-medium bg-primary-light text-primary rounded-full">
          {ROLE_LABELS[user?.role] || user?.role}
        </span>

        {/* Avatar dan menu akun */}
        <div className="relative" ref={avatarRef}>
          <button
            type="button"
            onClick={() => setAvatarOpen((open) => !open)}
            className="w-9 h-9 bg-primary rounded-full flex items-center justify-center flex-shrink-0"
            aria-label="Menu akun pengguna"
            aria-expanded={avatarOpen}
            aria-haspopup="menu"
            title={user?.nama || 'Pengguna'}
          >
            <span className="text-sm font-semibold text-white">{user?.nama?.[0]?.toUpperCase() || 'U'}</span>
          </button>
          {avatarOpen && (
            <div className="absolute right-0 top-full mt-2 w-[min(280px,90vw)] overflow-hidden rounded-xl border border-border bg-white shadow-lg">
              <div className="flex items-center gap-3 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                  {user?.nama?.[0]?.toUpperCase() || 'U'}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{user?.nama || 'Pengguna'}</p>
                  <p className="mt-0.5 text-xs text-gray-500">{ROLE_LABELS[user?.role] || user?.role}</p>
                </div>
              </div>
              <div className="border-t border-border p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setAvatarOpen(false);
                    await logout();
                    navigate('/login', { replace: true });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red hover:bg-red-light"
                >
                  <LogOut size={16} />
                  Keluar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Topbar;
