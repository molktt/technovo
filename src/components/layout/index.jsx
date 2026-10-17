import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, User } from 'lucide-react';
import { cn } from '../ui';
import { getMenu, ROLE_LABELS } from '@/lib/role';

export function Sidebar({ user }) {
  const [openGroups, setOpenGroups] = useState({});
  const location = useLocation();
  const menu = getMenu(user?.role);

  const toggleGroup = (group) => {
    setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }));
  };

  return (
    <aside className="w-[260px] h-screen bg-white border-r border-border flex flex-col fixed left-0 top-0 z-40">
      {/* Logo */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div>
            <h1 className="font-bold text-gray-800">TECHNOVO</h1>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider">Decision Support System</p>
          </div>
        </div>
      </div>

      {/* Menu */}
      <nav className="flex-1 overflow-y-auto py-2">
        {menu.map((item) => (
          <div key={item.group}>
            {item.items ? (
              <div>
                <button
                  onClick={() => toggleGroup(item.group)}
                  className={cn(
                    'w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium',
                    'text-gray-600 hover:bg-gray-50 transition-colors'
                  )}
                >
                  <span className={cn(
                    'w-6 h-6 flex items-center justify-center rounded-lg bg-gray-100 text-gray-500',
                    'group-[.active]:bg-primary-light group-[.active]:text-primary'
                  )}>
                    {item.icon && <span className="text-xs">{item.group[0]}</span>}
                  </span>
                  <span className="flex-1 text-left">{item.group}</span>
                  {openGroups[item.group] ? (
                    <ChevronDown size={16} className="text-gray-400" />
                  ) : (
                    <ChevronRight size={16} className="text-gray-400" />
                  )}
                </button>
                {openGroups[item.group] && (
                  <div className="ml-4 py-1 border-l border-border">
                    {item.items.map((subItem) => (
                      <Link
                        key={subItem.path}
                        to={subItem.path}
                        className={cn(
                          'flex items-center gap-2 px-4 py-2 text-sm rounded-lg mx-2',
                          location.pathname === subItem.path
                            ? 'bg-primary-light text-primary font-medium'
                            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                        )}
                      >
                        {subItem.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Link
                to={item.path}
                className={cn(
                  'flex items-center gap-3 px-4 py-2.5 mx-2 my-0.5 text-sm font-medium rounded-lg',
                  location.pathname === item.path
                    ? 'bg-primary-light text-primary'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-800'
                )}
              >
                <span className="w-6 h-6 flex items-center justify-center rounded-lg bg-gray-100 text-gray-500">
                  {item.group[0]}
                </span>
                {item.group}
              </Link>
            )}
          </div>
        ))}
      </nav>

      {/* Profile */}
      <div className="p-4 border-t border-border">
        <Link
          to="/profil"
          className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <div className="w-8 h-8 bg-primary-light rounded-full flex items-center justify-center">
            <User size={16} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">{user?.nama || 'User'}</p>
            <p className="text-xs text-gray-400">{ROLE_LABELS[user?.role]}</p>
          </div>
        </Link>
      </div>
    </aside>
  );
}

export function Topbar({ user, children }) {
  return (
    <header className="h-16 bg-white border-b border-border px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-4">
        <h2 className="text-sm text-gray-500">
          Selamat datang, <span className="font-semibold text-gray-800">{user?.nama}</span>
        </h2>
      </div>
      <div className="flex items-center gap-4">
        {children}
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 text-xs font-medium bg-primary-light text-primary rounded-full">
            {ROLE_LABELS[user?.role]}
          </span>
          <div className="w-9 h-9 bg-primary rounded-full flex items-center justify-center">
            <span className="text-sm font-semibold text-white">
              {user?.nama?.[0]?.toUpperCase() || 'U'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
          {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
    </div>
  );
}
