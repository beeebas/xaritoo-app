export type Zone = {
  id: number; countryId: number; name: string; city: string; polygon: [number, number][];
  deliveryBaseFee: number; deliveryBaseKm: number; deliveryPerKmFee: number; maxDeliveryKm: number;
  riderShareBp: number; codLimit: number; active: boolean;
};
export type Item = {
  id: number; storeId: number; categoryId: number | null; name: string; description: string | null; imageUrl: string | null; images?: string[];
  price: number; discountPrice: number | null; variations: { name: string; price: number }[]; addons: { name: string; price: number }[];
  stock: number | null; isVeg: boolean | null; available: boolean;
  details?: { brand?: string; unit?: string; origin?: string; highlights?: string[]; specs?: { label: string; value: string }[]; rx?: boolean; minQty?: number; durationMin?: number };
};
export type StoreCard = {
  id: number; name: string; address: string; logoUrl: string | null; coverUrl: string | null; isOpen: boolean; minOrder: number;
  prepMinutes: number; packagingFee: number; distanceKm: number; deliveryFee: number | null; etaMinutes: number | null; rating: number | null; moduleId: number; isDemo?: boolean; sponsored?: boolean;
};
