export const STOCK_EVENTS = {
  CHANGED: 'stock.changed',
  CONSULTAR: 'stock:consultar',
  RESPUESTA: 'stock:respuesta',
  BAJO: 'stock:bajo',
} as const;

export interface StockChangedEvent {
  productoId: number;
  nombre: string;
  stock: number;
}
