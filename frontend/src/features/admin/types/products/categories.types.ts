export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isVisible: boolean;
  version: number;
}

export interface CategoryRow extends AdminCategory {
  productCount: number;
  sortOrder: number;
}

export interface AdminCategoryPage {
  items: CategoryRow[];
  pagination: { page: number; limit: number; total: number };
}

export interface CategoryInput {
  sortOrder: number;
  name: string;
  slug: string;
  parentId: string | null;
  isVisible: boolean;
}
