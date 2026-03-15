import { useState, useEffect, type FormEvent } from 'react';
import type { Sessao } from '../models/Sessao';
import type { Filme } from '../models/Filme';
import type { Sala } from '../models/Sala';
import { sessaoSchema } from '../models/Sessao';
import { sessoesService } from '../services/sessoesService';
import { pedidosService } from '../services/pedidosService';
import { SessaoForm } from './SessaoForm';
import { SessoesTable } from './SessoesTable';
import { ConfirmacaoExclusaoModal } from './ModalConfirmacaoExclusao';
import { Alert } from './Alert';
import { useModal } from '../hooks/useModal';
import { useAlert } from '../hooks/useAlert';

interface ModalGerenciarSessoesProps {
  isOpen: boolean;
  onClose: () => void;
  filmeId?: string;
  filmes: Filme[];
  salas: Sala[];
  onSessoesUpdate: () => void;
}

export function ModalGerenciarSessoes({
  isOpen,
  onClose,
  filmeId: filmeIdProp,
  filmes,
  salas,
  onSessoesUpdate,
}: ModalGerenciarSessoesProps) {
  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [editandoId, setEditandoId] = useState<number | string | null>(null);
  const [filmeId, setFilmeId] = useState('');
  const [salaId, setSalaId] = useState('');
  const [horario, setHorario] = useState('');
  const [valorIngresso, setValorIngresso] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const modalExclusao = useModal();
  const alert = useAlert();

  useEffect(() => {
    if (isOpen) {
      carregarSessoes();
      if (filmeIdProp) {
        setFilmeId(filmeIdProp);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, filmeIdProp]);

  const carregarSessoes = async () => {
    try {
      setLoading(true);
      const data = await sessoesService.getAll();
      const sessoesOrdenadas = data.sort((a, b) => 
        new Date(a.horario).getTime() - new Date(b.horario).getTime()
      );
      setSessoes(sessoesOrdenadas);
    } catch (err) {
      console.error('Erro ao carregar sessões:', err);
      alert.showError('Erro ao carregar sessões.');
    } finally {
      setLoading(false);
    }
  };

  const verificarIngressosVendidos = async (sessaoId: number | string): Promise<boolean> => {
    try {
      const pedidos = await pedidosService.getAll();
      const sessaoIdStr = String(sessaoId);
      
      // Verifica se existe algum pedido com ingressos para esta sessão
      return pedidos.some((pedido) => {
        const pedidoSessaoId = String(pedido.sessaoId);
        
        // Verifica se o pedido é desta sessão e tem ingressos
        const isMesmaSessao = pedidoSessaoId === sessaoIdStr;
        const temIngressos = pedido.ingressos && pedido.ingressos.length > 0;
        
        return isMesmaSessao && temIngressos;
      });
    } catch (err) {
      console.error('Erro ao verificar ingressos:', err);
      return false;
    }
  };

  const verificarConflitoDeSala = (
    salaId: string,
    horarioNova: string,
    filmeIdNova: string,
    sessaoIdExcluir?: number | string
  ): string | null => {
    // Buscar duração do filme novo
    const filmeNovo = filmes.find(f => String(f.id) === filmeIdNova);
    const duracaoFilmeNovo = filmeNovo?.duracao || 0; // em minutos
    
    const agora = new Date();
    const dataNova = new Date(horarioNova);
    const fimSessaoNova = new Date(dataNova.getTime() + (duracaoFilmeNovo + 5) * 60 * 1000); // Duração do filme + 5 min

    for (const sessao of sessoes) {
      // Ignorar a sessão que está sendo editada
      if (sessaoIdExcluir && sessao.id == sessaoIdExcluir) {
        continue;
      }

      // Buscar duração do filme existente
      const filmeExistente = filmes.find(f => String(f.id) === String(sessao.filmeId));
      const duracaoFilmeExistente = filmeExistente?.duracao || 0;

      // Ignorar sessões que já terminaram
      const dataSessao = new Date(sessao.horario);
      const fimSessao = new Date(dataSessao.getTime() + (duracaoFilmeExistente + 5) * 60 * 1000);
      if (fimSessao < agora) {
        continue;
      }

      // Verificar se é na mesma sala
      if (String(sessao.salaId) === salaId) {
        // Verificar sobreposição de horários
        // Existe conflito se: início da nova < fim da existente E fim da nova > início da existente
        if (dataNova < fimSessao && fimSessaoNova > dataSessao) {
          const horarioSessaoExistente = new Date(sessao.horario).toLocaleString('pt-BR', {
            dateStyle: 'short',
            timeStyle: 'short',
          });
          return `Conflito de horário! Esta sala já tem uma sessão agendada para ${horarioSessaoExistente}.`;
        }
      }
    }

    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});

    const formData = {
      horario: horario || undefined,
      filmeId: filmeId || undefined,
      salaId: salaId || undefined,
      valorIngresso: valorIngresso ? parseFloat(valorIngresso) : undefined,
    };

    const result = sessaoSchema.safeParse(formData);

    if (!result.success) {
      const newErrors: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          newErrors[issue.path[0].toString()] = issue.message;
        }
      });
      setErrors(newErrors);
      return;
    }

    // Verificar conflito de sala apenas se não estiver editando ou se a sala foi alterada
    const salaIdEditandoAnterior = editandoId ? sessoes.find(s => s.id == editandoId)?.salaId : null;
    if (!editandoId || String(salaIdEditandoAnterior) !== result.data.salaId) {
      const erroConflito = verificarConflitoDeSala(result.data.salaId, result.data.horario, result.data.filmeId, editandoId || undefined);
      if (erroConflito) {
        setErrors({ salaId: erroConflito });
        return;
      }
    }

    try {
      setLoading(true);
      const sessaoData = {
        horario: result.data.horario,
        filmeId: result.data.filmeId,
        salaId: result.data.salaId,
        valorIngresso: result.data.valorIngresso,
      };

      if (editandoId) {
        await sessoesService.update(editandoId, sessaoData);
        alert.showSuccess('Sessão atualizada com sucesso!', { title: 'Sucesso' });
      } else {
        await sessoesService.create(sessaoData);
        alert.showSuccess('Sessão agendada com sucesso!', { title: 'Sucesso' });
      }

      limparFormulario();
      await carregarSessoes();
      onSessoesUpdate();
    } catch (err) {
      console.error('Erro ao salvar sessão:', err);
      alert.showError('Erro ao salvar sessão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const editarSessao = async (id: number | string) => {
    const sessao = sessoes.find((s) => s.id == id);
    if (!sessao) return;

    const temIngressos = await verificarIngressosVendidos(id);
    if (temIngressos) {
      alert.showError('Não é possível editar esta sessão pois já existem ingressos vendidos.', { 
        title: 'Operação não permitida',
        autoClose: 7000 
      });
      return;
    }

    setEditandoId(id);
    setFilmeId(String(sessao.filmeId));
    setSalaId(String(sessao.salaId));
    setHorario(sessao.horario.slice(0, 16));
    setValorIngresso(String(sessao.valorIngresso));
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    limparFormulario();
  };

  const limparFormulario = () => {
    if (!filmeIdProp) {
      setFilmeId('');
    }
    setSalaId('');
    setHorario('');
    setValorIngresso('');
    setErrors({});
    setEditandoId(null);
  };

  const confirmarExclusao = async (id: number | string) => {
    const temIngressos = await verificarIngressosVendidos(id);
    if (temIngressos) {
      alert.showError('Não é possível excluir esta sessão pois já existem ingressos vendidos.', { 
        title: 'Operação não permitida',
        autoClose: 7000 
      });
      return;
    }
    modalExclusao.openModal(id);
  };

  const excluirSessao = async () => {
    const sessaoId = modalExclusao.data;
    if (!sessaoId) return;

    try {
      setLoading(true);
      await sessoesService.delete(sessaoId);
      alert.showSuccess('Sessão excluída com sucesso!', { title: 'Sucesso' });

      if (editandoId === sessaoId) {
        cancelarEdicao();
      }

      await carregarSessoes();
      onSessoesUpdate();
    } catch (err) {
      console.error('Erro ao excluir sessão:', err);
      alert.showError('Erro ao excluir sessão. Tente novamente.');
    } finally {
      setLoading(false);
      modalExclusao.closeModal();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
        <div className="modal-dialog modal-xl modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                <i className="bi bi-calendar-event me-2"></i>
                Gerenciar Sessões
              </h5>
              <button
                type="button"
                className="btn-close"
                onClick={onClose}
                disabled={loading}
              ></button>
            </div>
            <div className="modal-body">
              {alert.alerts.map((alertItem) => (
                <Alert
                  key={alertItem.id}
                  id={alertItem.id}
                  type={alertItem.type}
                  title={alertItem.title}
                  message={alertItem.message}
                  dismissible={alertItem.dismissible}
                  autoClose={alertItem.autoClose}
                  onClose={alert.removerAlerta}
                />
              ))}

              <SessaoForm
                filmeId={filmeId}
                salaId={salaId}
                horario={horario}
                valorIngresso={valorIngresso}
                errors={errors}
                loading={loading}
                editandoId={editandoId}
                filmes={filmes}
                salas={salas}
                onFilmeIdChange={setFilmeId}
                onSalaIdChange={setSalaId}
                onHorarioChange={setHorario}
                onValorIngressoChange={setValorIngresso}
                onSubmit={handleSubmit}
                onCancelar={cancelarEdicao}
              />

              <div className="mt-4">
                <SessoesTable
                  sessoes={sessoes}
                  filmes={filmes}
                  salas={salas}
                  loading={loading}
                  editandoId={editandoId}
                  onEdit={editarSessao}
                  onDelete={confirmarExclusao}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmacaoExclusaoModal
        isOpen={modalExclusao.isOpen}
        isLoading={loading}
        onCancel={modalExclusao.closeModal}
        onConfirm={excluirSessao}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja excluir esta sessão?"
        confirmButtonText="Excluir"
        cancelButtonText="Cancelar"
      />
    </>
  );
}
