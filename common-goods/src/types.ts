export interface Product {
  id: string;
  name: string;
  category: string;
  price_cents: number;
  description: string;
  tag: string;
  image_url: string;
  alt_text: string;
  featured: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderResponse {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  shipping_address: string;
  subtotal_cents: number;
  status: string;
  created_at: string;
  items: Array<{
    product_id: string;
    product_name: string;
    unit_price_cents: number;
    quantity: number;
  }>;
}
