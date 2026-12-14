// Misma regla que EntrevistasService.resolveSemestreId en el backend:
// enero a junio es el primer semestre; julio a diciembre, el segundo.
function semestreDe(fecha) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(fecha);
  const valor = (tipo) => Number(partes.find((p) => p.type === tipo).value);
  return {
    year: valor('year'),
    semestre: valor('month') <= 6 ? 'PRIMER_SEMESTRE' : 'SEGUNDO_SEMESTRE',
  };
}

function rutValido(rut) {
  const m = /^(\d{7,8})-([\dK])$/.exec(rut ?? '');
  if (!m) return false;
  let suma = 0;
  let factor = 2;
  for (const d of [...m[1]].reverse()) {
    suma += Number(d) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  const dv = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return dv === m[2];
}

// 'YYYY-MM-DD HH:MM:SS.mmm' en UTC, como lo guarda Prisma. Se envía como texto
// porque pg convertiría un Date a la hora local del servidor.
function aTimestampUtc(fecha) {
  return fecha.toISOString().slice(0, 23).replace('T', ' ');
}

module.exports = { semestreDe, rutValido, aTimestampUtc };
