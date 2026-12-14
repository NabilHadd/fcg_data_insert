# Carga histórica de entrevistas

Sube a la base de datos de la plataforma las entrevistas extraídas en JSON, una generación a la vez.

Este repositorio contiene **solo código**. Los JSON, los reportes y las credenciales no se versionan (ver `.gitignore`).

## Estructura

```
config/carga.config.json   generación por defecto y si se incluyen las dudosas
data/input/GXX/*.json      entrevistas extraídas, un archivo por becario
data/output/GXX/           reportes de cada ejecución
src/main.js                orquestador de la carga
src/deshacer.js            revierte una carga
```

## Uso

Requiere Node.js 18 o superior y la variable `DATABASE_URL`, en el entorno o en un archivo `.env` (ver `.env.example`).

```bash
npm install
npm test

npm run simular                                  # revisa todo sin escribir en la base
npm run cargar                                   # carga real
npm run cargar -- --generacion G13               # otra generación
npm run cargar -- --incluir-dudosas              # incluye las entrevistas dudosas
npm run deshacer -- <archivo_insertados.json>    # muestra qué se borraría
npm run deshacer -- <archivo_insertados.json> --ejecutar
```

Antes de cargar, revisa en pantalla la línea `Base:`: indica a qué base estás conectado.

## Qué hace

- Cada becario se procesa en una transacción: se cargan todas sus entrevistas o ninguna. Si uno falla, los demás continúan.
- Se puede repetir: las entrevistas que ya están en la base no se duplican.
- Las incompletas nunca se cargan. Las dudosas, solo si se pide.
- El semestre se calcula con la misma regla del backend.

## Archivos de salida

- `*_reporte.csv`: becarios y entrevistas que no se cargaron, con el motivo, y avisos de posibles duplicados. Si solo tiene los encabezados, no hubo problemas.
- `*_insertados.json`: registro de lo cargado. **Consérvalo:** es lo que permite deshacer esa carga.

Deshacer solo borra lo que se insertó en esa carga. Si alguna de esas entrevistas se editó después, se detiene y no borra ninguna.
