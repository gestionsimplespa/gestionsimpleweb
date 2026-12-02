/** Comunas de la Región Metropolitana por provincia (cobertura inicial del Manual de Protocolos v1.2). */
export const COMUNAS_RM: { provincia: string; comunas: string[] }[] = [
  {
    provincia: "Santiago",
    comunas: [
      "Cerrillos", "Cerro Navia", "Conchalí", "El Bosque", "Estación Central", "Huechuraba", "Independencia",
      "La Cisterna", "La Florida", "La Granja", "La Pintana", "La Reina", "Las Condes", "Lo Barnechea", "Lo Espejo",
      "Lo Prado", "Macul", "Maipú", "Ñuñoa", "Pedro Aguirre Cerda", "Peñalolén", "Providencia", "Pudahuel",
      "Quilicura", "Quinta Normal", "Recoleta", "Renca", "San Joaquín", "San Miguel", "San Ramón", "Santiago",
      "Vitacura",
    ],
  },
  { provincia: "Cordillera", comunas: ["Pirque", "Puente Alto", "San José de Maipo"] },
  { provincia: "Chacabuco", comunas: ["Colina", "Lampa", "Tiltil"] },
  { provincia: "Maipo", comunas: ["Buin", "Calera de Tango", "Paine", "San Bernardo"] },
  { provincia: "Melipilla", comunas: ["Alhué", "Curacaví", "María Pinto", "Melipilla", "San Pedro"] },
  { provincia: "Talagante", comunas: ["El Monte", "Isla de Maipo", "Padre Hurtado", "Peñaflor", "Talagante"] },
];

const ALL = new Set(COMUNAS_RM.flatMap((p) => p.comunas));

export function isComunaRM(c: string): boolean {
  return ALL.has(c);
}
