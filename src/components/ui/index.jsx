import React, { useEffect, useId, useRef } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { usePageTitle } from '@/hooks/usePageTitle';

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
  type = 'button',
  ...props
}) {
  const baseStyles = 'inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-primary text-white hover:bg-primary-hover active:bg-primary-dark',
    outline: 'border-2 border-primary text-primary hover:bg-primary-light active:bg-primary-light',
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
      type={type}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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
      'bg-surface rounded-lg border border-border shadow-sm',
      padding && 'p-5',
      className
    )}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold text-gray-800">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

// PageHeader - judul halaman + judul tab browser
export function PageHeader({ title, subtitle, actions, className = '' }) {
  usePageTitle(title);
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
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
            'w-full rounded-md border border-border bg-white py-2 pr-3 text-sm text-gray-800 placeholder:text-gray-400',
            Icon ? 'pl-10' : 'pl-3',
            'focus:border-primary focus:ring-2 focus:ring-primary/15',
            'disabled:bg-gray-50 disabled:cursor-not-allowed',
            error && 'border-red focus:border-red focus:ring-2 focus:ring-red/15'
          )}
          aria-invalid={error ? 'true' : undefined}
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
  const generatedId = useId();
  const selectId = props.id || generatedId;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label htmlFor={selectId} className="text-sm font-medium text-gray-700">{label}</label>}
      <select
        id={selectId}
        className={cn(
          'w-full rounded-md border border-border px-3 py-2 text-sm',
          'bg-white text-gray-800',
          'focus:border-primary focus:ring-2 focus:ring-primary/15',
          'disabled:bg-gray-50 disabled:cursor-not-allowed',
          error && 'border-red focus:border-red focus:ring-2 focus:ring-red/15'
        )}
        aria-invalid={error ? 'true' : undefined}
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
  const generatedId = useId();
  const textareaId = props.id || generatedId;
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label htmlFor={textareaId} className="text-sm font-medium text-gray-700">{label}</label>}
      <textarea
        id={textareaId}
        className={cn(
          'w-full resize-none rounded-md border border-border bg-white px-3 py-2 text-sm',
          'text-gray-800 placeholder:text-gray-400',
          'focus:border-primary focus:ring-2 focus:ring-primary/15',
          error && 'border-red focus:border-red focus:ring-2 focus:ring-red/15'
        )}
        aria-invalid={error ? 'true' : undefined}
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
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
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
  const panelRef = useRef(null);
  const titleId = useId();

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

  // Fokuskan panel dialog saat dibuka agar navigasi keyboard mulai dari dalam modal
  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-lg sm:rounded-xl',
          sizes[size],
          className
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-gray-800">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {children}
        </div>
      </div>
    </div>
  );
}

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
      <p className="mb-5 text-gray-600">{message}</p>
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
        >
          {cancelText}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={cn(
            'rounded-md px-4 py-2 text-sm font-medium text-white',
            variant === 'danger' && 'bg-red hover:bg-red/90',
            variant === 'primary' && 'bg-primary hover:bg-primary-hover'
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
      className={cn('animate-pulse rounded bg-gray-200', className)}
      aria-hidden="true"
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
        <div className="mb-4 h-12 w-12 text-gray-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </div>
      )}
      <h3 className="mb-1 text-base font-medium text-gray-600">{title}</h3>
      {description && <p className="mb-4 max-w-sm text-sm text-gray-500">{description}</p>}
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
      <div className="mb-4 h-12 w-12 text-red">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h3 className="mb-1 text-base font-medium text-gray-800">Oops!</h3>
      <p className="mb-4 text-sm text-gray-500">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-primary-light px-4 py-2 text-sm font-medium text-primary hover:bg-primary/10"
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
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <p className="text-sm text-gray-500">
        Menampilkan {((page - 1) * limit) + 1} - {Math.min(page * limit, total)} dari {total}
      </p>
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => onPageChange?.(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className="rounded-md border border-border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50 hover:bg-gray-50"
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
              type="button"
              onClick={() => onPageChange?.(pageNum)}
              aria-current={pageNum === page ? 'page' : undefined}
              className={cn(
                'rounded-md border px-3 py-1.5 text-sm',
                pageNum === page
                  ? 'border-primary bg-primary text-white'
                  : 'border-border hover:bg-gray-50'
              )}
            >
              {pageNum}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange?.(page + 1)}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
          className="rounded-md border border-border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50 hover:bg-gray-50"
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
    <div className={cn('rounded-lg border border-border bg-white p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-bold text-gray-800">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-gray-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className="rounded-md bg-primary-light p-2">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        )}
      </div>
      {trend !== undefined && (
        <div className={cn(
          'mt-2 text-xs font-medium',
          trend > 0 ? 'text-green' : trend < 0 ? 'text-red' : 'text-gray-500'
        )}>
          {trend > 0 ? '↑' : trend < 0 ? '↓' : ''} {Math.abs(trend).toFixed(1)}%
        </div>
      )}
    </div>
  );
}

// DataTable - tabel lebar digulir horizontal di dalam wadahnya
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
    <div className={cn('w-full overflow-x-auto', className)}>
      <table className="w-full min-w-[640px]">
        <thead>
          <tr className="border-b border-border">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500',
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
                'transition-colors hover:bg-gray-50',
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
