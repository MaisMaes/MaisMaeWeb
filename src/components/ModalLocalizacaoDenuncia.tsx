import { useLayoutEffect, useRef } from "react";
import styled from "styled-components";
import { FiExternalLink, FiMapPin, FiX } from "react-icons/fi";
import type { Denuncia, StatusDenuncia } from "../pages/DenunciasUser";
import { AudiosDenuncia } from "./AudiosDenuncia";
import { MapaDenuncia } from "./MapaDenuncia";

interface Props {
  denuncia: Denuncia;
  fechar: () => void;
}

const statusInformacoes: Record<StatusDenuncia, { texto: string; cor: string; fundo: string }> = {
  ABERTA: { texto: "Aberta", cor: "#b42318", fundo: "#fef0ee" },
  EM_ANDAMENTO: { texto: "Em andamento", cor: "#8a5800", fundo: "#fff3d6" },
  FECHADA: { texto: "Fechada", cor: "#087443", fundo: "#e5f7ed" },
};

export function ModalLocalizacaoDenuncia({ denuncia, fechar }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const latitude = denuncia.endereco?.latitude;
  const longitude = denuncia.endereco?.longitude;
  const coordenadasValidas =
    typeof latitude === "number" && Number.isFinite(latitude) &&
    Math.abs(latitude) <= 85.05112878 &&
    typeof longitude === "number" && Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <Modal
      ref={dialogRef}
      aria-labelledby="titulo-localizacao"
      onClose={fechar}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          dialogRef.current?.close();
        }
      }}
    >
      <Cabecalho>
        <div>
          <Legenda>DETALHES DA DENÚNCIA</Legenda>
          <h2 id="titulo-localizacao">Localização da denúncia</h2>
        </div>
        <BotaoFechar type="button" onClick={() => dialogRef.current?.close()} aria-label="Fechar">
          <FiX aria-hidden="true" />
        </BotaoFechar>
      </Cabecalho>
      <ConteudoSuperior>
        <AreaMapa>
          {coordenadasValidas ? (
            <MapaDenuncia latitude={latitude} longitude={longitude} />
          ) : (
            <MapaIndisponivel>
              <FiMapPin aria-hidden="true" />
              Localização indisponível: coordenadas ausentes ou fora da área suportada pelo mapa.
            </MapaIndisponivel>
          )}
        </AreaMapa>
        <Informacoes>
          <TituloInformacoes>
            <IconeLocalizacao><FiMapPin aria-hidden="true" /></IconeLocalizacao>
            <div>
              <Legenda>INFORMAÇÕES</Legenda>
              <h3>Dados da denúncia</h3>
            </div>
            <Status $cor={statusInformacoes[denuncia.status].cor} $fundo={statusInformacoes[denuncia.status].fundo}>
              {statusInformacoes[denuncia.status].texto}
            </Status>
          </TituloInformacoes>
          <ListaInformacoes>
            <div><dt>Denunciante</dt><dd>{denuncia.nomeUsuario || "Não informado"}</dd></div>
            <div><dt>Data e hora</dt><dd>{denuncia.dataDenunciaFormatada || "Não informada"} · {denuncia.horaDenuncia || "Não informada"}</dd></div>
            <div><dt>Contato</dt><dd>{denuncia.contato || "Não informado"}</dd></div>
            <div><dt>E-mail</dt><dd>{denuncia.email || "Não informado"}</dd></div>
            <div><dt>Endereço</dt><dd>{denuncia.endereco?.enderecoFormatado || "Não informado"}</dd></div>
          </ListaInformacoes>
          {coordenadasValidas && (
            <LinkMaps
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FiExternalLink aria-hidden="true" /> Abrir no maps
            </LinkMaps>
          )}
        </Informacoes>
      </ConteudoSuperior>
      <AreaInferior>
        <AudiosDenuncia denunciaId={denuncia.id} />
      </AreaInferior>
    </Modal>
  );
}

const Modal = styled.dialog`
  width: min(1100px, calc(100% - 32px));
  max-width: none;
  height: 85dvh;
  max-height: 85dvh;
  margin: auto;
  padding: 24px;
  border: none;
  border-radius: 14px;
  color: #444;
  overflow: auto;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);

  &::backdrop {
    background: rgba(0, 0, 0, 0.45);
  }
`;

const Cabecalho = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 50px;
  margin-bottom: 16px;

  h2 {
    color: #333;
    font-size: 1.2rem;
  }
`;

const Legenda = styled.span`
  color: #a979a4;
  font-size: 0.63rem;
  font-weight: 700;
  letter-spacing: 0.09em;
`;

const BotaoFechar = styled.button`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 10px;
  background: #f6f2f6;
  color: #805c7c;
  font-size: 1.15rem;
  cursor: pointer;

  &:hover { background: #eee3ee; }
  &:focus-visible { outline: 2px solid #a979a4; outline-offset: 2px; }
`;

const ConteudoSuperior = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  min-height: max(0px, calc(40dvh - 106px));

  @media (max-width: 700px) {
    display: block;
  }
`;

const AreaMapa = styled.div`
  min-width: 0;
  min-height: 0;
  padding-right: 24px;

  @media (max-width: 700px) {
    height: 200px;
    padding-right: 0;
    margin-bottom: 20px;
  }
`;

const MapaIndisponivel = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  height: 100%;
  min-height: 120px;
  padding: 20px;
  border: 1px solid #eee6ee;
  border-radius: 10px;
  background: #faf8fa;
  color: #777;
  font-size: 0.8rem;
`;

const Informacoes = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  padding-left: 24px;
  border-left: 1px solid #ece6ec;

  @media (max-width: 700px) {
    border-left: 0;
    border-top: 1px solid #ece6ec;
    padding: 20px 0 0;
  }
`;

const TituloInformacoes = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  flex-shrink: 0;

  h3 {
    color: #393039;
    font-size: 0.95rem;
  }
`;

const IconeLocalizacao = styled.span`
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

const Status = styled.span<{ $cor: string; $fundo: string }>`
  margin-left: auto;
  padding: 7px 14px;
  border-radius: 999px;
  background: ${({ $fundo }) => $fundo};
  color: ${({ $cor }) => $cor};
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
`;

const ListaInformacoes = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin-bottom: 16px;

  dt {
    color: #999;
    font-size: 0.68rem;
  }

  dd {
    color: #4a414a;
    font-size: 0.8rem;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
`;

const LinkMaps = styled.a`
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  flex-shrink: 0;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #b68ab0;
  color: white;
  font-size: 0.75rem;
  font-weight: 600;

  &:hover { background: #a770a0; }
  &:focus-visible { outline: 2px solid #865181; outline-offset: 2px; }
`;

const AreaInferior = styled.div`
  border-top: 1px solid #ece6ec;
  margin-top: 16px;
`;
