import { useAuth } from '@/contexts/AuthContext';
import PesananPage from './PesananPage';

export default function MarketplacePages() {
  const { user } = useAuth();
  return <PesananPage role={user?.role} />;
}
