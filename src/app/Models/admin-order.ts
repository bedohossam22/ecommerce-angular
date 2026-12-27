import { Order } from './order';

export interface AdminOrder extends Order {
  customerName: string;
  customerEmail: string;
}
