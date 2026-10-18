import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, LogOut, AlertCircle, CheckCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_LABELS } from '@/lib/menu';
import api from '@/api/client';
import { Button, cn } from '@/components/ui';

// Schema validasi password
const passwordSchema = z.object({
  password_lama: z.string().min(1, 'Password lama wajib diisi'),
  password_baru: z.string().min(8, 'Password baru minimal 8 karakter'),
  konfirmasi: z.string().min(1, 'Konfirmasi password wajib diisi'),
}).refine((data) => data.password_baru === data.konfirmasi, {
  message: 'Konfirmasi password tidak cocok',
  path: ['konfirmasi'],
});

/**
 * Halaman Profil
 * - Data akun (readonly)
 * - Form ganti password
 * - Tombol logout
 */
export function ProfilPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      password_lama: '',
      password_baru: '',
      konfirmasi: '',
    },
  });

  const onSubmit = async (data) => {
    setLoading(true);
    setSuccess('');

    try {
      await api.put('/auth/me/password', {
        password_lama: data.password_lama,
        password_baru: data.password_baru,
      });

      setSuccess('Password berhasil diubah. Anda akan diarahkan untuk login ulang.');
      reset();
      toast.success('Password berhasil diubah');

      // Logout setelah 2 detik
      setTimeout(() => {
        logout();
        navigate('/login');
      }, 2000);
    } catch (err) {
      if (err.details) {
        // Error dari validasi backend
        err.details.forEach((detail) => {
          setError(detail.field, { message: detail.pesan });
        });
      } else {
        setError('password_lama', { message: err.message || 'Gagal mengubah password' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profil</h1>
        <p className="mt-1 text-sm text-gray-500">Kelola informasi akun Anda</p>
      </div>

      {/* Data Akun */}
      <div className="bg-white rounded-xl border border-border p-6">
        <div className="flex items-center gap-3 mb-4">
          <User size={18} className="text-primary" />
          <h2 className="text-base font-semibold text-gray-800">Informasi Akun</h2>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Nama
              </label>
              <p className="mt-1 text-sm text-gray-900">{user?.nama || '-'}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Email
              </label>
              <p className="mt-1 text-sm text-gray-900">{user?.email || '-'}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role
              </label>
              <p className="mt-1">
                <span className="inline-flex px-2.5 py-0.5 text-xs font-medium bg-primary-light text-primary rounded-full">
                  {ROLE_LABELS[user?.role] || user?.role}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form Ganti Password */}
      <div className="bg-white rounded-xl border border-border p-6">
        <div className="flex items-center gap-3 mb-4">
          <Lock size={18} className="text-primary" />
          <h2 className="text-base font-semibold text-gray-800">Ubah Password</h2>
        </div>

        {success && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-lg bg-green-light border border-green/20">
            <CheckCircle size={16} className="text-green flex-shrink-0 mt-0.5" />
            <p className="text-sm text-green">{success}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Password Lama */}
          <div className="space-y-1.5">
            <label htmlFor="password_lama" className="text-sm font-medium text-gray-700">
              Password Lama
            </label>
            <input
              id="password_lama"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan password lama"
              disabled={loading}
              {...register('password_lama')}
              className={cn(
                'w-full px-3 py-2.5 text-sm border rounded-lg bg-white text-gray-800 placeholder:text-gray-400',
                'focus:ring-2 focus:ring-primary/15 disabled:bg-gray-50 disabled:cursor-not-allowed',
                errors.password_lama ? 'border-red focus:border-red' : 'border-border focus:border-primary'
              )}
            />
            {errors.password_lama && (
              <p className="text-xs text-red flex items-center gap-1">
                <AlertCircle size={12} />
                {errors.password_lama.message}
              </p>
            )}
          </div>

          {/* Password Baru */}
          <div className="space-y-1.5">
            <label htmlFor="password_baru" className="text-sm font-medium text-gray-700">
              Password Baru
            </label>
            <input
              id="password_baru"
              type="password"
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              disabled={loading}
              {...register('password_baru')}
              className={cn(
                'w-full px-3 py-2.5 text-sm border rounded-lg bg-white text-gray-800 placeholder:text-gray-400',
                'focus:ring-2 focus:ring-primary/15 disabled:bg-gray-50 disabled:cursor-not-allowed',
                errors.password_baru ? 'border-red focus:border-red' : 'border-border focus:border-primary'
              )}
            />
            {errors.password_baru && (
              <p className="text-xs text-red flex items-center gap-1">
                <AlertCircle size={12} />
                {errors.password_baru.message}
              </p>
            )}
          </div>

          {/* Konfirmasi Password */}
          <div className="space-y-1.5">
            <label htmlFor="konfirmasi" className="text-sm font-medium text-gray-700">
              Konfirmasi Password Baru
            </label>
            <input
              id="konfirmasi"
              type="password"
              autoComplete="new-password"
              placeholder="Ulangi password baru"
              disabled={loading}
              {...register('konfirmasi')}
              className={cn(
                'w-full px-3 py-2.5 text-sm border rounded-lg bg-white text-gray-800 placeholder:text-gray-400',
                'focus:ring-2 focus:ring-primary/15 disabled:bg-gray-50 disabled:cursor-not-allowed',
                errors.konfirmasi ? 'border-red focus:border-red' : 'border-border focus:border-primary'
              )}
            />
            {errors.konfirmasi && (
              <p className="text-xs text-red flex items-center gap-1">
                <AlertCircle size={12} />
                {errors.konfirmasi.message}
              </p>
            )}
          </div>

          <div className="pt-2">
            <Button type="submit" loading={loading} disabled={loading}>
              Simpan Password Baru
            </Button>
          </div>
        </form>
      </div>

      {/* Tombol Logout */}
      <div className="bg-white rounded-xl border border-red/20 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-800">Keluar dari Akun</h2>
            <p className="mt-1 text-sm text-gray-500">
              Anda akan keluar dari sesi ini dan perlu login kembali.
            </p>
          </div>
          <Button variant="danger" onClick={handleLogout}>
            <LogOut size={16} />
            Keluar
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ProfilPage;
