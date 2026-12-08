import { useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";
import {
  FiAlertTriangle,
  FiDownload,
  FiMic,
  FiPlay,
  FiRefreshCw,
} from "react-icons/fi";
import { toast } from "react-toastify";
import { baixarAudio, listarAudiosDenuncia, reprocessarAudio } from "../../service/api";

const intervaloPadrao = 5_000;
const intervaloConfigurado = import.meta.env.VITE_AUDIOS_REFRESH_INTERVAL_MS;
const intervaloInformado = Number(intervaloConfigurado);
const intervaloAtualizacao =
  intervaloConfigurado === undefined || intervaloConfigurado === ""
    ? intervaloPadrao
    : Number.isInteger(intervaloInformado) && intervaloInformado > 0 && intervaloInformado <= 2_147_483_647
      ? intervaloInformado
      : intervaloPadrao;

if (intervaloConfigurado && intervaloAtualizacao === intervaloPadrao && intervaloInformado !== intervaloPadrao) {
  console.warn("VITE_AUDIOS_REFRESH_INTERVAL_MS inválido; usando 5000 ms.");
}

export type StatusAnaliseAudio = "PENDENTE" | "PROCESSANDO" | "CONCLUIDA" | "ERRO" | "NAO_APLICAVEL";

export type SeveridadeAgressao = "NENHUMA" | "BAIXA" | "MEDIA" | "ALTA";

export type NivelRisco = "BAIXO" | "MODERADO" | "ALTO" | "PERIGO_IMEDIATO";

export type SinalDetectado =
  | "AMEACA"
  | "INSULTO"
  | "HUMILHACAO"
  | "GRITOS"
  | "PEDIDO_DE_SOCORRO"
  | "CHORO"
  | "SONS_DE_AGRESSAO_FISICA"
  | "QUEBRA_DE_OBJETOS"
  | "CRIANCA_PRESENTE"
  | "OUTRO";

export interface AnaliseAudio {
  agressaoDetectada: boolean | null;
  severidade: SeveridadeAgressao | null;
  nivelRisco: NivelRisco | null;
  sinaisDetectados: SinalDetectado[];
  transcricao: string | null;
  explicacao: string | null;
  acaoSugerida: string | null;
  modelo: string | null;
  analisadoEm: string | null;
}

export interface AudioDenuncia {
  id: string;
  denunciaId: number;
  tipo: "PARCIAL" | "COMPLETO";
  sequencia: number | null;
  nomeArquivo: string;
  mimeType: string;
  tamanhoBytes: number | null;
  duracaoMs: number | null;
  inicioMs: number | null;
  gravacaoFinalizada: boolean | null;
  statusAnalise: StatusAnaliseAudio;
  analise: AnaliseAudio | null;
  erroAnalise: string | null;
  urlArquivo: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ResumoAudios {
  totalPartes: number;
  partesAnalisadas: number;
  partesEmAnalise: number;
  partesComErro: number;
  agressaoDetectada: boolean;
  maiorSeveridade: SeveridadeAgressao | null;
  maiorNivelRisco: NivelRisco | null;
  sinaisDetectados: SinalDetectado[];
}

export interface RespostaAudiosDenuncia {
  denunciaId: number;
  gravacaoFinalizada: boolean;
  completo: AudioDenuncia | null;
  partes: AudioDenuncia[];
  resumo: ResumoAudios;
}

const ordemRisco: NivelRisco[] = ["BAIXO", "MODERADO", "ALTO", "PERIGO_IMEDIATO"];

const riscoInformacoes: Record<NivelRisco, { texto: string; cor: string; fundo: string }> = {
  BAIXO: { texto: "Risco baixo", cor: "#087443", fundo: "#e5f7ed" },
  MODERADO: { texto: "Risco moderado", cor: "#8a5800", fundo: "#fff3d6" },
  ALTO: { texto: "Risco alto", cor: "#c4320a", fundo: "#fff0e5" },
  PERIGO_IMEDIATO: { texto: "Perigo imediato", cor: "#ffffff", fundo: "#b42318" },
};

const severidadeTexto: Record<SeveridadeAgressao, string> = {
  NENHUMA: "Nenhuma",
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

const sinalTexto: Record<SinalDetectado, string> = {
  AMEACA: "Ameaça",
  INSULTO: "Insulto",
  HUMILHACAO: "Humilhação",
  GRITOS: "Gritos",
  PEDIDO_DE_SOCORRO: "Pedido de socorro",
  CHORO: "Choro",
  SONS_DE_AGRESSAO_FISICA: "Sons de agressão física",
  QUEBRA_DE_OBJETOS: "Quebra de objetos",
  CRIANCA_PRESENTE: "Criança presente",
  OUTRO: "Outro",
};

const sinaisCriticos: SinalDetectado[] = ["AMEACA", "PEDIDO_DE_SOCORRO", "SONS_DE_AGRESSAO_FISICA"];

const statusTexto: Record<StatusAnaliseAudio, string> = {
  PENDENTE: "Na fila de análise",
  PROCESSANDO: "Analisando...",
  CONCLUIDA: "Analisado",
  ERRO: "Falha na análise",
  NAO_APLICAVEL: "",
};

function formatarTempo(ms: number) {
  const totalSegundos = Math.round(ms / 1000);
  const minutos = Math.floor(totalSegundos / 60);
  const segundos = totalSegundos % 60;
  return `${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
}

function intervaloTrecho(audio: AudioDenuncia) {
  if (audio.inicioMs !== null && audio.duracaoMs !== null) {
    return `${formatarTempo(audio.inicioMs)} – ${formatarTempo(audio.inicioMs + audio.duracaoMs)}`;
  }
  return audio.duracaoMs !== null ? formatarTempo(audio.duracaoMs) : "";
}

// Trecho analisado com o maior nível de risco; a ação sugerida dele é a mais urgente.
function trechoMaisGrave(partes: AudioDenuncia[]) {
  return partes
    .filter((parte) => parte.statusAnalise === "CONCLUIDA" && parte.analise?.nivelRisco)
    .reduce<AudioDenuncia | null>((maisGrave, parte) => {
      if (!maisGrave) return parte;
      return ordemRisco.indexOf(parte.analise!.nivelRisco!) > ordemRisco.indexOf(maisGrave.analise!.nivelRisco!)
        ? parte
        : maisGrave;
    }, null);
}

interface Props {
  denunciaId: number;
}

export function AudiosDenuncia({ denunciaId }: Props) {
  const [dados, setDados] = useState<RespostaAudiosDenuncia | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [versaoRecarga, setVersaoRecarga] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let emAndamento = false;

    async function carregarAudios() {
      if (emAndamento) return;
      emAndamento = true;

      try {
        const resposta = await listarAudiosDenuncia(denunciaId, controller.signal);
        if (controller.signal.aborted) return;
        setDados(resposta);
        setErro("");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Erro ao buscar áudios da denúncia:", error);
        setErro("Não foi possível atualizar os áudios da denúncia.");
      } finally {
        emAndamento = false;
        if (!controller.signal.aborted) setCarregando(false);
      }
    }

    void carregarAudios();
    const timer = window.setInterval(() => {
      void carregarAudios();
    }, intervaloAtualizacao);

    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [denunciaId, versaoRecarga]);

  const temAudios = !!dados && (dados.partes.length > 0 || !!dados.completo);
  const maisGrave = dados ? trechoMaisGrave(dados.partes) : null;
  const riscoGeral = dados?.resumo.maiorNivelRisco ? riscoInformacoes[dados.resumo.maiorNivelRisco] : null;

  return (
    <Secao aria-labelledby="titulo-audios">
      <CabecalhoSecao>
        <IconeSecao><FiMic aria-hidden="true" /></IconeSecao>
        <div>
          <Legenda>GRAVAÇÕES</Legenda>
          <h3 id="titulo-audios">Áudios da denúncia</h3>
        </div>
        {dados && temAudios && (
          <SituacaoGravacao
            $ativa={!dados.gravacaoFinalizada}
            title={dados.gravacaoFinalizada ? undefined : "A usuária ainda não encerrou a gravação."}
          >
            {!dados.gravacaoFinalizada && <PontoGravando aria-hidden="true" />}
            {dados.gravacaoFinalizada ? "Gravação finalizada" : "Gravação em andamento"}
          </SituacaoGravacao>
        )}
      </CabecalhoSecao>

      {carregando && !dados && <Mensagem>Carregando áudios...</Mensagem>}
      {erro && <Mensagem $erro role="alert">{erro}</Mensagem>}
      {dados && !temAudios && <Mensagem>Nenhum áudio foi gravado para esta denúncia.</Mensagem>}

      {dados && temAudios && (
        <>
          <PainelResumo
            $cor={riscoGeral?.cor ?? "#4a414a"}
            $fundo={riscoGeral?.fundo ?? "#faf8fa"}
            aria-live="polite"
          >
            <DestaqueResumo>
              <FiAlertTriangle aria-hidden="true" />
              {riscoGeral ? riscoGeral.texto : "Aguardando análise"}
            </DestaqueResumo>
            <TextoResumo>
              {dados.resumo.partesAnalisadas > 0 && (
                <>
                  Agressão detectada: <strong>{dados.resumo.agressaoDetectada ? "Sim" : "Não"}</strong>
                  {dados.resumo.maiorSeveridade && (
                    <> · Maior severidade: <strong>{severidadeTexto[dados.resumo.maiorSeveridade]}</strong></>
                  )}
                  {" · "}
                </>
              )}
              {dados.resumo.partesAnalisadas} de {dados.resumo.totalPartes} trechos analisados
              {dados.resumo.partesEmAnalise > 0 && ` · ${dados.resumo.partesEmAnalise} em análise`}
              {dados.resumo.partesComErro > 0 && ` · ${dados.resumo.partesComErro} com falha`}
            </TextoResumo>
            {maisGrave?.analise?.acaoSugerida && (
              <AcaoResumo>
                Ação sugerida (trecho {maisGrave.sequencia! + 1}): <strong>{maisGrave.analise.acaoSugerida}</strong>
              </AcaoResumo>
            )}
            {dados.resumo.sinaisDetectados.length > 0 && (
              <ListaSinais>
                {dados.resumo.sinaisDetectados.map((sinal) => (
                  <Sinal
                    key={sinal}
                    $critico={sinaisCriticos.includes(sinal)}
                    $fundoVermelho={dados.resumo.maiorNivelRisco === "PERIGO_IMEDIATO"}
                  >
                    {sinalTexto[sinal]}
                  </Sinal>
                ))}
              </ListaSinais>
            )}
          </PainelResumo>

          {dados.completo && (
            <CartaoCompleto>
              <InfoCompleto>
                <strong>Áudio completo</strong>
                <span>
                  {dados.completo.duracaoMs !== null && formatarTempo(dados.completo.duracaoMs)}
                  {!dados.gravacaoFinalizada && " · atualizado a cada novo trecho"}
                </span>
              </InfoCompleto>
              <PlayerAudio audio={dados.completo} />
            </CartaoCompleto>
          )}

          <ListaTrechos>
            {dados.partes.map((parte) => (
              <CartaoTrecho
                key={parte.id}
                audio={parte}
                maisGrave={parte.id === maisGrave?.id}
                onReprocessado={() => setVersaoRecarga((versao) => versao + 1)}
              />
            ))}
          </ListaTrechos>
        </>
      )}
    </Secao>
  );
}

interface CartaoTrechoProps {
  audio: AudioDenuncia;
  maisGrave: boolean;
  onReprocessado: () => void;
}

function CartaoTrecho({ audio, maisGrave, onReprocessado }: CartaoTrechoProps) {
  const [reprocessando, setReprocessando] = useState(false);
  const analise = audio.statusAnalise === "CONCLUIDA" ? audio.analise : null;
  const risco = analise?.nivelRisco ? riscoInformacoes[analise.nivelRisco] : null;

  async function reprocessar() {
    setReprocessando(true);
    try {
      await reprocessarAudio(audio.denunciaId, audio.id);
      toast.success("Trecho enviado para nova análise.");
      onReprocessado();
    } catch (error) {
      console.error("Erro ao reprocessar áudio:", error);
      toast.error("Não foi possível reenviar o trecho para análise.");
    } finally {
      setReprocessando(false);
    }
  }

  return (
    <Cartao $corBorda={maisGrave && risco ? risco.fundo : "#ece6ec"}>
      <TopoCartao>
        <TituloTrecho>Trecho {(audio.sequencia ?? 0) + 1}</TituloTrecho>
        <Intervalo>{intervaloTrecho(audio)}</Intervalo>
        {risco ? (
          <Selo $cor={risco.cor} $fundo={risco.fundo}>{risco.texto}</Selo>
        ) : (
          <Selo
            $cor={audio.statusAnalise === "ERRO" ? "#b42318" : "#805c7c"}
            $fundo={audio.statusAnalise === "ERRO" ? "#fef0ee" : "#f6f2f6"}
          >
            {(audio.statusAnalise === "PENDENTE" || audio.statusAnalise === "PROCESSANDO") && (
              <Spinner aria-hidden="true" />
            )}
            {statusTexto[audio.statusAnalise]}
          </Selo>
        )}
      </TopoCartao>

      {analise && (
        <>
          <LinhaInformacoes>
            Agressão: <strong>{analise.agressaoDetectada ? "Sim" : "Não"}</strong>
            {analise.severidade && <> · Severidade: <strong>{severidadeTexto[analise.severidade]}</strong></>}
          </LinhaInformacoes>

          {analise.sinaisDetectados.length > 0 && (
            <ListaSinais>
              {analise.sinaisDetectados.map((sinal) => (
                <Sinal key={sinal} $critico={sinaisCriticos.includes(sinal)}>{sinalTexto[sinal]}</Sinal>
              ))}
            </ListaSinais>
          )}

          {analise.acaoSugerida && (
            <AcaoSugerida>
              <FiAlertTriangle aria-hidden="true" />
              {analise.acaoSugerida}
            </AcaoSugerida>
          )}

          {analise.explicacao && <Explicacao>{analise.explicacao}</Explicacao>}

          {analise.transcricao && (
            <Transcricao>
              <summary>Transcrição</summary>
              <p>{analise.transcricao}</p>
            </Transcricao>
          )}
        </>
      )}

      {audio.statusAnalise === "ERRO" && (
        <ErroAnalise>
          <span>{audio.erroAnalise || "Não foi possível analisar este trecho."}</span>
          <BotaoSecundario type="button" onClick={reprocessar} disabled={reprocessando}>
            <FiRefreshCw aria-hidden="true" />
            {reprocessando ? "Enviando..." : "Analisar novamente"}
          </BotaoSecundario>
        </ErroAnalise>
      )}

      <PlayerAudio audio={audio} />
    </Cartao>
  );
}

function PlayerAudio({ audio }: { audio: AudioDenuncia }) {
  const [url, setUrl] = useState<string | null>(null);
  const [versaoCarregada, setVersaoCarregada] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  async function carregar() {
    setCarregando(true);
    try {
      const blob = await baixarAudio(audio.urlArquivo);
      setUrl(URL.createObjectURL(blob));
      setVersaoCarregada(audio.atualizadoEm);
    } catch (error) {
      console.error("Erro ao carregar áudio:", error);
      toast.error("Não foi possível carregar o áudio.");
    } finally {
      setCarregando(false);
    }
  }

  if (!url) {
    return (
      <BotaoSecundario type="button" onClick={carregar} disabled={carregando}>
        <FiPlay aria-hidden="true" />
        {carregando ? "Carregando..." : "Ouvir"}
      </BotaoSecundario>
    );
  }

  return (
    <AreaPlayer>
      <audio controls autoPlay src={url} />
      <LinkBaixar href={url} download={audio.nomeArquivo} aria-label="Baixar áudio">
        <FiDownload aria-hidden="true" />
      </LinkBaixar>
      {/* O áudio completo é remontado a cada novo trecho recebido. */}
      {versaoCarregada !== audio.atualizadoEm && (
        <BotaoSecundario type="button" onClick={carregar} disabled={carregando}>
          <FiRefreshCw aria-hidden="true" />
          Carregar versão mais recente
        </BotaoSecundario>
      )}
    </AreaPlayer>
  );
}

const Secao = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 16px;
`;

const CabecalhoSecao = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  h3 {
    color: #393039;
    font-size: 0.95rem;
  }
`;

const IconeSecao = styled.span`
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 10px;
  background: #f5eaf4;
  color: #a66a9f;
  font-size: 1.1rem;
`;

const Legenda = styled.span`
  color: #a979a4;
  font-size: 0.63rem;
  font-weight: 700;
  letter-spacing: 0.09em;
`;

const pulsar = keyframes`
  50% { opacity: 0.3; }
`;

const SituacaoGravacao = styled.span<{ $ativa: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  padding: 7px 14px;
  border-radius: 999px;
  background: ${({ $ativa }) => ($ativa ? "#fef0ee" : "#f6f2f6")};
  color: ${({ $ativa }) => ($ativa ? "#b42318" : "#805c7c")};
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
`;

const PontoGravando = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #b42318;
  animation: ${pulsar} 1.2s ease-in-out infinite;
`;

const Mensagem = styled.p<{ $erro?: boolean }>`
  padding: 14px 16px;
  border: 1px solid ${({ $erro }) => ($erro ? "#f5c2bc" : "#eee6ee")};
  border-radius: 10px;
  background: ${({ $erro }) => ($erro ? "#fef0ee" : "#faf8fa")};
  color: ${({ $erro }) => ($erro ? "#b42318" : "#777")};
  font-size: 0.8rem;
`;

const PainelResumo = styled.div<{ $cor: string; $fundo: string }>`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
  border-radius: 12px;
  background: ${({ $fundo }) => $fundo};
  color: ${({ $cor }) => $cor};
`;

const DestaqueResumo = styled.strong`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.05rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
`;

const TextoResumo = styled.p`
  font-size: 0.8rem;
`;

const AcaoResumo = styled.p`
  font-size: 0.85rem;
`;

const ListaSinais = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  list-style: none;
`;

// Sobre o fundo vermelho do resumo, os sinais críticos invertem as cores para não sumirem.
const Sinal = styled.li<{ $critico: boolean; $fundoVermelho?: boolean }>`
  padding: 4px 10px;
  border-radius: 999px;
  background: ${({ $critico, $fundoVermelho }) =>
    $critico && !$fundoVermelho ? "#b42318" : "#ffffff"};
  color: ${({ $critico, $fundoVermelho }) =>
    $critico ? ($fundoVermelho ? "#b42318" : "#ffffff") : "#4a414a"};
  border: 1px solid ${({ $critico, $fundoVermelho }) =>
    $critico && !$fundoVermelho ? "#b42318" : "#e3d8e2"};
  font-size: 0.7rem;
  font-weight: ${({ $critico }) => ($critico ? 700 : 600)};
`;

const CartaoCompleto = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #ece6ec;
  border-radius: 12px;
  background: #faf8fa;
`;

const InfoCompleto = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    color: #393039;
    font-size: 0.85rem;
  }

  span {
    color: #999;
    font-size: 0.7rem;
  }
`;

const ListaTrechos = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
`;

const Cartao = styled.article<{ $corBorda: string }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 14px 16px;
  border: 2px solid ${({ $corBorda }) => $corBorda};
  border-radius: 12px;
  background: white;
`;

const TopoCartao = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
`;

const TituloTrecho = styled.strong`
  color: #393039;
  font-size: 0.85rem;
`;

const Intervalo = styled.span`
  color: #999;
  font-size: 0.7rem;
`;

const Selo = styled.span<{ $cor: string; $fundo: string }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  padding: 5px 12px;
  border-radius: 999px;
  background: ${({ $fundo }) => $fundo};
  color: ${({ $cor }) => $cor};
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
`;

const girar = keyframes`
  to { transform: rotate(360deg); }
`;

const Spinner = styled.span`
  width: 11px;
  height: 11px;
  border: 2px solid #e5d9e4;
  border-top-color: #a979a4;
  border-radius: 50%;
  animation: ${girar} 0.8s linear infinite;
`;

const LinhaInformacoes = styled.p`
  color: #4a414a;
  font-size: 0.78rem;
`;

const AcaoSugerida = styled.p`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff3d6;
  color: #6b4500;
  font-size: 0.8rem;
  font-weight: 600;

  svg {
    flex-shrink: 0;
    margin-top: 2px;
  }
`;

const Explicacao = styled.p`
  color: #555;
  font-size: 0.78rem;
  line-height: 1.45;
`;

const Transcricao = styled.details`
  width: 100%;
  font-size: 0.78rem;

  summary {
    color: #805c7c;
    font-weight: 600;
    cursor: pointer;
  }

  p {
    margin-top: 8px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #faf8fa;
    color: #4a414a;
    line-height: 1.5;
    white-space: pre-wrap;
  }
`;

const ErroAnalise = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  color: #b42318;
  font-size: 0.75rem;
`;

const BotaoSecundario = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  background: #b68ab0;
  color: white;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) { background: #a770a0; }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
  &:focus-visible { outline: 2px solid #865181; outline-offset: 2px; }
`;

const AreaPlayer = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;

  audio {
    flex: 1;
    min-width: 200px;
    height: 36px;
  }
`;

const LinkBaixar = styled.a`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #f6f2f6;
  color: #805c7c;

  &:hover { background: #eee3ee; }
  &:focus-visible { outline: 2px solid #a979a4; outline-offset: 2px; }
`;
