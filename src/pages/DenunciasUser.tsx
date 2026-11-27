
import { useState, useEffect, useRef } from "react";
import styled, { keyframes } from "styled-components";
import {
  FiUsers,
  FiCheckCircle,
  FiFileText,
  FiSearch,
  FiMonitor,
  FiChevronRight,
} from "react-icons/fi";
import { DashboardLayout } from "../components/DashboardLayout";
import { ModalLocalizacaoDenuncia } from "../components/ModalLocalizacaoDenuncia";
import { api } from "../../service/api";

const intervaloPadrao = 10_000;
const tempoIndicadorAposResposta = 3_000;
const intervaloConfigurado = import.meta.env.VITE_DENUNCIAS_REFRESH_INTERVAL_MS;
const intervaloInformado = Number(intervaloConfigurado);
const intervaloAtualizacao =
  intervaloConfigurado === undefined || intervaloConfigurado === ""
    ? intervaloPadrao
    : Number.isInteger(intervaloInformado) && intervaloInformado > 0 && intervaloInformado <= 2_147_483_647
      ? intervaloInformado
      : intervaloPadrao;

if (intervaloConfigurado && intervaloAtualizacao === intervaloPadrao && intervaloInformado !== intervaloPadrao) {
  console.warn("VITE_DENUNCIAS_REFRESH_INTERVAL_MS inválido; usando 10000 ms.");
}

export type StatusDenuncia =
  | "ABERTA"
  | "EM_ANDAMENTO"
  | "FECHADA";

export interface Endereco {
  estado: string;
  bairro: string;
  rua: string;
  cep: string;
  numero: string;
  enderecoFormatado: string;
  latitude: number | null;
  longitude: number | null;
}

export interface Denuncia {
  id: number;
  nomeUsuario: string;
  email: string;
  endereco: Endereco | null;
  contato: string;
  status: StatusDenuncia;
  descricao: string;
  dataDenuncia: string;
  dataDenunciaFormatada: string;
  horaDenuncia: string;
  atualizadoEm: string;
}

export interface PaginaDenuncias {
  content: Denuncia[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

// LISTAR DENÚNCIAS
export async function listarDenuncias(
  pagina = 0,
  tamanho = 10,
  signal?: AbortSignal
): Promise<PaginaDenuncias> {
  const response = await api.get("/denuncias/admin/todas", {
    signal,
    params: {
      pagina,
      tamanho,
    },
  });

  return response.data;
}

// ATUALIZAR STATUS
export async function atualizarStatusDenuncia(
  id: number,
  status: StatusDenuncia
): Promise<Denuncia> {
  const response = await api.put(`/denuncias/${id}/status`, {
    status,
  });

  return response.data;
}


export function DenunciasUser() {

  const [denuncias, setDenuncias] = useState<Denuncia[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("TODOS");

  const [pagina, setPagina] = useState(0);
  const [denunciaAberta, setDenunciaAberta] = useState<number | null>(null);
  const [totalPaginas, setTotalPaginas] = useState(0);
  const [totalDenuncias, setTotalDenuncias] = useState(0);

  const [loading, setLoading] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");
  const versaoStatus = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let emAndamento = false;
    let timerIndicador: number | undefined;

    async function carregarDenuncias(inicial: boolean) {
      if (emAndamento) return;
      emAndamento = true;
      const versaoAoIniciar = versaoStatus.current;
      window.clearTimeout(timerIndicador);
      if (inicial) {
        setLoading(true);
        setAtualizando(false);
      } else {
        setAtualizando(true);
      }

      try {
        const resposta = await listarDenuncias(pagina, 10, controller.signal);
        if (controller.signal.aborted) return;
        if (versaoAoIniciar === versaoStatus.current) {
          setDenuncias(resposta.content);
          setTotalPaginas(resposta.totalPages);
          setTotalDenuncias(resposta.totalElements);
        }
        setErro("");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Erro ao buscar denúncias:", error);
        setErro(inicial
          ? "Não foi possível carregar as denúncias."
          : "Não foi possível atualizar as denúncias.");
      } finally {
        emAndamento = false;
        if (!controller.signal.aborted) {
          setLoading(false);
          if (!inicial) {
            timerIndicador = window.setTimeout(
              () => setAtualizando(false),
              tempoIndicadorAposResposta
            );
          }
        }
      }
    }

    void carregarDenuncias(true);
    const timer = window.setInterval(() => {
      void carregarDenuncias(false);
    }, intervaloAtualizacao);

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(timerIndicador);
      controller.abort();
    };
  }, [pagina]);

  // Atualiza o status de uma denúncia
  async function alterarStatus(
    id: number,
    novoStatus: StatusDenuncia
  ) {
    try {
      const denunciaAtualizada = await atualizarStatusDenuncia(
        id,
        novoStatus
      );

      versaoStatus.current += 1;
      setDenuncias((anteriores) =>
        anteriores.map((denuncia) =>
          denuncia.id === id ? denunciaAtualizada : denuncia
        )
      );

    } catch (error) {
      console.error("Erro ao atualizar status:", error);
      alert("Não foi possível atualizar o status.");
    }
  }

  // Pesquisa e filtros
  const denunciasFiltradas = denuncias.filter((denuncia) => {
    const correspondePesquisa =
      denuncia.nomeUsuario.toLowerCase().includes(search.toLowerCase()) ||
      denuncia.email.toLowerCase().includes(search.toLowerCase()) ||
      (denuncia.endereco?.enderecoFormatado ?? "").toLowerCase().includes(search.toLowerCase());

    const correspondeStatus =
      statusFilter === "TODOS" ||
      denuncia.status === statusFilter;

    return correspondePesquisa && correspondeStatus;
  });

  // Indicadores da página atual
  const abertas = denuncias.filter(
    (d) => d.status === "ABERTA"
  ).length;

  const emAndamento = denuncias.filter(
    (d) => d.status === "EM_ANDAMENTO"
  ).length;
 

  return (
    <DashboardLayout>
      <PageContainer>
        <PageHeader>
          <h1>Dashboard</h1>
        </PageHeader>

        {/* Indicadores */}
        <StatsContainer>
          <StatCard>
            <StatIcon $color="#d5f5f2">
              <FiUsers />
            </StatIcon>

            <StatInfo>
              {/* <span>Denúncias abertas</span>
              <strong>25</strong> */}
              <span>Denúncias abertas</span>
              <strong>{abertas}</strong> 
            </StatInfo>
          </StatCard>

          <StatCard>
            <StatIcon $color="#d5f5f2">
              <FiCheckCircle />
            </StatIcon>

            <StatInfo>
              <span>Em andamento</span>
              <strong>{emAndamento}</strong>
            </StatInfo>
          </StatCard>

          <StatCard>
            <StatIcon $color="#d5f5f2">
              <FiMonitor />
            </StatIcon>

            <StatInfo>
              {/* <span>Total de denúncias</span>
              <strong>367</strong> */}
              <span>Total de denúncias</span>
              <strong>{totalDenuncias}</strong> 
            </StatInfo>
          </StatCard>
        </StatsContainer>

        {loading && <p>Carregando denúncias...</p>}
        {erro && <p>{erro}</p>}
        {!loading && !erro && (
          <TableWrapper>
            {/* Sua tabela atual */}
          </TableWrapper>
        )}

        {/* Tabela */}
        <TableCard>
          <TableHeader>
            <h2>Todas as denúncias</h2>

            {atualizando && (
              <IndicadorAtualizacao role="status">
                <Spinner aria-hidden="true" />
                Atualizando...
              </IndicadorAtualizacao>
            )}

            <Filters>
              <SearchContainer>
                <FiSearch />

                <input
                  type="text"
                  placeholder="Pesquisar..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </SearchContainer>

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="TODOS">Todos</option>
                <option value="ABERTA">Aberta</option>
                <option value="FECHADA">Fechada</option>
              </Select>
            </Filters>
          </TableHeader>

          <TableWrapper>
            <Table>
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Endereço</th>
                  <th>Contato</th>
                  <th>Email</th>
                  {/* <th>Auxílio</th> */}
                  <th>Data</th>
                  <th>Hora</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {denunciasFiltradas.map((denuncia) => (
                  <LinhaDenuncia
                    key={denuncia.id}
                    onClick={(event) => {
                      event.currentTarget.querySelector("button")?.focus();
                      setDenunciaAberta(denuncia.id);
                    }}
                  >
                    <td>
                      <BotaoLocalizacao
                        type="button"
                        aria-haspopup="dialog"
                        aria-label={`Abrir localização da denúncia de ${denuncia.nomeUsuario}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setDenunciaAberta(denuncia.id);
                        }}
                      >
                        <FiChevronRight />
                        {denuncia.nomeUsuario}
                      </BotaoLocalizacao>
                    </td>
                    <td>{denuncia.endereco?.enderecoFormatado || "Não informado"}</td>
                    <td>{denuncia.contato || "Não informado"}</td>
                    <td>{denuncia.email}</td>
                    <td>{denuncia.dataDenunciaFormatada || "Não informado"}</td>
                    <td>{denuncia.horaDenuncia || "Não informado"}</td>

                    <td>
                      <StatusSelect
                        value={denuncia.status}
                        onClick={(event) => event.stopPropagation()}
                        onChange={(e) =>
                          alterarStatus(
                            denuncia.id,
                            e.target.value as StatusDenuncia
                          )
                        }
                      >
                        <option value="ABERTA">Aberta</option>
                        <option value="EM_ANDAMENTO">Em andamento</option>
                        <option value="FECHADA">Fechada</option>
                      </StatusSelect>
                    </td>
                  </LinhaDenuncia>
                ))}

                {denunciasFiltradas.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <EmptyMessage>
                        Nenhuma denúncia encontrada.
                      </EmptyMessage>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </TableWrapper>

          <TableFooter>
           

            <span>
              Mostrando {denunciasFiltradas.length} de{" "}
              {totalDenuncias} denúncias
            </span>

            

            <Pagination>
              <PageButton
                disabled={pagina === 0}
                onClick={() => {
                  setDenunciaAberta(null);
                  setPagina((p) => p - 1);
                }}
              >
                {"<"}
              </PageButton>

              <span>
                Página {pagina + 1} de {totalPaginas}
              </span>

              <PageButton
                disabled={pagina + 1 >= totalPaginas}
                onClick={() => {
                  setDenunciaAberta(null);
                  setPagina((p) => p + 1);
                }}
              >
                {">"}
              </PageButton>
            </Pagination>
          </TableFooter>
        </TableCard>
        {denuncias.filter((denuncia) => denuncia.id === denunciaAberta).map((denuncia) => (
          <ModalLocalizacaoDenuncia
            key={denuncia.id}
            denuncia={denuncia}
            fechar={() => setDenunciaAberta(null)}
          />
        ))}
      </PageContainer>
    </DashboardLayout>
  );
}

// ESTILIZAÇÃO

const PageContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const PageHeader = styled.div`
  h1 {
    font-size: 1.4rem;
    color: #222;
  }
`;

const StatsContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const StatCard = styled.div`
  background: white;
  border-radius: 14px;
  padding: 20px 24px;

  display: flex;
  align-items: center;
  gap: 16px;

  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
`;

const StatIcon = styled.div<{ $color: string }>`
  width: 48px;
  height: 48px;
  border-radius: 50%;

  background: ${({ $color }) => $color};
  color: #68bcb5;

  display: flex;
  align-items: center;
  justify-content: center;

  font-size: 1.3rem;
  flex-shrink: 0;
`;

const StatInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;

  span {
    font-size: 0.75rem;
    color: #999;
  }

  strong {
    font-size: 1.25rem;
    color: #333;
  }
`;

const StatusSelect = styled.select`
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #ddd;
  background: white;
  color: #555;
  font-size: 0.7rem;
  cursor: pointer;

  &:focus {
    outline: none;
    border-color: #b68ab0;
  }
`;

const TableCard = styled.div`
  background: white;
  border-radius: 16px;
  padding: 22px;

  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
`;

const TableHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;

  h2 {
    font-size: 0.95rem;
    color: #333;
  }

  @media (max-width: 700px) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

const IndicadorAtualizacao = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #777;
  font-size: 0.75rem;
`;

const girar = keyframes`
  to { transform: rotate(360deg); }
`;

const Spinner = styled.span`
  width: 14px;
  height: 14px;
  border: 2px solid #e5e5e5;
  border-top-color: #b68ab0;
  border-radius: 50%;
  animation: ${girar} 0.8s linear infinite;
`;

const Filters = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 500px) {
    width: 100%;
    flex-direction: column;
  }
`;

const SearchContainer = styled.div`
  height: 36px;
  width: 180px;

  display: flex;
  align-items: center;
  gap: 8px;

  padding: 0 10px;
  border: 1px solid #e5e5e5;
  border-radius: 8px;

  color: #999;

  input {
    width: 100%;
    border: none;
    outline: none;
    font-size: 0.75rem;
    color: #333;
  }

  @media (max-width: 500px) {
    width: 100%;
  }
`;

const Select = styled.select`
  height: 36px;
  padding: 0 12px;

  border: 1px solid #e5e5e5;
  border-radius: 8px;

  background: white;
  color: #777;
  font-size: 0.75rem;

  cursor: pointer;
`;

const TableWrapper = styled.div`
  width: 100%;
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  min-width: 750px;
  border-collapse: collapse;

  th {
    text-align: left;
    font-size: 0.68rem;
    font-weight: 500;
    color: #aaa;

    padding: 16px 10px;
    border-bottom: 1px solid #eee;
  }

  td {
    padding: 17px 10px;
    border-bottom: 1px solid #f0f0f0;

    font-size: 0.7rem;
    color: #444;
    white-space: nowrap;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }
`;

const LinhaDenuncia = styled.tr`
  cursor: pointer;

  &:hover {
    background: #f9f6f9;
  }
`;

const BotaoLocalizacao = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 0;
  padding: 0;
  background: none;
  color: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid #b68ab0;
    outline-offset: 3px;
  }
`;

const StatusBadge = styled.span<{ $status: StatusDenuncia }>`
  display: inline-block;

  padding: 5px 12px;
  border-radius: 4px;

  font-size: 0.65rem;
  font-weight: 600;

  color: ${({ $status }) =>
    $status === "ABERTA" ? "#e03131" : "#008f72"};

  background: ${({ $status }) =>
    $status === "ABERTA" ? "#ffe5e5" : "#d5f5ec"};

  border: 1px solid
    ${({ $status }) =>
      $status === "ABERTA" ? "#ff9999" : "#8bdac6"};
`;

const EmptyMessage = styled.div`
  padding: 30px;
  text-align: center;
  color: #999;
`;

const TableFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;

  margin-top: 20px;

  span {
    color: #aaa;
    font-size: 0.68rem;
  }

  @media (max-width: 650px) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

const Pagination = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const PageButton = styled.button<{ $active?: boolean }>`
  width: 32px;
  height: 32px;

  border: none;
  border-radius: 5px;

  background: ${({ $active }) =>
    $active ? "#b68ab0" : "#f5f5f5"};

  color: ${({ $active }) =>
    $active ? "white" : "#777"};

  font-size: 0.7rem;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;
