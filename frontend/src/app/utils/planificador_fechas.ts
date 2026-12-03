// Fecha como 'AAAA-MM-DD' en hora local
export function aTexto(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

// Lunes de la semana a la que pertenece la fecha, como 'AAAA-MM-DD'
export function lunesDe(fecha: Date): string {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const diasDesdeLunes = (d.getDay() + 6) % 7; // getDay(): 0 = domingo
  d.setDate(d.getDate() - diasDesdeLunes);
  return aTexto(d);
}

// Cambia a medianoche y sirve para rotar cosas a diario
export function numeroDeDia(fecha: Date): number {
  return Math.floor(
    Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 86400000
  );
}