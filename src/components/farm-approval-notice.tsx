import { Text } from 'react-native';
import { ui } from '@/components/farm-dashboard-ui';

// TODO(design): approval messaging uses the existing muted text style.
export function ApprovalNotice() {
  return <Text style={ui.muted}>You can start and submit evidence once an administrator approves your farm. Existing drafts remain available.</Text>;
}
