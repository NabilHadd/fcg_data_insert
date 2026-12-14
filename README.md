# Carga de datos

Repositorio para cargar datos en una base de datos PostgreSQL.

## Comandos

```bash
node src/main.js [opciones]
```

| Opción | Descripción |
|---|---|
| `--generacion GXX` | Generación a cargar |
| `--incluir-dudosas` | Carga también las entrevistas dudosas |
| `--sin-dudosas` | No carga las dudosas |
| `--ejecutar` | Escribe en la base. Sin esta opción solo simula |
| `--ayuda` | Muestra la ayuda |

Los valores por defecto están en `config/carga.config.json`.

```bash
node src/deshacer.js <archivo_insertados.json> [--ejecutar]
```

Revierte una carga. Sin `--ejecutar` solo muestra cuántas entrevistas borraría.
