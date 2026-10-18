import { Clock } from 'lucide-react';

/**
 * Placeholder page untuk halaman yang belum diimplementasi
 * Menampilkan pesan "Segera hadir"
 */
export function PlaceholderPage({ title }) {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="w-16 h-16 rounded-2xl bg-primary-light flex items-center justify-center mb-4">
        <Clock size={28} className="text-primary" />
      </div>
      <h1 className="text-xl font-semibold text-gray-800 mb-2">
        {title || 'Halaman'}
      </h1>
      <p className="text-sm text-gray-500 mb-6">
        Halaman ini sedang dalam pengembangan.
      </p>
      <div className="px-4 py-2 bg-gray-100 rounded-lg">
        <span className="text-sm text-gray-400">Segera hadir</span>
      </div>
    </div>
  );
}

export default PlaceholderPage;
