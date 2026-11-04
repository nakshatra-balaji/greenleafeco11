import { AdminHome } from '@/components/admin-home';
import { CommunityHome } from '@/components/community-home';
import { FarmDashboard } from '@/components/farm-dashboard';
import { ReviewerHome } from '@/components/reviewer-home';
import { useAuth } from '@/hooks/use-auth';

// Each role's home, chosen by the role stored on the server-side profile.
// Routing is for convenience; database rules protect each role's data.
export default function HomeScreen() {
  const { profile } = useAuth();

  switch (profile?.role) {
    case 'farm':
      return <FarmDashboard />;
    case 'community_member':
      return <CommunityHome />;
    case 'reviewer':
      return <ReviewerHome />;
    case 'admin':
      return <AdminHome />;
    default:
      // The routing rules open Home only once the profile has loaded.
      return null;
  }
}
