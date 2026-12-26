export interface Customer {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}
