// A farm's address and contact details (api.md §6.25), for a member signed up
// there or picking up a redemption. TODO(design): no frame shows these; a
// section in the detail pages' style. Presentation only: the route opens the
// links.

import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { CommunityCard, CommunitySection, CommunityTextLink } from '@/components/community-ui';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import type { FarmVisitDetails } from '@/services/farm-discovery-service';
import { directionsUrl, emailUrl, phoneUrl, visitAddressLines } from '@/utils/farm-visit';

export interface FarmVisitCardProps {
  title: string;
  visit: FarmVisitDetails;
  /** Opens a maps, phone, or email link, and rejects when the device can't. Undefined shows the details without links. */
  onOpenLink?: (url: string) => Promise<unknown>;
}

export function FarmVisitCard({ title, visit, onOpenLink }: FarmVisitCardProps) {
  const [failed, setFailed] = useState(false);
  const lines = visitAddressLines(visit);
  const directions = onOpenLink ? directionsUrl(visit, Platform.OS) : null;
  const call = onOpenLink && visit.contactPhone ? phoneUrl(visit.contactPhone) : null;

  function open(url: string) {
    if (!onOpenLink) return;
    setFailed(false);
    onOpenLink(url).catch(() => setFailed(true));
  }

  return (
    <CommunitySection small title={title}>
      <CommunityCard style={styles.card}>
        {lines.length > 0 && (
          <View accessible accessibilityLabel={`Address: ${lines.join(', ')}`}>
            {lines.map((line, index) => (
              <Text key={index} style={[CommunityType.body, styles.forest]}>
                {line}
              </Text>
            ))}
          </View>
        )}
        {directions && <CommunityTextLink label="Get directions" onPress={() => open(directions)} />}
        {visit.contactPerson && <Text style={[CommunityType.body, styles.forest]}>Contact: {visit.contactPerson}</Text>}
        {visit.contactPhone &&
          (call ? (
            <CommunityTextLink label={`Call ${visit.contactPhone}`} onPress={() => open(call)} />
          ) : (
            <Text style={[CommunityType.body, styles.forest]}>Phone: {visit.contactPhone}</Text>
          ))}
        {visit.contactEmail &&
          (onOpenLink ? (
            <CommunityTextLink label={`Email ${visit.contactEmail}`} onPress={() => open(emailUrl(visit.contactEmail ?? ''))} />
          ) : (
            <Text style={[CommunityType.body, styles.forest]}>Email: {visit.contactEmail}</Text>
          ))}
        {failed && (
          <Text accessibilityRole="alert" style={[CommunityType.caption, styles.muted]}>
            That couldn’t be opened on this device. The details are above.
          </Text>
        )}
      </CommunityCard>
    </CommunitySection>
  );
}

const styles = StyleSheet.create({
  card: { gap: CommunityLayout.listGap },
  forest: { color: CommunityColors.forest },
  muted: { color: CommunityColors.darkGray },
});
