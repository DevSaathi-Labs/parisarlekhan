import { buildPageMetadata } from '@/config/site.js';
import { OffersHomeClient } from '@/components/offers/offers-home-client.jsx';

export const metadata = {
  ...buildPageMetadata({
    title: 'Studo — Student benefits, all in one place. | DevSaathi Labs',
    description:
      'Discover student offers, understand eligibility and conditions, and claim benefits directly from official provider websites.',
    path: '/offers',
  }),
  title: {
    absolute: 'Studo — Student benefits, all in one place. | DevSaathi Labs',
  },
};

export default function StudentOffersHomePage() {
  return <OffersHomeClient />;
}
