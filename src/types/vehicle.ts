export type VehicleStatus = 'em_preparacao' | 'disponivel' | 'vendido';

export type ExpenseCategory =
  | 'mecanica'
  | 'funilaria'
  | 'estetica'
  | 'documentacao'
  | 'pneus_pecas'
  | 'outros';

export type PaymentMethod =
  | 'pix_ted'
  | 'financiamento'
  | 'troca_mais_volta'
  | 'cartao_entrada';

export interface SaleRecord {
  salePrice: number;
  saleDate: string; // YYYY-MM-DD
  buyerName: string;
  salesperson: string;
  paymentMethod: PaymentMethod;
}

export interface VehicleExpense {
  id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
}

export interface Vehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  yearFab: number;
  yearModel: number;
  color: string;
  mileage: number;
  entryDate: string;
  status: VehicleStatus;
  purchaseCost: number;
  expenses: VehicleExpense[];
  minProfit: number;
  idealProfit: number;
  fipePrice?: number;
  imageUrl?: string;
  sale?: SaleRecord;
}

export interface VehiclePricingSummary {
  expensesTotal: number;
  totalInvested: number;
  minPrice: number;
  suggestedPrice: number;
  negotiationMargin: number;
}

export interface InventoryKPIs {
  activeCount: number;
  totalCount: number;
  availableCount: number;
  prepCount: number;
  soldCount: number;
  totalCapitalInvested: number;
  estimatedIdealProfit: number;
  estimatedMinProfit: number;
}

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  em_preparacao: 'Em Preparação',
  disponivel: 'Disponível para Venda',
  vendido: 'Vendido',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  mecanica: 'Mecânica',
  funilaria: 'Funilaria / Pintura',
  estetica: 'Estética / Lavagem',
  documentacao: 'Documentação / IPVA / Multas',
  pneus_pecas: 'Pneus / Peças',
  outros: 'Outros',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix_ted: 'À Vista (PIX / TED)',
  financiamento: 'Financiamento Bancário',
  troca_mais_volta: 'Troca + Volta',
  cartao_entrada: 'Entrada + Cartão',
};
