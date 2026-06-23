export type MenuItem = {
  id: string;
  concessionId: string;
  category: string;
  name: string;
  description: string | null;
  priceUsd: number | null;
  priceDisplay: string | null;
  isAvailable: boolean;
};

export type MenuCategoryGroup = {
  category: string;
  items: MenuItem[];
};
