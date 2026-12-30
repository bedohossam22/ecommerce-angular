export interface OrderItem {
  productId: string;
  brand: string;
  title: string;
  imageUrl: string;
  category: 'Women' | 'Men';
  department: string;
  color: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  status: 'placed' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  items: OrderItem[];
  subtotal: number;
  createdAt: string;
}

export interface OrderRequestItem {
  productId: string;
  quantity: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
}
