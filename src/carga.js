const { semestreDe, aTimestampUtc } = require('./reglas');

// Procesa un becario dentro de una transacción: se cargan todas sus entrevistas
// o ninguna. Al simular, la transacción es de solo lectura.
async function cargarBecario(db, json, { ejecutar, incluirDudosas }) {
  const r = { insertadas: [], yaCargadas: 0, omitidas: [], avisos: [] };
  const rut = json.becario.rut;

  await db.query(ejecutar ? 'BEGIN' : 'BEGIN READ ONLY');
  try {
    const est = await db.query('SELECT 1 FROM estudiante WHERE rut_estudiante = $1', [rut]);
    if (est.rowCount === 0) throw new Error(`El becario ${rut} no existe en la base`);

    const { rows: previas } = await db.query(
      `SELECT e.id, e.rut_entrevistador, c.texto,
              to_char(e.fecha_hora, 'YYYY-MM-DD HH24:MI:SS.MS') AS fecha,
              to_char(e.fecha_hora AT TIME ZONE 'UTC' AT TIME ZONE 'America/Santiago',
                      'YYYY-MM-DD') AS dia
         FROM entrevista e
         LEFT JOIN comentario c ON c.entrevista_id = e.id
        WHERE e.rut_estudiante = $1`,
      [rut],
    );
    // Fechas de este mismo archivo: no cuentan como coincidencias de día.
    const propias = new Set(
      json.entrevistas
        .filter((e) => e.fecha_hora)
        .map((e) => `${e.rut_entrevistador}|${aTimestampUtc(new Date(e.fecha_hora))}`),
    );

    for (const e of json.entrevistas) {
      const omitir = (motivo) => r.omitidas.push({ entrevista: e, motivo });
      if (e.integridad === 'incompleta') {
        omitir(`Incompleta: ${e.razon ?? 'sin detalle'}`);
        continue;
      }
      if (e.integridad === 'dudosa' && !incluirDudosas) {
        omitir(`Dudosa: ${e.razon ?? 'sin detalle'}`);
        continue;
      }

      const fecha = new Date(e.fecha_hora);
      const fechaUtc = aTimestampUtc(fecha);
      const igual = previas.find(
        (p) => p.rut_entrevistador === e.rut_entrevistador && p.fecha === fechaUtc,
      );
      if (igual) {
        if (igual.texto === e.comentario) r.yaCargadas++;
        else omitir(`Ya existe la entrevista ${igual.id} con esa fecha y otro comentario`);
        continue;
      }

      const dia = e.fecha_hora.slice(0, 10);
      const mismoDia = previas.filter(
        (p) => p.dia === dia && !propias.has(`${p.rut_entrevistador}|${p.fecha}`),
      );
      if (mismoDia.length > 0) {
        const ids = mismoDia.map((p) => p.id).join(', ');
        r.avisos.push({
          entrevista: e,
          motivo: `Posible duplicado: ya tenía otra entrevista ese día (id ${ids})`,
        });
      }

      const semestre_id = await resolverSemestre(db, semestreDe(fecha), ejecutar);
      const ent = await db.query('SELECT 1 FROM usuario WHERE rut_usuario = $1', [
        e.rut_entrevistador,
      ]);
      if (ent.rowCount === 0) {
        throw new Error(`${e.id_local}: el entrevistador ${e.rut_entrevistador} no existe`);
      }

      if (!ejecutar) {
        r.insertadas.push({ id_local: e.id_local });
        continue;
      }
      const nueva = await db.query(
        `INSERT INTO entrevista
           (fecha_hora, rut_estudiante, semestre_id, duracion_s, rut_entrevistador,
            resumen, created_at, updated_at)
         VALUES ($1::timestamp, $2, $3, $4, $5, $6, now(), now())
         RETURNING id, updated_at::text AS updated_at`,
        [fechaUtc, rut, semestre_id, e.duracion_s, e.rut_entrevistador, e.resumen ?? null],
      );
      const { id, updated_at } = nueva.rows[0];
      await db.query(
        `INSERT INTO comentario (entrevista_id, texto, created_at, updated_at)
         VALUES ($1, $2, now(), now())`,
        [id, e.comentario],
      );
      r.insertadas.push({ id, id_local: e.id_local, rut_estudiante: rut, updated_at });
    }
    await db.query('COMMIT');
    return r;
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  }
}

async function resolverSemestre(db, { year, semestre }, ejecutar) {
  const buscar = () =>
    db.query('SELECT semestre_id FROM semestre WHERE year = $1 AND semestre = $2', [
      year,
      semestre,
    ]);
  let { rows } = await buscar();
  if (rows.length === 0 && ejecutar) {
    await db.query(
      `INSERT INTO semestre (year, semestre, tipo) VALUES ($1, $2, 'REGULAR')
       ON CONFLICT (year, semestre) DO NOTHING`,
      [year, semestre],
    );
    ({ rows } = await buscar());
  }
  return rows[0]?.semestre_id ?? null;
}

module.exports = { cargarBecario };
