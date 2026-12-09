"use client";

import { StoreDetail } from "@/app/admin/stores/[storeId]/StoreDetailPage";
import AuthGuard from "@/components/AuthGuard";

export default function RosterPage({ params }: { params: { qr_token: string } }) {
  return (
    <AuthGuard qrToken={params.qr_token}>
      {(me) => {
        const store = me.stores.find((entry) => entry.qr_token === params.qr_token);
        return store ? (
          <StoreDetail storeId={store.id} managerView={{ qrToken: params.qr_token, stores: me.stores }} />
        ) : null;
      }}
    </AuthGuard>
  );
}
