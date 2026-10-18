import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Button
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  ...props
}) {
  const baseStyles = 'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-primary text-white hover:bg-primary-hover active:bg-primary-dark',
    outline: 'border border-primary text-primary hover:bg-primary-light active:bg-primary-light',
    ghost: 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200',
    danger: 'bg-red text-white hover:bg-red/90',
    success: 'bg-green text-white hover:bg-green/90',
  };

  const sizes = {
    sm: 'text-sm px-3 py-1.5',
    md: 'text-sm px-4 py-2',
    lg: 'text-base px-5 py-2.5',
    icon: 'p-2',
  };

  return (
    <button
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      )}
      {children}
    </button>
  );
}

// Card
export function Card({ children, className = '', padding = true }) {
  return (
    <div className={cn(
      'bg-surface rounded-xl border border-border shadow-sm',
      padding && 'p-5',
      className
    )}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={cn('flex items-start justify-between mb-4', className)}>
      <div>
        <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
        {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// Input
export function Input({
  label,
  error,
  className = '',
  icon: Icon,
  ...props
}) {
  const generatedId = useId();
  const inputId = props.id || generatedId;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label htmlFor={inputId} className="text-sm font-medium text-gray-700">{label}</label>}
      <div className="relative">
        {Icon && <Icon aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />}
        <input
          id={inputId}
          className={cn(
            'w-full rounded-lg border border-border bg-white py-2 pr-3 text-sm text-gray-800 placeholder:text-gray-400',
            Icon ? 'pl-10' : 'pl-3',
            'focus:border-primary focus:ring-2 focus:ring-primary/15',
            'disabled:bg-gray-50 disabled:cursor-not-allowed',
            error && 'border-red focus:border-red focus:ring-2 focus:ring-red/15'
          )}
          {...props}
        />
      </div>
      {error && <p className="text-xs text-red">{error}</p>}
    </div>
  );
}
// Select
export function Select({
  label,
  error,
  options = [],
  placeholder = 'Pilih...',
  className = '',
  ...props
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
      <select
        className={cn(
          'w-full px-3 py-2 text-sm border border-border rounded-lg',
          'bg-white text-gray-800',
          'focus:border-primary focus:ring-2 focus:ring-primary/15',
          'disabled:bg-gray-50 disabled:cursor-not-allowed',
          error && 'border-red focus:border-red focus:ring-2 focus:ring-red/15'
        )}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <p className="text-xs text-red">{error}</p>}
    </div>
  );
}

// Textarea
export function Textarea({
  label,
  error,
  className = '',
  ...props
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
      <textarea
        className={cn(
          'w-full px-3 py-2 text-sm border border-border rounded-lg resize-none',
          'bg-white text-gray-800 placeholder:text-gray-400',
          'focus:border-primary focus:ring-2 focus:ring-primary/15',
          error && 'border-red focus:border-red focus:ring-2 focus:ring-red/15'
        )}
        rows={3}
        {...props}
      />
      {error && <p className="text-xs text-red">{error}</p>}
    </div>
  );
}

// Badge
export function Badge({
  children,
  variant = 'neutral',
  className = '',
  ...props
}) {
  const variants = {
    neutral: 'bg-gray-100 text-gray-700',
    primary: 'bg-primary-light text-primary',
    success: 'bg-green-light text-green',
    warning: 'bg-yellow-light text-yellow',
    danger: 'bg-red-light text-red',
    orange: 'bg-orange-light text-orange',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

// Modal
export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
  className = '',
}) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && open) onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open, onClose]);

  if (!open) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={cn(
        'bg-white rounded-xl shadow-lg w-full max-h-[90vh] flex flex-col',
        sizes[size],
        className
      )}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5">
          {children}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useId } from 'react';

// ConfirmDialog
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Konfirmasi',
  message = 'Apakah Anda yakin?',
  confirmText = 'Ya',
  cancelText = 'Batal',
  variant = 'danger',
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-gray-600 mb-5">{message}</p>
      <div className="flex gap-3 justify-end">
        <button
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
        >
          {cancelText}
        </button>
        <button
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={cn(
            'px-4 py-2 text-sm font-medium text-white rounded-lg',
            variant === 'danger' && 'bg-red hover:bg-red/90',
            variant === 'primary' && 'bg-primary hover:bg-primary/90'
          )}
        >
          {confirmText}
        </button>
      </div>
    </Modal>
  );
}

// Skeleton
export function Skeleton({ className = '', ...props }) {
  return (
    <div
      className={cn('animate-pulse bg-gray-200 rounded', className)}
      {...props}
    />
  );
}

// EmptyState
export function EmptyState({
  title = 'Tidak ada data',
  description,
  icon: Icon,
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      {Icon && (
        <div className="w-12 h-12 mb-4 text-gray-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </div>
      )}
      <h3 className="text-base font-medium text-gray-600 mb-1">{title}</h3>
      {description && <p className="text-sm text-gray-400 mb-4 max-w-sm">{description}</p>}
      {action}
    </div>
  );
}

// ErrorState
export function ErrorState({
  message = 'Terjadi kesalahan',
  onRetry,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-12 h-12 mb-4 text-red">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h3 className="text-base font-medium text-gray-800 mb-1">Oops!</h3>
      <p className="text-sm text-gray-500 mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-sm font-medium text-primary bg-primary-light rounded-lg hover:bg-primary/10"
        >
          Coba Lagi
        </button>
      )}
    </div>
  );
}

// Pagination
export function Pagination({
  page = 1,
  limit = 20,
  total = 0,
  onPageChange,
  className = '',
}) {
  const totalPages = Math.ceil(total / limit);
  if (totalPages <= 1) return null;

  return (
    <div className={cn('flex items-center justify-between', className)}>
      <p className="text-sm text-gray-500">
        Menampilkan {((page - 1) * limit) + 1} - {Math.min(page * limit, total)} dari {total}
      </p>
      <div className="flex gap-1">
        <button
          onClick={() => onPageChange?.(page - 1)}
          disabled={page <= 1}
          className="px-3 py-1.5 text-sm rounded-lg border border-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
        >
          ‹
        </button>
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          let pageNum;
          if (totalPages <= 5) pageNum = i + 1;
          else if (page <= 3) pageNum = i + 1;
          else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
          else pageNum = page - 2 + i;
          return (
            <button
              key={pageNum}
              onClick={() => onPageChange?.(pageNum)}
              className={cn(
                'px-3 py-1.5 text-sm rounded-lg border',
                pageNum === page
                  ? 'bg-primary text-white border-primary'
                  : 'border-border hover:bg-gray-50'
              )}
            >
              {pageNum}
            </button>
          );
        })}
        <button
          onClick={() => onPageChange?.(page + 1)}
          disabled={page >= totalPages}
          className="px-3 py-1.5 text-sm rounded-lg border border-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
        >
          ›
        </button>
      </div>
    </div>
  );
}

// StatCard
export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  className = '',
}) {
  return (
    <div className={cn('bg-white rounded-xl border border-border p-5', className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-800">{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className="p-2 bg-primary-light rounded-lg">
            <Icon className="w-5 h-5 text-primary" />
          </div>
        )}
      </div>
      {trend !== undefined && (
        <div className={cn(
          'mt-2 text-xs font-medium',
          trend > 0 ? 'text-green' : trend < 0 ? 'text-red' : 'text-gray-400'
        )}>
          {trend > 0 ? '↑' : trend < 0 ? '↓' : ''} {Math.abs(trend).toFixed(1)}%
        </div>
      )}
    </div>
  );
}

// DataTable
export function DataTable({
  columns,
  data = [],
  loading = false,
  emptyText = 'Tidak ada data',
  onRowClick,
  className = '',
}) {
  if (loading) {
    return (
      <div className={cn('space-y-3', className)}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return <EmptyState title={emptyText} />;
  }

  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider',
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {data.map((row, rowIndex) => (
            <tr
              key={row.id || rowIndex}
              onClick={() => onRowClick?.(row)}
              className={cn(
                'hover:bg-gray-50 transition-colors',
                onRowClick && 'cursor-pointer'
              )}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn('px-4 py-3 text-sm text-gray-700', col.className)}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
