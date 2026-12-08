import axios from "axios";
import type { News } from "../src/pages/Publicacoes";
import type { AudioDenuncia, RespostaAudiosDenuncia } from "../src/components/AudiosDenuncia";

//endpoint para login 
export const api = axios.create({
  // baseURL: "https://maismaes-api-hda7beaud2frbvfz.canadacentral-01.azurewebsites.net",
  baseURL: "http://localhost:8080",
});

export async function getNews(page = 0, size = 10) {
  const response = await api.get(`/infocards?pagina=${page}&tamanho=${size}`);
  return response.data;
}

export async function updateNews(id: string, data: {
  titulo: string;
  descricao: string;
  imagem: string;
  link: string;
  destaque: boolean;
  ativo: boolean;
}) {
  const response = await api.put(`/infocards/${id}`, data);
  return response.data;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});


// export async function updateNewsHighlight(id: string, destaque: boolean) {
//   const response = await api.patch(`/infocards/${id}`, {
//     destaque,
//   });

//   return response.data;
// }

export async function updateNewsHighlight(news: News) {
  const response = await api.put(`/infocards/${news.id}`, {
    titulo: news.titulo,
    descricao: news.descricao,
    imagem: news.imagem,
    link: news.link,
    destaque: !news.destaque,
    ativo: news.ativo,
  });

  return response.data;
}

export async function deleteNews(id: string) {
  await api.delete(`/infocards/${id}`);
}

export async function createNews(data: {
  titulo: string;
  descricao: string;
  imagem: string;
  link: string;
}) {
  const response = await api.post("/infocards", data);
  return response.data;
}


export async function getLoggedUser() {
  const response = await api.get("/usuario/me");
  return response.data;
}

export async function updateUserProfile(data: {
  nome: string;
  telefone: string;
  senha?: string;
  email: string;
}) {
  const response = await api.patch("/usuario/atualizar", data);
  return response.data;
}

export async function getGroups() {
  const response = await api.get("/grupo-tematico/listar");
  return response.data;
}

// export async function buscarGrupos(){

//     const response = await api.get(
//         "/grupo-tematico/listar"
//     );

//     return response.data;

// }

// export async function deleteGroup(id: number) {
//   await api.delete(`/grupo-tematico/${id}`);
// }

export async function deleteGroup(id: number) {
  await api.delete(`/grupo-tematico/excluir/${id}`);
}


// export async function buscarDenuncias() {

//     const response = await api.get("/grupo-tematico",{

//         params:{
//             status:"",
//             grupoId:0,
//             usuarioId:"",
//             pagina:0,
//             tamanho:10
//         }

//     });

//     return response.data;

// }



export async function buscarDenuncias(
    grupoId: number,
    status: string,
    pagina: number,
    tamanho: number
) {

    const response = await api.get("/grupo-tematico", {
        // params: {
        //     grupoId,
        //     status,
        //     usuarioId: "",
        //     pagina: 0,
        //     tamanho: 10
        // }
        params: {
          grupoId,
          status,
          usuarioId: "",
          pagina,
          tamanho
      }
    });

    return response.data;
}

export async function atualizarDenuncia(

    id:number,

    denuncia:{
        status:string;
        descricao:string;
        verdadeira:string;
    }

){

    const response = await api.patch(

        `/grupo-tematico/${id}`,

        denuncia

    );

    return response.data;

}
// LISTAR ÁUDIOS DA DENÚNCIA
export async function listarAudiosDenuncia(
  denunciaId: number,
  signal?: AbortSignal
): Promise<RespostaAudiosDenuncia> {
  const response = await api.get(`/denuncias/${denunciaId}/audios`, { signal });
  return response.data;
}

// REENVIAR TRECHO DE ÁUDIO PARA ANÁLISE
export async function reprocessarAudio(denunciaId: number, audioId: string): Promise<AudioDenuncia> {
  const response = await api.post(`/denuncias/${denunciaId}/audios/${audioId}/reprocessar`);
  return response.data;
}

// O endpoint do arquivo exige token, então o áudio é baixado pelo axios e tocado a partir de um blob.
export async function baixarAudio(urlArquivo: string): Promise<Blob> {
  const response = await api.get(urlArquivo, { responseType: "blob" });
  return response.data;
}
