import { z } from 'zod';
import type { Ingresso } from './Ingresso';

export interface ComboPedido {
  nome: string;
  quantidade: number;
  valorUnitario: number;
}

export interface Pedido {
  id: number | string;
  qInteira: number;
  qMeia: number;
  valorTotal: number;
  combos: ComboPedido[];
  sessaoId: string;
  filmeId: string;
  dataPedido: string;
  ingressos: Omit<Ingresso, 'id'>[];
}

export type PedidoInput = Omit<Pedido, 'id'>;

export const pedidoSchema = z.object({
  qInteira: z.number().min(0).default(0),
  qMeia: z.number().min(0).default(0),
  valorTotal: z.number().min(0).default(0),
  combos: z.array(z.any()).default([]),
  sessaoId: z.string(),
  filmeId: z.string(),
  dataPedido: z.string(),
  ingressos: z.array(z.any()),
});

export type PedidoFormData = z.infer<typeof pedidoSchema>;
