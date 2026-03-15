import axios from 'axios';
import type { Pedido } from '../models/Pedido';

const API_URL = 'http://localhost:3000/pedidos';

export const pedidosService = {
  async getAll(): Promise<Pedido[]> {
    const response = await axios.get<Pedido[]>(API_URL);
    return response.data;
  },

  async getById(id: number | string): Promise<Pedido> {
    const response = await axios.get<Pedido>(`${API_URL}/${id}`);
    return response.data;
  },

  async create(pedido: Omit<Pedido, 'id'>): Promise<Pedido> {
    const response = await axios.post<Pedido>(API_URL, pedido);
    return response.data;
  },

  async delete(id: number | string): Promise<void> {
    await axios.delete(`${API_URL}/${id}`);
  },
};
