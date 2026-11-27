import { useEffect, useRef, useState } from "react";
import { icon, map, marker, tileLayer } from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIconRetina from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import styled from "styled-components";

interface Props {
  latitude: number;
  longitude: number;
}

const iconeMarcador = icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIconRetina,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  shadowSize: [41, 41],
});

export function MapaDenuncia({ latitude, longitude }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [erroMapa, setErroMapa] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const mapa = map(containerRef.current).setView([latitude, longitude], 15);
    const camada = tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(mapa);

    camada.on("tileerror", () => {
      console.error("Erro ao carregar imagens do mapa.");
      setErroMapa(true);
    });

    marker([latitude, longitude], { icon: iconeMarcador }).addTo(mapa);

    const observador = new ResizeObserver(() => mapa.invalidateSize());
    observador.observe(containerRef.current);

    return () => {
      observador.disconnect();
      mapa.remove();
    };
  }, [latitude, longitude]);

  return (
    <MapaQuadro>
      <MapaContainer ref={containerRef} aria-label="Mapa da localização da denúncia" />
      {erroMapa && <p role="alert">Não foi possível carregar todas as imagens do mapa.</p>}
      <Coordenadas>Latitude: {latitude} · Longitude: {longitude}</Coordenadas>
    </MapaQuadro>
  );
}

const MapaQuadro = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 160px;
  min-width: 0;

  p {
    color: #b42318;
    margin-top: 8px;
    white-space: normal;
  }
`;

const MapaContainer = styled.div`
  width: 100%;
  flex: 1;
  min-height: 120px;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  z-index: 0;
`;

const Coordenadas = styled.div`
  color: #777;
  margin-top: 8px;
  font-size: 0.75rem;
  white-space: normal;
`;
