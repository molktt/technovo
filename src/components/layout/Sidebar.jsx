import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/components/ui';
import { getMenuForRole, PROFILE_ITEM } from '@/lib/menu';

/**
 * Sidebar komponen dengan menu collapsible
 * - Grup yang aktif otomatis terbuka
 * - Status buka-tutup diingat
 * - Item aktif berlatar lavender, teks ungu
 * - Di layar kecil menjadi drawer (bisa ditutup dengan Esc atau klik overlay)
 */
export function Sidebar({ user, isOpen, onClose }) {
  const location = useLocation();
  const menu = useMemo(() => getMenuForRole(user?.role), [user?.role]);

  // State untuk grup yang terbuka
  const [openGroups, setOpenGroups] = useState(() => {
    // Auto-open grup yang memiliki item aktif
    const initial = {};
    menu.forEach(group => {
      if (group.items) {
        const hasActive = group.items.some(item => location.pathname.startsWith(item.path));
        initial[group.id] = hasActive || false;
      }
    });
    return initial;
  });

  // Update open state saat location berubah
  useEffect(() => {
    setOpenGroups(prev => {
      const updated = { ...prev };
      menu.forEach(group => {
        if (group.items) {
          const hasActive = group.items.some(item => location.pathname.startsWith(item.path));
          if (hasActive) {
            updated[group.id] = true;
          }
        }
      });
      return updated;
    });
  }, [location.pathname, menu]);

  // Tutup drawer dengan tombol Esc
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const toggleGroup = (groupId) => {
    setOpenGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Cek apakah path adalah aktif
  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <>
      {/* Overlay untuk mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="sidebar-utama"
        className={cn(
          'fixed left-0 top-0 z-50 flex h-full w-[260px] max-w-[85vw] flex-col border-r border-border bg-white',
          'transition-transform duration-200 lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex h-[72px] flex-shrink-0 items-center gap-3 border-b border-border px-4">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary">
            <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-wide text-gray-800">TECHNOVO</h1>
            <p className="text-[10px] text-gray-500">Indonesia</p>
          </div>
        </div>

        {/* Menu */}
        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-2 py-3">
          {menu.map((group) => {
            const Icon = group.icon;
            const isGroupOpen = openGroups[group.id];

            // Standalone item (tanpa sub-items)
            if (group.standalone) {
              return (
                <Link
                  key={group.id}
                  to={group.path}
                  onClick={onClose}
                  aria-current={isActive(group.path) ? 'page' : undefined}
                  className={cn(
                    'mx-1 my-0.5 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive(group.path)
                      ? 'bg-primary-light text-primary'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-800'
                  )}
                >
                  <Icon size={18} className="flex-shrink-0" aria-hidden="true" />
                  <span>{group.label}</span>
                </Link>
              );
            }

            // Group dengan sub-items
            return (
              <div key={group.id} className="mb-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isGroupOpen}
                  className={cn(
                    'mx-1 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                    'text-gray-600 hover:bg-gray-50'
                  )}
                >
                  <Icon size={18} className="flex-shrink-0" aria-hidden="true" />
                  <span className="flex-1 text-left">{group.label}</span>
                  {isGroupOpen ? (
                    <ChevronDown size={16} className="text-gray-400" aria-hidden="true" />
                  ) : (
                    <ChevronRight size={16} className="text-gray-400" aria-hidden="true" />
                  )}
                </button>

                {isGroupOpen && (
                  <div className="ml-4 border-l border-border py-1">
                    {group.items.map((item) => (
                      <Link
                        key={item.id}
                        to={item.path}
                        onClick={onClose}
                        aria-current={isActive(item.path) ? 'page' : undefined}
                        className={cn(
                          'mx-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
                          isActive(item.path)
                            ? 'bg-primary-light font-medium text-primary'
                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-700'
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Profile di bottom */}
        <div className="flex-shrink-0 border-t border-border p-2">
          <Link
            to={PROFILE_ITEM.path}
            onClick={onClose}
            aria-current={isActive(PROFILE_ITEM.path) ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors',
              isActive(PROFILE_ITEM.path)
                ? 'bg-primary-light text-primary'
                : 'text-gray-600 hover:bg-gray-50'
            )}
          >
            <PROFILE_ITEM.icon size={18} className="flex-shrink-0" aria-hidden="true" />
            <span>{PROFILE_ITEM.label}</span>
          </Link>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
