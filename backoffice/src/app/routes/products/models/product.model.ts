export interface Product {
  id: string;
  name: string;
  sku: string;
  subCategoryId: string;
  imageUrl: string;
  description: string;
  unitPrice: number;
  quantity: number;
  isBestSeller: boolean;
}

export type CreateProduct = Omit<Product, 'sku' | 'subCategory' | 'imageUrl' | 'id' | 'quantity'> &
  { initialQty: number };

export type UpdateProduct = Omit<Product, 'sku' | 'quantity'>
