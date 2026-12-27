export interface Filters {
  colors: { id: string; name: string; hex: string | null }[];
  sizes: { code: string; label: string }[];
  maxPrice: number;
}
