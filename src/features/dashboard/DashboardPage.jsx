import { useAuth } from '@/contexts/AuthContext';
import { PlaceholderPage } from '@/features/placeholder/PlaceholderPage';

/**
 * Dashboard page placeholder
 * Akan diimplementasi lengkap nanti dengan data dari backend
 */
export function DashboardPage() {
  const { user } = useAuth();

  return (
    <PlaceholderPage title={`Dashboard - ${user?.nama || 'User'}`} />
  );
}

export default DashboardPage;
