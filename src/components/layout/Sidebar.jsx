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

  const toggleGroup = (groupId) => {
    setOpenGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Cek apakah path adalah aktif
  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  // Jika drawer, tampilkan overlay
  if (!isOpen) return null;

  return (
    <>
      {/* Overlay untuk mobile */}
      <div
        className="fixed inset-0 bg-black/30 z-40 lg:hidden"
        onClick={onClose}
      />

      {/* Sidebar */}
      <aside className={cn(
        'fixed left-0 top-0 z-50 h-full w-[230px] flex flex-col bg-white border-r border-border',
        'transition-transform duration-200 lg:translate-x-0',
        isOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        {/* Logo */}
        <div className="h-[72px] flex items-center gap-3 px-4 border-b border-border">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-sm tracking-wide text-gray-800">TECHNOVO</h1>
            <p className="text-[10px] text-gray-400">Decision Support System</p>
          </div>
        </div>

        {/* Menu */}
        <nav className="flex-1 overflow-y-auto py-3 px-2">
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
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 mx-1 my-0.5 rounded-lg text-sm font-medium transition-colors',
                    isActive(group.path)
                      ? 'bg-primary-light text-primary'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-800'
                  )}
                >
                  <Icon size={18} className="flex-shrink-0" />
                  <span>{group.label}</span>
                </Link>
              );
            }

            // Group dengan sub-items
            return (
              <div key={group.id} className="mb-1">
                <button
                  onClick={() => toggleGroup(group.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 mx-1 rounded-lg text-sm font-medium transition-colors',
                    'text-gray-600 hover:bg-gray-50'
                  )}
                >
                  <Icon size={18} className="flex-shrink-0" />
                  <span className="flex-1 text-left">{group.label}</span>
                  {isGroupOpen ? (
                    <ChevronDown size={16} className="text-gray-400" />
                  ) : (
                    <ChevronRight size={16} className="text-gray-400" />
                  )}
                </button>

                {isGroupOpen && (
                  <div className="ml-4 py-1 border-l border-border">
                    {group.items.map((item) => (
                      <Link
                        key={item.id}
                        to={item.path}
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 mx-1 rounded-lg text-sm transition-colors',
                          isActive(item.path)
                            ? 'bg-primary-light text-primary font-medium'
                            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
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
        <div className="p-2 border-t border-border">
          <Link
            to={PROFILE_ITEM.path}
            onClick={onClose}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
              isActive(PROFILE_ITEM.path)
                ? 'bg-primary-light text-primary'
                : 'text-gray-600 hover:bg-gray-50'
            )}
          >
            <PROFILE_ITEM.icon size={18} className="flex-shrink-0" />
            <span>{PROFILE_ITEM.label}</span>
          </Link>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
