export interface EstadisticasPerfil {
  recetas_publicadas: number;
  amigos: number;
  resenas_publicadas: number;
}

export interface EstadisticasPerfilRespuesta {
  estadisticas: EstadisticasPerfil;
}