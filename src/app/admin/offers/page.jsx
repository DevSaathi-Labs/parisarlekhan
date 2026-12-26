import { AdminOffersDashboard } from '@/components/offers/admin/admin-offers-dashboard.jsx';

export const metadata = {
  title: {
    absolute: 'Studo Admin — DevSaathi Labs',
  },
  description:
    'Administrative verification workflow and review console for Studo by DevSaathi Labs.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminOffersPage() {
  return <AdminOffersDashboard />;
}
