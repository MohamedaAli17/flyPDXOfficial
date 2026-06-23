export type ConcessionItem = {
  id: string;
  name: string;
  categoryLabel: string;
  tag: string;
  tagColor: string;
  category: string;
  tags: string[];
  preSecurity: boolean;
  postSecurity: boolean;
  locationDetail?: string | null;
  status?: string | null;
  sourceUrl?: string | null;
  website?: string | null;
  hasMenu: boolean;
  imageUrl?: string | null;
};
