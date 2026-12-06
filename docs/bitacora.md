# Bitácora de Desarrollo del Proyecto

Registro cronológico de decisiones, avances por fase, cambios arquitectónicos y reflexiones técnicas para la Plataforma GIS de alerta temprana.

---

## [2026-10-11] — Cierre de Fase 0: Gobernanza y Requisitos

### Objetivo de la Fase
Establecer la base normativa, de calidad y de especificación formal previa a la escritura de código, cumpliendo los procesos de definición de necesidades y requisitos de **ISO/IEC/IEEE 12207** y fijando las metas del modelo de calidad **ISO/IEC 25010**.

### Artefactos Generados
1. **[`glosario.md`](glosario.md):** Lenguaje ubicuo del dominio.
2. **[`calidad.md`](calidad.md):** Modelo de calidad ISO/IEC 25010 con requisitos no funcionales cuantitativos y herramientas de verificación.
3. **[`riesgos.md`](riesgos.md):** Registro de riesgos técnicos y operativos con mitigación.
4. **[`dod.md`](dod.md):** Definición de Hecho (DoD) para tareas, historias de usuario y fases.
5. **[`adr/ADR-001.md`](adr/ADR-001.md):** Monolito modular con arquitectura hexagonal en monorepo pnpm.
6. **[`adr/ADR-002.md`](adr/ADR-002.md):** Stack tecnológico y estrategia de costo cero.
7. **[`srs.md`](srs.md):** Especificación de requisitos según ISO/IEC/IEEE 29148: categorías del MVP, reglas numéricas de verificación e historias de usuario (HU-01 a HU-12).
8. **[`trazabilidad.md`](trazabilidad.md):** Matriz requisito → historia → caso de uso → caso de prueba.

---

## [2026-10-11] — Revisión y corrección de la Fase 0

Una revisión de los artefactos anteriores encontró contradicciones entre documentos, reglas de negocio sin definir y contenido que no provenía del roadmap. Se corrigió antes de iniciar la Fase 1.

### Decisiones tomadas (confirmadas por el autor el 2026-10-11)
1. **Comunicación entre módulos:** un módulo nunca importa a otro, tampoco su `index.ts`. Las consultas entre módulos usan un puerto del módulo consumidor que conecta la raíz de composición. Unificado en ADR-001, DoD y roadmap.
2. **Dueño de la reputación:** el módulo `verification`, con tabla propia `reputations`. Se quita la columna `reputation` de `users`.
3. **Extensiones de vigencia:** la primera al pasar a `CONFIRMADO` (suma 3.0) y la segunda al alcanzar suma 6.0; ninguna más.
4. **Confirmar y resolver exigen al menos 2 votantes distintos**, además de la suma ponderada de 3.0.
5. **Silenciado recuperable:** la penalización por rechazo baja de 1.00 a 0.50 y la reputación vuelve a 0.5 tras 30 días sin penalizaciones. Los reportes de un silenciado se crean `ACTIVO` y pasan de inmediato a `RECHAZADO`, respetando la máquina de estados.
6. **Deduplicación por evento:** `reports` emite `ReportDuplicateDetected.v1` y `verification` lo registra como confirmación, en lugar de una llamada directa entre módulos.
7. **Rectángulo geográfico ampliado** a latitud [-16.67, -16.38] y longitud [-68.33, -68.00]. El anterior dejaba fuera Chasquipampa, Ovejuyo, Achumani, Cota Cota, Senkata, Ventilla y el Distrito 7 de El Alto (contrastado con OpenStreetMap).
8. **Parámetros nuevos** (SRS 3.3): límites de reportes y votos, máximo de zonas, distancia máxima para votar (1000 m) y tamaño de celda del mapa de calor.
9. **HU-10 alineada con la Fase 10:** el clasificador marca reportes sospechosos para moderación; no sugiere categorías.
10. **RNF-14 (privacidad)** añadido para dar ID trazable a la regla de no exponer `location` ni `author_id`.

### Otros cambios
- SRS reestructurado según ISO/IEC/IEEE 29148: interesados, restricciones, supuestos, requisitos funcionales con ID (RF-01 a RF-17), interfaces externas y verificación.
- HU-06 a HU-12 con criterios de aceptación Dado/Cuando/Entonces; escenarios añadidos en HU-01 a HU-05.
- Registro de riesgos depurado: se retiran mitigaciones ajenas al stack o de pago (ingesta de redes sociales, límite por IP) y se añaden RSK-08 (PWA en iOS) y RSK-09 (política de teselas de OSM).
- Matriz de trazabilidad con columna de requisito; el bot deja de figurar como módulo.
- RNF-09 sin la carga de 50 req/s, que no estaba en el roadmap.
- Enlaces de esta bitácora cambiados a rutas relativas.

### Criterio de Salida de Fase 0
- [x] SRS con todas las historias Imprescindibles y sus criterios de aceptación.
- [x] Tabla de categorías con TTL y reglas de verificación con valores numéricos.
- [x] RNF ISO/IEC 25010 con umbrales cuantitativos.
- [x] ADR-001 y ADR-002 aprobados por el autor del proyecto.
- [x] Registro de riesgos y DoD publicados.

**Estado:** Fase 0 completada al 100 %. Lista para iniciar la Fase 1 (Base arquitectónica y cadena de calidad).

### Pendientes fuera de los documentos
- La rama del repositorio es `master`; el flujo definido usa `main` (se resuelve en el paso 1 de la Fase 1).
- Actualizar la matriz de marco lógico: Next.js cambia a Vite.

---

## [2026-10-11] — Cierre de Fase 1: Base arquitectónica y cadena de calidad

### Resultado
Un esqueleto que compila, se prueba y se despliega, con la arquitectura hexagonal impuesta por la CI. Versión publicada: `v1.0.0`.

### Qué se construyó
- **Monorepo pnpm** con TypeScript estricto, ESLint (complejidad máxima 10), Prettier, Husky, Commitlint y Vitest con umbrales de cobertura por capa.
- **Paquetes base:** `shared-kernel`, `contracts`, `event-bus` (bus en memoria) y `platform` (configuración validada con Zod, interruptores `FEATURE_<MODULO>`, logger pino, pool de PostgreSQL).
- **Generador de módulos** (`pnpm gen:module`) y los nueve módulos de la arquitectura como esqueletos. El registro de módulos y las referencias de TypeScript se generan con `tools/modules/sync-modules.mjs`.
- **Reglas de arquitectura** en `.dependency-cruiser.cjs`, con una prueba automática que planta siete importaciones prohibidas y exige que todas se detecten.
- **API mínima:** `GET /health` (versión y estado de la base de datos), ID de correlación por solicitud y `ping` por Socket.io cada 5 s.
- **PWA mínima:** mapa Leaflet centrado en La Paz que muestra el último `ping`. JS inicial: 125 KB comprimido.
- **CI** con compuertas independientes: lint, typecheck, arquitectura, duplicación, pruebas con cobertura, build, auditoría y SonarCloud. Dependabot y semantic-release activos.
- **Staging:** API en Render, web en Vercel y base de datos en Neon con PostGIS.

### Evidencia del criterio de salida
- [x] **CI en verde con todas las compuertas activas.** Ejecución en `main` con SonarCloud incluido: compuerta de calidad `OK`, 0 bugs, 0 vulnerabilidades, 0 % de duplicación, 97,5 % de cobertura.
- [x] **Un PR que viola la arquitectura es rechazado.** PR #2 (un dominio importa infraestructura) rechazado por `dominio-solo-shared-kernel`; PR #3 (un módulo importa otro módulo) rechazado por `modulo-no-importa-otro-modulo`. Ambos cerrados sin fusionar.
- [x] **`/health` y el `ping` funcionan en staging.** `https://plataforma-gis-api.onrender.com/health` responde 200 con la base de datos arriba; un cliente recibe el `ping` por WebSocket a través del proxy de Render con el origen de `https://plataformagis-apps.vercel.app`. No hizo falta cambiar a Oracle Cloud.
- [x] **Un módulo se puede apagar y eliminar.** Con un módulo `sandbox` generado con plop: `FEATURE_SANDBOX=false` devuelve 404 y no procesa su evento; al borrar la carpeta y sincronizar, todo compila y las pruebas siguen en verde.

### Hallazgos
- **Error corregido (prueba primero):** al caerse la base de datos, el pool de `pg` emitía un `error` sin oyente y terminaba el proceso. Lo detectó la CI en la prueba de integración de `/health`.

### Desviaciones y decisiones
- **TypeScript 6, no 7:** typescript-eslint aún no admite la serie 7.
- **Auditoría bloqueante solo en producción:** `braces` tiene una vulnerabilidad alta sin versión corregida y entra únicamente por herramientas de desarrollo (plop, semantic-release). La auditoría de desarrollo se ejecuta como paso informativo. Revisar cuando exista un parche.
- **Un solo PR para toda la fase**, en lugar de los cuatro previstos en el plan.
- **Iconos de la PWA:** por ahora un SVG; los PNG definitivos llegan en la Fase 8.

### Pendientes que pasan a la siguiente fase
- **Proteger `main`:** resuelto el mismo día. Una regla exige PR y CI en verde; semantic-release escribe `CHANGELOG.md` con una clave de despliegue que la regla admite como excepción. Comprobado con la publicación de `v1.1.0`.
- **Rama remota `master`:** se conserva por decisión del autor; no afecta al flujo.
- **Alinear la versión de PostgreSQL:** Neon usa la 18 y la imagen local y de pruebas es la 17. Resolver antes de las migraciones de la Fase 3.
- **Contraseña de la base de datos de staging:** se rotará más adelante por decisión del autor.

---

## [2026-10-11] — Cierre de Fase 2: Modelo de dominio

### Resultado
Las reglas de negocio de los módulos Imprescindibles están escritas en TypeScript puro dentro de `domain/`, sin base de datos, HTTP ni frameworks, y probadas contra los valores del SRS.

### Qué se construyó
- **`shared-kernel`:** `GeoPoint` como objeto de valor que rechaza coordenadas fuera del área de servicio y mide distancias; constructores validados de `ReportId`, `UserId` y `CategoryCode`.
- **`contracts`:** los siete eventos de integración versionados, cada uno marcado como público o interno.
- **`identity`:** entidad `User` y puerto `UserRepository`.
- **`reports`:** `Category` con el catálogo del MVP, agregado `Report` con su máquina de estados y extensiones de vigencia, `ExpirationPolicy`, `PrivacyPolicy` y cuatro puertos.
- **`verification`:** `Vote`, `Reputation`, `VerificationPolicy`, `ReputationPolicy` y tres puertos.
- **README** de los tres módulos con su contrato: responsabilidad, eventos, puertos y tablas.

### Evidencia del criterio de salida
- [x] **Cobertura del dominio ≥ 95 %.** Vitest impone el umbral en `**/domain/**` y en `shared-kernel`; la suite pasa con 394 pruebas y una cobertura global del 99,7 % de sentencias y 100 % de líneas.
- [x] **0 dependencias externas en los dominios y en `shared-kernel`.** dependency-cruiser sin violaciones (reglas `dominio-solo-shared-kernel` y `shared-kernel-sin-dependencias`).
- [x] **Puertos y eventos definidos, con README e incluidos en la trazabilidad.** Sección 3 de `trazabilidad.md`.

### Pruebas destacadas
- **Máquina de estados:** las 7 transiciones válidas y las 13 inválidas, generadas desde la tabla de transiciones.
- **Basadas en propiedades (fast-check):** `GeoPoint`, `ExpirationPolicy`, `PrivacyPolicy`, `VerificationPolicy` y la proyección UTM.
- **Proyección UTM 19 Sur:** coincide con `ST_Transform` de PostGIS 3.5 con menos de 1 mm de diferencia en seis puntos del área de servicio.

### Decisiones de diseño (aprobadas en el plan de la fase)
1. **La ubicación pública se calcula en el dominio.** `PrivacyPolicy` usa una proyección UTM 19 Sur propia, sin librerías. El repositorio de la Fase 4 guardará esa ubicación tal cual; se ajustó el punto 6 de la Fase 4 del roadmap.
2. **Audiencia de los eventos.** Los eventos públicos solo llevan `publicLocation`; una prueba impide que incluyan la ubicación real o un usuario. `ReportDuplicateDetected` y `VoteCast` son internos.
3. **La decisión de verificación viaja en `VoteCast.v1`** (`NONE`, `CONFIRM`, `EXTEND`, `RESOLVE`). `verification` nunca modifica un reporte.
4. **Puertos añadidos** a los del roadmap: `UserRepository` y `AuthorStanding`.

### Reglas precisadas al implementar
El SRS no las detallaba; se resolvieron así y conviene revisarlas:
- **Prioridad de las negaciones.** Si un reporte reúne a la vez los umbrales de confirmación y de resolución, se resuelve.
- **Un usuario silenciado no gana reputación** por aciertos o reportes anteriores; solo se recupera por el plazo de 30 días.
- **Redondeo a dos decimales** en reputaciones y sumas de votos, para que los pasos de 0,05 no acumulen error.
- **En el instante exacto de la caducidad el reporte sigue vigente**; caduca cuando esa fecha ya pasó.
- **Borde del área de servicio.** Si el centro de la celda de 200 m cae fuera del rectángulo, la ubicación pública se acota al borde.
- **La descripción del reporte no se modeló.** El roadmap la prevé como paso posterior de la PWA (Fase 8) y el SRS no fija su longitud; se añadirá con su regla cuando se defina.

### Publicación de versiones
El primer PR de la fase publicó `v1.1.0`: semantic-release escribió el `CHANGELOG.md` en `main` protegida con la clave de despliegue, lo que cierra la comprobación que quedó abierta en la Fase 1.

### Pendientes que pasan a la siguiente fase
- **Alinear la versión de PostgreSQL:** resuelto el 2026-10-12. Docker local y las pruebas usan `postgis/postgis:18-3.6`, igual que Neon en staging (PostgreSQL 18.6, PostGIS 3.6). Los vectores de referencia de la proyección UTM son idénticos en PostGIS 3.5 y 3.6.

---

## [2026-10-12] — Cierre de Fase 3: Modelado de datos y persistencia PostGIS

### Resultado
El modelo de dominio de la Fase 2 ya se guarda en PostgreSQL 18 + PostGIS 3.6. Hay un esquema físico versionado, con migraciones reversibles por módulo, y los adaptadores de repositorio que implementan los puertos. Todavía no hay casos de uso ni rutas (Fases 5 y 6) ni consultas espaciales (Fase 4).

### Qué se construyó
- **`platform`:** ejecutor de migraciones (`migrateUp`, `migrateAll`, `revertLast`) con un historial por conjunto, la extensión PostGIS, la tabla `outbox_events` y `appendToOutbox`.
- **`testing`** (paquete nuevo, solo para pruebas): un único contenedor PostGIS por ejecución y una base de datos aislada por archivo de pruebas.
- **`identity`:** tabla `users` y `PgUserRepository`.
- **`reports`:** tablas `categories` (con su semilla) y `reports`, `PostgisReportRepository`, `PgCategoryRepository` y `PgReportUnitOfWork`. El agregado `Report` conserva ahora la clave de idempotencia.
- **`verification`:** tablas `votes` y `reputations`, `PgVoteRepository` y `PgReputationRepository`.
- **`subscriptions`:** dominio mínimo `ZoneSubscription`, tabla `zone_subscriptions` y `PgSubscriptionRepository`.
- **`moderation`:** tabla de auditoría `moderation_actions`.
- **Documentos:** `modelo-datos.puml` (diagrama E-R) y `diccionario-datos.md`.
- **Comandos:** `pnpm db:migrate` y `pnpm db:generate`.

### Evidencia del criterio de salida
- [x] **Diagrama E-R y diccionario de datos publicados.** `docs/modelo-datos.puml` y `docs/diccionario-datos.md`: 8 tablas, con el módulo dueño de cada una.
- [x] **Migraciones reproducibles desde cero en CI.** `apps/api/src/migrations.integration.test.ts` aplica el esquema completo sobre una base vacía en cada ejecución; además cada conjunto se aplica, se revierte y se vuelve a aplicar en su propia prueba. En local, `docker compose up -d` y `pnpm db:migrate` crean las 8 tablas y sus 18 índices.
- [x] **Todos los repositorios pasan las pruebas de integración.** Los siete adaptadores, contra PostGIS real con Testcontainers. La suite completa pasa con 562 pruebas y una cobertura global de 99,6 % de sentencias y 99,8 % de líneas.

### Pruebas destacadas
- **Restricciones de la base de datos:** rechaza un voto duplicado, un estado inválido, una clave de idempotencia repetida, un radio fuera de rango, una reputación fuera de [0, 5], una ubicación con otro sistema de referencia y un rechazo de moderación sin motivo.
- **Atomicidad:** si falla la escritura del evento en el outbox, el reporte tampoco se guarda.
- **Independencia de módulos:** con `FEATURE_SUBSCRIPTIONS=false` su tabla no se crea y el resto del esquema queda completo; encenderlo después añade solo sus tablas.
- **Semilla:** las categorías de la base coinciden con `MVP_CATEGORIES` del dominio.
- **Privacidad (RNF-14):** el repositorio guarda la ubicación pública que entrega el dominio, sin recalcularla.

### Decisiones de diseño (aprobadas en el plan de la fase)
1. **Reversas escritas a mano.** Drizzle Kit solo genera la migración de avance; cada una lleva su `<nombre>.down.sql`.
2. **Un historial de migraciones por módulo** (esquema `drizzle`). Un módulo apagado no ejecuta las suyas.
3. **Sin claves foráneas entre módulos**, aunque el roadmap las mencionaba en `reports.author_id` y `votes`. Se corrigió el texto del roadmap. La única clave foránea es `reports.category_code`, dentro de `reports`.
4. **`outbox_events` y la extensión PostGIS son de `platform`** y se aplican siempre primero.
5. **`idempotency_key` entra al agregado `Report`.** El dominio valida su formato y la base de datos su unicidad; procesar "una sola vez" sigue siendo de la Fase 5.
6. **`subscriptions` se modeló solo en lo mínimo** que pide su tabla; `moderation` solo tiene tabla.
7. **Unidad de trabajo como puerto de la capa de aplicación** (`ReportUnitOfWork`).

### Reglas precisadas al implementar
- **Radio de una zona en metros enteros.** El SRS da el rango (100 a 2000 m) pero no la precisión.
- **Una zona necesita al menos una categoría**, y las repetidas se guardan una sola vez.
- **Zonas y votos son inmutables:** solo se insertan (y las zonas se eliminan).
- **Dos votos simultáneos del mismo usuario:** la clave primaria rechaza el segundo y el adaptador lo traduce al mismo error de dominio que el caso normal (`AlreadyVotedError`).
- **Acciones de moderación:** `RECHAZAR` y `MANTENER`; el motivo es obligatorio solo al rechazar. Revisar al construir la moderación (Fase 10).
- **Índice del outbox:** sobre `created_at` para los eventos sin publicar (el roadmap decía `published_at`), porque se recorren en orden de llegada.

### Hallazgos
- **Drizzle Kit y los tipos espaciales.** Genera `geometry(point)` sin SRID y entrecomilla el tipo `geography`. Las dos migraciones afectadas se corrigieron a mano y lo indican en su primera línea; una prueba verifica que las columnas sean puntos con SRID 4326.
- **PostgreSQL 18 en Docker.** El volumen debe montarse en `/var/lib/postgresql` (no en `.../data`). La alineación de versiones previa solo se había probado con Testcontainers, no con `docker compose`.
- **Puerto local 5433.** El equipo de desarrollo ya tiene un PostgreSQL nativo en el 5432, así que el contenedor se publica en el 5433 (`docker-compose.yml` y `.env.example`).
- **SonarCloud contaba la utilería de pruebas como código de producción.** `packages/testing` se analiza ahora como código de prueba, y las exclusiones de cobertura coinciden con las de Vitest.

### Publicación de versiones
Cuatro PR (#12 a #15). Tras cada fusión se esperó a que terminara el flujo de publicación antes de fusionar el siguiente, y el choque de la Fase 2 no se repitió.

### Pendientes que pasan a la siguiente fase
- **Migrar staging.** Las migraciones no se aplicaron en Neon; se hará cuando la API empiece a usar las tablas (Fase 6), como parte del despliegue.
- **Columna `description` de `reports`:** sigue sin modelarse; se añadirá con una migración cuando el SRS fije su regla.
- **Consultas espaciales** (viewport, cercanía, duplicados, vencidos y zonas que contienen un punto): Fase 4. Los índices GiST ya existen.
- **Límite de 5 zonas por usuario y reputación inicial de un usuario sin fila:** son reglas de los casos de uso (Fase 5 en adelante).
- **Contraseña de la base de datos de staging:** sigue pendiente de rotar por decisión del autor.

---

## [2026-10-12] — Esquema de base de datos en español

### Motivo
A pedido del autor, para leer el modelo de datos con más facilidad: las tablas y columnas pasan a llamarse en español. Las clases, funciones y propiedades del código siguen en inglés; la equivalencia queda en `adapters/schema.ts` de cada módulo (la propiedad `expiresAt` es la columna `caduca_en`).

### Qué cambió
- **Convención:** español sin tildes ni eñes, en `snake_case`; los identificadores llevan el prefijo `id_` y las fechas terminan en `_en`. Los nombres de restricciones e índices siguen al de su tabla.
- **Tablas:**

| Antes | Ahora |
| :--- | :--- |
| `outbox_events` | `eventos_salida` |
| `users` | `usuarios` |
| `categories` | `categorias` |
| `reports` | `reportes` |
| `votes` | `votos` |
| `reputations` | `reputaciones` |
| `zone_subscriptions` | `zonas_suscritas` |
| `moderation_actions` | `acciones_moderacion` |

- **Migraciones regeneradas, no encadenadas.** Como ninguna base con datos las tenía aplicadas (staging sigue sin migrar), se reescribieron las migraciones iniciales en lugar de añadir otras de renombrado. La base local se recreó vacía.
- **Documentos:** `modelo-datos.puml`, `diccionario-datos.md`, la lista de tablas de la Fase 3 y las referencias a columnas de las Fases 4, 7 y 10 del roadmap, la sección 4 de `trazabilidad.md`, el glosario y los README de los módulos.

### Qué no cambió
- Los nombres del SRS y de la API (`location`, `public_location`, `author_id`, `idempotency_key`) se mantienen: son campos del contrato, no columnas.
- Los módulos (`reports`, `identity`...) y sus historiales de migraciones (`drizzle.migrations_reports`) conservan su nombre.
- Las entradas anteriores de esta bitácora usan los nombres antiguos de las tablas.

### Verificación
`pnpm lint`, `pnpm typecheck`, `pnpm depcruise`, `pnpm duplication` y `pnpm test` en verde: 562 pruebas, misma cobertura. `pnpm db:migrate` sobre la base local crea las 8 tablas y los 18 índices con los nombres nuevos.

## [2026-10-12] — Código en español

### Motivo
A pedido del autor, para leer todo el proyecto en español: clases, funciones, variables, eventos y campos del contrato pasan a llamarse en español. Es el "pedido expreso" que la regla de idioma de `CLAUDE.md` exigía para renombrar el código anterior a la Fase 4.

### Qué cambió
- **Núcleo y plataforma:** `GeoPoint` → `PuntoGeo`, `DomainError` → `ErrorDeDominio`, `EventBus` → `BusDeEventos`, `ModuleDefinition` → `DefinicionDeModulo` (`name`, `register` → `nombre`, `registrar`), `AppConfig` → `ConfigApp`, `appendToOutbox` → `agregarASalida`, entre otros.
- **Dominio de los módulos:** `Report` → `Reporte`, `User` → `Usuario`, `Vote` → `Voto`, `Reputation` → `Reputacion`, `ZoneSubscription` → `ZonaSuscrita`; sus métodos y propiedades (`findById` → `buscarPorId`, `expiresAt` → `caducaEn`, `markConfirmed` → `marcarConfirmado`) y sus repositorios.
- **Eventos de integración:** `ReportCreated.v1` → `ReporteCreado.v1`, `ReportConfirmed` → `ReporteConfirmado`, `ReportResolved` → `ReporteResuelto`, `ReportExpired` → `ReporteCaducado`, `ReportRejected` → `ReporteRechazado`, `ReportDuplicateDetected` → `ReporteDuplicadoDetectado`, `VoteCast` → `VotoEmitido`.
- **Campos de los eventos:** `reportId` → `idReporte`, `expiresAt` → `caducaEn`, `status` → `estado`, `reason` → `motivo`, `voterId` → `idVotante`, `value`/`weight` → `valor`/`peso`, `latitude`/`longitude` → `latitud`/`longitud`, y el sobre (`type`, `occurredAt`, `payload` → `tipo`, `ocurridoEn`, `contenido`). La audiencia pasa a `'publico'`/`'interno'` y la decisión de verificación a `NINGUNA`/`CONFIRMAR`/`EXTENDER`/`RESOLVER`.
- **Resultado:** `Result` → `Resultado` con `exitoso`/`valor` en lugar de `ok`/`value`. Los códigos de error estables (`INVALID_TRANSITION` → `TRANSICION_INVALIDA`, etc.) también están en español.
- **Aplicaciones:** `buildApp` → `construirApp`, `attachRealtime` → `adjuntarTiempoReal`; el evento `ping` lleva `{ secuencia, en }`; `MapView` → `VistaMapa`, `PingStatus` → `EstadoDePing`.
- **Generador de módulos:** la plantilla y `sync-modules.mjs` producen `<modulo>Modulo: DefinicionDeModulo` (por ejemplo `reportsModulo`) y la lista `modulos`.

### Qué no cambió
- Los campos del contrato del SRS: `location`, `publicLocation` (`public_location`), `authorId` (`author_id`), `idempotencyKey` (`idempotency_key`).
- Los nombres de los módulos, sus carpetas, `@gis/module-*` y `FEATURE_<MODULO>`; lo que imponen las librerías (Fastify, Socket.io, React, Leaflet, Drizzle, Zod); las variables de entorno; `/health`; los eventos `connect` y `disconnect` de Socket.io.
- Los nombres de archivo (`report.ts`, `vote.ts`...), las tablas y las columnas.
- Las entradas anteriores de esta bitácora y el `CHANGELOG.md` conservan los nombres antiguos.

### Decisión sobre los eventos
Los eventos se renombraron dentro de `v1` y no se creó una `v2`: todavía no hay datos en producción ni consumidores externos, así que no hay filas ni clientes que migrar. Una base local con filas en `eventos_salida` guarda el nombre anterior en `tipo`; basta vaciarla.

### Verificación
`pnpm lint`, `pnpm typecheck` y `pnpm test` en verde: 562 pruebas.

## [2026-10-12] — Fase 4: core geoespacial

### Qué se hizo
- **Consultas espaciales de `reports`** en `RepositorioDeReportes` y su adaptador PostGIS: `buscarEnVentana`, `buscarCercanos`, `buscarDuplicado` y `buscarCaducados`.
- **Mapa de calor** en `heatmap`: puerto `ConsultaDeMapaDeCalor` y adaptador `ConsultaMapaCalorPg` con `ST_SnapToGrid`; solo publica celdas con al menos 3 reportes.
- **Suscriptores** en `subscriptions`: `RepositorioDeSuscripciones.buscarSuscriptores(punto, categoria)`.
- **Celdas geohash** en `shared-kernel`: `celdaDe` y `celdasQueCubren`, sin librería. Coinciden con los vectores publicados y con `ST_GeoHash` de PostGIS.
- **Medición:** `pnpm seed:load` carga 100.000 reportes y 5.000 zonas sintéticos y reproducibles; `pnpm perf:espacial` mide cada consulta, también en su peor caso, y archiva su plan en `docs/rendimiento/consultas-espaciales.md`.

### Decisiones
1. **`heatmap` lee la tabla `reportes` directamente (ADR-003).** Es una excepción acotada al ADR-001: solo `SELECT`, solo columnas públicas y solo agregados. La decidió el autor frente a mover la consulta a `reports` o esperar a una tabla propia alimentada por eventos.
2. **Índices (migración `0002_indices_de_consulta` de `reports`).** Se añade `reportes_ubicacion_geography_idx`, porque `ST_DWithin` en metros trabaja sobre `geography`, y `reportes_creado_en_idx`, para servir primero los reportes recientes y los rangos de fechas. Se elimina `reportes_ubicacion_idx`, que ninguna consulta usaba.
3. **`buscarSuscriptores` acota primero con el radio máximo (2000 m).** El radio de cada zona es una columna y el índice GiST solo acelera una distancia constante; después se aplica el radio propio de la zona.
4. **La ventana pública devuelve `ReportePublico`,** una proyección sin ubicación real ni autor. Su campo se llama `publicLocation`, como en el agregado y en el SRS.
5. **`buscarEnVentana` exige los estados y un límite de filas.** Sin estados lanza un error: una lista vacía no puede significar "todos", porque incluiría los rechazados. Devuelve los más recientes primero. `buscarCercanos` solo devuelve reportes vigentes y también lleva límite.
6. **La cuadrícula del mapa de calor es fija para toda la ciudad** y la ventana se amplía a celdas enteras. Si la cuadrícula dependiera de la ventana, moverla unos metros cambiaría los conteos y permitiría aislar un reporte pese al umbral de 3.
7. **El mapa de calor cuenta todos los reportes salvo los `RECHAZADO`,** también los caducados y resueltos: es un mapa histórico por rango de fechas. La celda mide entre 100 m y 5000 m.
8. **Las celdas geohash van en `shared-kernel`,** no en `reports`: las usará la capa de tiempo real de la Fase 7 sin importar ningún módulo. `celdasQueCubren` rechaza un área que necesite más de 2.500 celdas.
9. **Los módulos exportan sus adaptadores desde `index.ts`** (`RepositorioReportesPostgis`, `RepositorioSuscripcionesPg`, `ConsultaMapaCalorPg`) para que la raíz de composición los construya.
10. **Tiempos de espera de la suite:** `pnpm test` da 20 s por prueba y 30 s por preparación. Con más archivos de integración creando su base de datos a la vez, los 5 s y 10 s por defecto no alcanzaban.

### Revisión antes del cierre
Una revisión de la primera versión encontró y corrigió: la ventana devolvía rechazados con la lista de estados vacía; la ventana y la cercanía no tenían tope de filas; la cuadrícula del mapa de calor se movía con la ventana; `ReportePublico` usaba `ubicacionPublica` en lugar de `publicLocation`; el mapa de calor no se probaba contra el esquema real en la CI (ahora `apps/api/src/mapa-calor.integration.test.ts`); y quedaba un índice sin uso. Al medir los peores casos apareció además un recorrido completo de la tabla en la ventana y en el mapa de calor de toda la ciudad, que resolvió `reportes_creado_en_idx`.

### Resultado de la medición
Con 100.000 reportes y 5.000 zonas en el PostGIS local (PostgreSQL 18.6, PostGIS 3.6.4), las nueve mediciones usan índice. El p95 más alto es el del mapa de calor de toda el área de servicio en los últimos 30 días: 40,5 ms, frente al máximo de 100 ms. El detalle y los planes están en `docs/rendimiento/consultas-espaciales.md`.

### Pendiente para fases siguientes
- `buscarCercanos` la pide el roadmap, pero ninguna historia la consume todavía.
- Un mapa de calor de toda la ciudad con un rango de fechas que abarque casi toda la historia recorrerá la tabla completa: ningún índice lo evita y es el plan correcto. El caso de uso de la Fase 5 debe acotar el rango.
- La medición es de un solo cliente; la prueba de carga con k6 es de una fase posterior.
- Los casos de uso que llaman a estas consultas (`CreateReport`, `ExpireReports`, `GetHeatmap`, `NotifySubscribers`) son de la Fase 5.

## [2026-10-14] — Fase 5: casos de uso

### Qué se hizo
- **Casos de uso** en `application/` de cada módulo, cada uno una clase con `ejecutar(entrada)`, entrada validada con Zod y puertos por constructor:
  - `identity`: `RegistrarDispositivo`.
  - `reports`: `CrearReporte`, `ListarReportesEnVentana` y `CaducarReportes`.
  - `verification`: `ConfirmarReporte` y `NegarReporte`.
  - `subscriptions`: `SuscribirZona` y `EliminarZona`.
  - `heatmap`: `ObtenerMapaDeCalor`.
  - `moderation`: `RechazarReporte`.
- **Manejadores de eventos** (`manejar(evento)`), que es como se encadenan los módulos:
  - `RegistrarConfirmacionPorDuplicado`, `AplicarDecisionDeVerificacion`, `AplicarRechazoDeModeracion` y `AjustarReputacionPorDesenlace`;
  - `NotificarSuscriptores`, que solo escucha `ReporteCreado`.
- **Piezas comunes:**
  - `shared-kernel`: errores de aplicación tipados (`ErrorDeAplicacion` y sus cinco subclases, con `aErrorDeAplicacion` para traducir errores de dominio) y los puertos `LimitadorDeFrecuencia` y `GeneradorDeId`, que antes estaba en `reports`.
  - `contracts`: `crearEvento`, `leerContenido` y `validarEntrada`.
  - `platform`: `esClaveDuplicada`.
  - `testing`: los dobles `RelojFijo`, `GeneradorDeIdSecuencial` y `LimitadorEnMemoria`.
- **Eventos nuevos:** `ReporteExtendido.v1`, que es público (el agregado ya lo producía y faltaba en el contrato), y `RechazoDeModeracion.v1`, que es interno.
- **Adaptadores nuevos:**
  - `UnidadDeTrabajoVotoPg` y `UnidadDeTrabajoModeracionPg`.
  - `UnidadDeTrabajoReportePg` ahora también registra eventos sin reporte y traduce la clave de idempotencia repetida a un conflicto.
  - `moderation` estrena su dominio: `AccionDeModeracion`.
- **Raíz de composición:** `apps/api/src/composicion/puentes.ts` conecta los puertos entre módulos (`ConsultaDeReporte`, `ConsultaDeAutor`, `ReputacionDelAutor`). `apps/api/src/casos-de-uso.integration.test.ts` encadena los módulos reales sobre PostGIS con un despachador mínimo del outbox.

### Decisiones y cambios respecto al roadmap
1. **Nombres en español:** `ejecutar(entrada)` en lugar de `execute(input)`, y los casos de uso con nombres en español (`CrearReporte`, `CaducarReportes`, etc.). El roadmap de la Fase 5 quedó actualizado; las fases siguientes se renombrarán al planificarlas.
2. **`NotificarSuscriptores` solo reacciona a `ReporteCreado`**, por decisión del autor: el roadmap decía "o `ReporteConfirmado`", pero HU-08 exige un solo aviso por reporte y `ReporteConfirmado.v1` no trae categoría ni ubicación. Vive en `subscriptions`, dueño de las zonas, y busca con la ubicación pública, la única que viaja en el evento.
3. **La reputación se ajusta con el desenlace, no con la decisión.** `AjustarReputacionPorDesenlace` escucha `ReporteConfirmado`, `ReporteResuelto` y `ReporteRechazado`: si `reports` no llega a aplicar una decisión, porque el reporte caducó entre medio, nadie gana ni pierde reputación.
4. **El rechazo de un moderador viaja por evento.** `RechazarReporte` vive en `moderation`, que es un módulo opcional con su interruptor, guarda la auditoría y emite `RechazoDeModeracion.v1`; `reports` aplica el cambio de estado. El rol del actor llega en la entrada, desde la credencial de la Fase 6.
5. **Idempotencia antes que el límite:** un reenvío con la misma clave devuelve el resultado original sin consumir cupo. Si dos envíos llegan a la vez, la restricción única decide y el perdedor devuelve el reporte ganador. Una clave usada por otro usuario es un conflicto.
6. **Autor silenciado (SRS 3.2.7):** su reporte se guarda `RECHAZADO` sin ningún evento, y la respuesta, incluso al reenviarlo, se lo muestra `ACTIVO`: no recibe aviso.
7. **Mapa de calor acotado a 90 días** por consulta, tal como pedía la nota de la Fase 4, con celda de 250 m por defecto.
8. **Errores de aplicación en `shared-kernel`:** son tipos sin dependencias que usan todos los módulos. Zod queda fuera, en `contracts`, que ya dependía de él.
9. **Los manejadores son idempotentes ante una transición imposible o un voto repetido**, porque el despachador de la Fase 7 entregará cada evento al menos una vez.

### Verificación
`pnpm lint`, `pnpm typecheck`, `pnpm depcruise` (sin violaciones), `pnpm duplication` (0,54 %) y `pnpm test` en verde: 95 archivos y 953 pruebas, con Docker. La cobertura global es de 99,5 % y la de cada carpeta `application/`, de 98 % o más.

### Pendiente para fases siguientes
- **`AjustarReputacionPorDesenlace` no es idempotente.** Si el despachador de la Fase 7 entrega dos veces el mismo `ReporteConfirmado`, el premio se aplica dos veces. Hace falta registrar los eventos ya procesados (una bandeja de entrada por manejador) al implementar la entrega "al menos una vez".
- **Límite de zonas por usuario:** se comprueba leyendo y luego guardando, así que dos altas simultáneas podrían dejar 6 zonas. Es aceptable para el piloto; si importa, se resuelve con un bloqueo o un conteo en la base.
- **Adaptadores pendientes:** el `LimitadorDeFrecuencia` real (`@fastify/rate-limit`, Fase 6) y el `EnviadorDeNotificaciones` de log (Fase 7). Los manejadores se registran en el bus con el despachador de la Fase 7.
- `buscarCercanos` sigue sin consumidor: lo usará `/cerca` del bot (Fase 9).

## [2026-10-17] — Fase 6: API REST y seguridad

### Qué se hizo
- **Rutas `/v1`** en `apps/api/src/http/rutas/v1.ts`, delgadas: validan con el contrato, llaman al caso de uso y traducen el resultado.
  - `dispositivos`, `reportes`, `reportes/:id/confirmar` y `/negar`;
  - `mapa-calor`, `suscripciones` y `moderacion/reportes/:id/rechazar`, que solo se registran si su módulo está activo.
- **Contrato HTTP** en `packages/contracts/src/http.ts` (Zod). Valida las solicitudes, serializa las respuestas y genera el OpenAPI 3.1, publicado en `/docs` y `/docs/json` con `fastify-type-provider-zod` y `@fastify/swagger`.
- **Cliente `@gis/api-client`:**
  - `pnpm gen:api` escribe `openapi.json`, y `openapi-typescript` genera los tipos;
  - `crearClienteApi` usa `openapi-fetch` y agrega el token.
- **Raíz de composición** en `apps/api/src/composicion/casos-de-uso.ts`: el único lugar que instancia adaptadores. `main.ts` solo lee la configuración, compone y arranca.
- **Seguridad:**
  - JWT HS256 con `jose`, con expiración y rotación de clave (`JWT_SECRET_ANTERIOR`);
  - `@fastify/helmet`, CORS restringido a la PWA y cuerpo de hasta 16 KB;
  - `@fastify/rate-limit` por IP y `LimitadorDeFrecuenciaEnProceso` por usuario;
  - errores RFC 7807 y apagado ordenado con tiempo máximo.
- **Staging:**
  - `render.yaml` aplica las migraciones al arrancar, activa `heatmap`, `subscriptions` y `moderation`, y declara `JWT_SECRET`;
  - el flujo `ZAP` escanea staging tras cada versión;
  - `tools/carga/api-basica.js` es el escenario de k6.

### Decisiones y cambios respecto al roadmap
1. **Rutas, parámetros y campos en español**, por decisión del autor: `/v1/reportes`, `bbox`, `categorias`, `desde` y `hasta`. Se conservan `publicLocation` (contrato del SRS) y la cabecera estándar `Idempotency-Key`. `bbox` se escribe `lonMin,latMin,lonMax,latMax`.
2. **Dos niveles de límite.** `@fastify/rate-limit` no puede ser el adaptador de `LimitadorDeFrecuencia`, porque limita solicitudes y no claves arbitrarias. Por eso protege la API por IP (300 por minuto), y los límites de 5 reportes y 30 votos por usuario usan un adaptador en memoria del proceso. Basta con una instancia; con varias haría falta un almacén común.
3. **El rol viaja en el token.** `RechazarReporte` lo valida. Un ascenso a moderador surte efecto al renovar el token (24 h como máximo).
4. **Configuración HTTP aparte** (`cargarConfigHttp`). `JWT_SECRET` es obligatorio solo en producción, así las migraciones y el desarrollo local no lo necesitan.
5. **Migraciones en Render con `tsx`** (`pnpm db:migrate` antes de arrancar). Empaquetadas con `tsup` no encontrarían las carpetas `migrations` de los módulos.
6. **`POST /v1/reportes` responde 201 con `CREADO` y 200 con `DUPLICADO` o `PROPIO_EXISTENTE`.** El rechazo de un moderador responde 202, porque `reports` lo aplica al procesar el evento.
7. **Versión del contrato fija (`1.0.0`)** en el OpenAPI, para que el documento no cambie en cada despliegue.

### Verificación local
- `pnpm lint`, `typecheck`, `depcruise` (sin violaciones), `duplication` (0,45 %) y `test` pasan: 99 archivos y 1007 pruebas, con Docker. La cobertura global es del 99 %.
- La API compilada responde `/health`, el registro con JWT, `/docs` y las cabeceras de seguridad.
- k6 contra la API local: 382 solicitudes, 0 fallidas, p95 global de 12,7 ms. La medición que cuenta para el criterio de salida es la de staging.

### Cierre en staging (2026-10-17)
Con `v2.3.0` desplegada en Render y Neon migrado al arrancar. El detalle está en `docs/rendimiento/api-staging.md`.
- **ZAP baseline:** 0 hallazgos altos.
- **k6:** 344 solicitudes, 0 fallidas y p95 global de 245 ms (máximo 300 ms). El registro de dispositivo da 481 ms de p95, pero con solo 4 muestras, y no se repite por usuario.

### Pendiente
- **Avisos medios de ZAP en `/docs` (Swagger UI):** CSP con comodín y sin directiva de respaldo, y la versión de su bundle de JavaScript. Revisarlos o restringir `/docs` en producción (Fase 12).
- **Cabeceras `Permissions-Policy` y `Cross-Origin-Embedder-Policy`:** las marca ZAP como hallazgo bajo.
- **Hasta el despachador de la Fase 7,** un voto queda registrado, pero el estado del reporte no cambia: los eventos esperan en el outbox.

## [2026-10-17] — Fase 7: tiempo real y fiabilidad de eventos

### Qué se hizo
- **Entrega fiable de eventos** en `platform`:
  - `BusDeEventosConSalida` implementa el puerto `BusDeEventos`, que ahora pide un nombre estable por manejador.
  - `DespachadorDeSalida` entrega el outbox al menos una vez, con `FOR UPDATE SKIP LOCKED`.
  - La migración `0002_entrega_de_eventos` añade `intentos`, `ultimo_error` y `proximo_intento` al outbox, y la bandeja de entrada `eventos_procesados`.
- **Reacciones entre módulos conectadas** en `apps/api/src/composicion/manejadores.ts`: decisión de voto, rechazo de moderación, confirmación por duplicado, reputación y aviso a suscriptores (que por ahora va al log).
- **Tiempo real** en `apps/api/src/tiempo-real/`:
  - el handshake exige el JWT de la API;
  - `viewport:actualizar` pone al cliente en las salas `celda:<geohash>` de su ventana, con precisión 6 y, si la ventana es grande, 5;
  - los eventos públicos se emiten a la celda de la ubicación pública del reporte;
  - `connectionStateRecovery` cubre desconexiones de hasta 2 minutos.

  Se retiró el `ping` de la Fase 1.
- **Caducidad automática:** `ProgramadorDeTareas` ejecuta `CaducarReportes` cada 60 s.
- **`pnpm carga:difusion`** mide la latencia de difusión con 500 clientes.

### Decisiones y cambios respecto al roadmap
1. **Bandeja de entrada por manejador** (`eventos_procesados`). Resuelve el pendiente de la Fase 5: si un manejador falla, el evento se reintenta solo para él, sin repetir a los demás. Solo puede haber un duplicado si el proceso muere entre el éxito de un manejador y su registro.
2. **Reintentos con espera exponencial** (2^n s, hasta 5 min). A los 10 intentos el evento se descarta con su error, para que un evento envenenado no bloquee la cola.
3. **Entrega en paralelo por reporte.** Con la carga sintética local, una ráfaga de 20.000 caducidades retrasó 20 s los `ReporteCreado` nuevos (bloqueo en cabeza de cola). Ahora un lote se agrupa por reporte: los eventos de un mismo reporte van en orden y los de reportes distintos, en paralelo, hasta 8 a la vez. Los entregados se marcan con una sola escritura.
4. **El publicador busca la ubicación pública del reporte** para los eventos que no la traen (`ReporteConfirmado`, `ReporteCaducado`, etc.), en lugar de crear versiones nuevas de esos eventos.
5. **`setInterval` en vez de `node-cron`**, porque para un intervalo fijo no hace falta otra dependencia. **Script propio en vez de Artillery**, porque medir desde el POST de un cliente hasta la recepción en otros exige lógica que su motor no tiene.
6. **El socket exige token**, por decisión del autor.
7. **La recuperación de Socket.io necesita que el cliente ya haya recibido algún paquete.** La PWA debe pedir `GET /v1/reportes` al reconectar si `socket.recovered` es `false`.

### Verificación local
- `pnpm carga:difusion` contra la API local: 500 clientes, 20 reportes, 1000 de 1000 entregas, 0 a otras zonas, p95 de 263 ms.

### Cierre en staging (2026-10-17)
Con `v2.4.0` desplegada y el monitor de UptimeRobot activo. El detalle está en `docs/rendimiento/difusion-staging.md`.
- **Difusión con 500 clientes:** 1000 de 1000 entregas, 0 a otras zonas, p95 de 524 ms (máximo 2 s).
- **0 eventos perdidos al reiniciar:** prueba automática del despachador.
- **Caducidad automática:** el reporte de prueba (TTL de 120 min) pasó solo a `CADUCADO` y su `ReporteCaducado` llegó por WebSocket menos de un minuto después del vencimiento.

### Pendiente
- **`apps/web` sigue esperando el `ping`,** que ya no existe. La PWA se rehace sobre el protocolo nuevo en la Fase 8.
- **Escalar a varias instancias** exigiría el adaptador de Redis para Socket.io y un limitador compartido.

## [2026-10-18] — Fase 8a: PWA, identidad visual, mapa en vivo y reporte sin conexión

### Qué se hizo
- **Proceso de diseño con impeccable:**
  - `apps/web/PRODUCT.md` recoge la verdad del producto;
  - la dirección visual se eligió en tres rondas de decisión;
  - el autor fijó **«Señalética de Mi Teleférico»**: cada categoría es una línea de color y cada reporte, una estación;
  - el contrato de dirección está en `apps/web/.impeccable/surfaces/mapa.md`, y el sistema construido, en `apps/web/DESIGN.md`.
- **PWA nueva en `apps/web`** (reemplaza el esqueleto del `ping` de la Fase 1), organizada en `domain`, `services`, `features` y `ui`:
  - sesión anónima con token en IndexedDB;
  - mapa Leaflet con carga por ventana y agrupación de marcadores (`leaflet.markercluster`);
  - tiempo real por celdas con recuperación;
  - panel «Cerca de ti» como diagrama de línea;
  - reporte en dos toques;
  - cola sin conexión con Background Sync.
- **Service worker** con Workbox (`injectManifest`): precaché de la app y caché de teselas de OSM limitada a 400 entradas y 7 días.
- **Revisión final de impeccable:** veredicto «corregir», con seis correcciones, todas aplicadas:
  - sin GPS el panel se titula «En esta zona» y mide desde el centro del mapa;
  - teselas en gris;
  - zoom solo en escritorio, con botones de 48 px;
  - diagrama de 4 filas más «y N más»;
  - una estación en lugar del «+» del botón;
  - sin halo en el indicador en vivo.

### Decisiones
1. **Nombre y alcance:** «Alerta La Paz y El Alto» («Alerta LP»). La descripción y la foto del reporte pasan a la Fase 10, con la moderación. La Fase 8 se entrega en tres PR (8a, 8b y 8c).
2. **Token en IndexedDB y no en `localStorage`,** porque el service worker lo necesita para enviar la cola en segundo plano.
   - No hay riesgo de CSRF, porque va en la cabecera.
   - El de XSS se acota sin `innerHTML` de datos externos (la estación es SVG propio) y con una CSP estricta, prevista para la 8c.
3. **Un 4xx sale de la cola y se informa; un 5xx o la falta de red la dejan pendiente.** La `Idempotency-Key` hace seguro cualquier reenvío.
4. **Orden estricto de la cola** con un número monótono. Las pruebas encontraron que dos reportes guardados en el mismo milisegundo podían enviarse fuera de orden.
5. **Fuente Atkinson Hyperlegible Next,** alojada con la app: muy legible al sol y para personas mayores (`PRODUCT.md`).

### Verificación
- 55 pruebas de la web, con axe-core en el panel y en la hoja.
- JS inicial: 157 KB comprimidos, más 2 KB de `workbox-window`; service worker de 9 KB.
- Recorrido en Chrome (móvil 390×844 y escritorio) contra la API local, con una ronda de capturas y una de confirmación.

### Pendiente
- **8b:** detalle y votos, aviso «¿Sigue ahí?», filtros, mapa de calor y zonas.
- **8c:**
  - Web Push con su backend e instalación en iPhone;
  - iconos PNG (en esta máquina no hay conversor de imágenes);
  - Playwright contra staging y Lighthouse CI.

## [2026-10-18] — Fase 8b: votos, «¿Sigue ahí?», filtros, mapa de calor y zonas

### Qué se hizo
- **Backend mínimo:** `GET /v1/suscripciones` (caso de uso `ListarZonas` del módulo `subscriptions`) para listar las zonas propias, que la HU-07 pide y la API no ofrecía. Contrato regenerado con `pnpm gen:api`.
- **Detalle del reporte (HU-03):** se abre al tocar una estación del mapa o una fila del panel. Muestra el estado, la distancia, desde cuándo y hasta cuándo se ve, y los botones «Sigue ahí» / «Ya no está» con la posición del momento. Se cierra con un aviso si el reporte deja el mapa.
- **Memoria del dispositivo** en IndexedDB (almacén v2, con migración desde la v1): reportes propios, votados y por los que ya se preguntó. Evita ofrecer votos que la API rechazaría sin exponer nunca `author_id`.
- **«¿Sigue ahí?» automático:**
  - solo con el permiso de ubicación ya concedido y la app visible;
  - una tarjeta sobre el mapa ante un reporte a menos de 150 m, una sola vez por reporte;
  - el mapa se desplaza para dejar la estación a la vista.
- **Filtros** por línea y por antigüedad (1 hora, 3 horas, hoy), en el cliente y recordados en `localStorage`. La franja de la red raya las líneas ocultas y el panel dice cuántos incidentes esconden.
- **Historial (HU-06):** interruptor «Ahora / Historial» con el mapa de calor de `GET /v1/mapa-calor` (7, 30 o 90 días). `leaflet.heat` se carga bajo demanda, en un chunk aparte de 2 KB.
- **Zonas (HU-07):** lista, eliminación con confirmación y editor con mira fija, radio deslizante (100–2000 m) y líneas a elegir. Las zonas guardadas se dibujan con trazo discontinuo.
- **Revisión de acabado de impeccable:** veredicto «corregir», con ocho correcciones, todas aplicadas:
  - la tarjeta pasa abajo del mapa, sin tapar sus herramientas;
  - las fichas del editor ya no usan el estado de la estación para encendido o apagado;
  - la mira es una cruz y no un anillo (el anillo es solo del reporte);
  - rótulos de sección y botones primarios unificados;
  - distancia también sin GPS;
  - el aviso viejo de ubicación se borra al llegar una posición.

### Decisiones
1. **Los votos no se encolan sin conexión:** dependen de dónde está la persona en ese momento (la API exige 1 km o menos).
2. **Filtros en el cliente**, sobre la lista de la caché: no vuelven a pedir datos y los eventos en vivo siguen llegando.
3. **El calor usa solo la escala de tinta:** los colores de línea ya significan una categoría. La intensidad de cada celda es su puesto entre todas (percentil), porque con recuentos parecidos la escala lineal daba un velo uniforme.
4. **El filtro está en el mapa y no en el panel:** afecta a las dos capas, y en el teléfono el panel no tenía ancho para un botón más.
5. **El aviso automático nunca pide el permiso de ubicación** por su cuenta.

### Verificación
- La batería completa en verde, con axe-core en cada hoja nueva.
- JS inicial: 166 KB comprimidos.
- Recorrido en Chrome (móvil 390×844 y escritorio) contra la API local con semillas, y una ronda de revisión de acabado con recaptura y confirmación.

### Pendiente (8c)
- Web Push con su backend y los avisos reales de las zonas.
- Ayuda para instalar e iconos PNG.
- Playwright contra staging, Lighthouse CI y las casillas del roadmap.

## [2026-10-19] — Fase 8c: avisos Web Push, instalación y verificación

### Qué se hizo
- **Módulo `notifications`** (antes un esqueleto vacío):
  - entidad `SuscripcionPush`, tabla `suscripciones_push` con su reversa, casos de uso para registrar, eliminar y enviar el aviso, y adaptadores `RepositorioSuscripcionesPushPg` y `EmisorWebPush` (librería `web-push` con VAPID);
  - interruptor `FEATURE_NOTIFICATIONS`; sin él o sin las claves VAPID, los avisos vuelven al log.
- **Raíz de composición:** `EnviadorDeNotificacionesPush` une `subscriptions` (a quién avisar) con `notifications` (cómo enviar) sin que un módulo importe al otro.
- **Rutas:** `GET /v1/notificaciones/clave-publica`, `POST` y `DELETE /v1/notificaciones/push`. Contrato y cliente regenerados.
- **PWA:**
  - activar y desactivar los avisos en «Mis zonas»;
  - el service worker muestra el aviso y, al tocarlo, abre la app en el reporte;
  - ayuda para instalar (aviso del navegador en Android y escritorio, pasos de Safari en iPhone) y oferta única en el panel;
  - iconos PNG (192, 512, maskable y `apple-touch-icon`) generados con `@resvg/resvg-js`, y manifiesto completo;
  - CSP y cabeceras de seguridad en `apps/web/vercel.json`.
- **Verificación:**
  - Playwright (`apps/web/e2e/`) por historia, con axe-core en el navegador real, y el flujo `.github/workflows/e2e.yml` contra staging después de cada Release;
  - Lighthouse CI y el presupuesto de JS en cada PR (`ci.yml`, `lighthouserc.json`, `tools/presupuesto/js-inicial.mjs`).

### Decisiones
1. **`EnviarAvisoPush` no lanza ante un envío fallido:** solo los cuenta. Si lanzara, el manejador del evento se reintentaría y repetiría el aviso a quienes sí lo recibieron. Las suscripciones vencidas (404 o 410) se borran.
2. **La clave VAPID pública la da la API**, así la web no necesita otra variable por entorno.
3. **Playwright usa el Chromium completo sin interfaz:** el mínimo (`headless-shell`) deniega siempre las notificaciones.
4. **La prueba de HU-08 simula solo `pushManager.subscribe`:** un navegador automatizado no puede hablar con el servicio push real (FCM). El permiso, el alta y la baja contra la API son reales; la entrega se prueba en el backend con un emisor falso.
5. **Teselas iniciales precargadas:** la primera tesela del mapa era el LCP (3,7 s, Performance 87). El build calcula las teselas del centro de La Paz en zoom 15 y las precarga sin `crossorigin`, igual que Leaflet, para reutilizarlas. El LCP pasó a 3,0 s y Performance a 93.
6. **Lighthouse 12 ya no tiene la categoría PWA:** que la app sea instalable lo comprueba Playwright (manifiesto, iconos y service worker).
7. **CSP con `style-src 'unsafe-inline'`:** React (variables CSS en `style`) y Leaflet escriben estilos en línea. Los scripts quedan solo en `'self'`.
8. **Las pruebas E2E reportan en un punto al azar de la ciudad,** para no chocar con reportes vigentes de corridas anteriores (duplicados).

### Verificación
- 1209 pruebas en verde, con integración contra PostGIS; lint, typecheck, depcruise y duplicación del 0,7 %.
- Playwright local contra el build y la API local: 8 de 8.
- Lighthouse local: Performance 93 y Accesibilidad 100. JS inicial: 164 KB comprimidos.

### Pendiente
- Crear las claves VAPID de staging en Render (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT`) y `FEATURE_NOTIFICATIONS=true`.
- Primera corrida de `e2e.yml` contra staging, después del merge, y el PR de cierre de la Fase 8 con las casillas del roadmap.

### Cierre en staging (2026-10-19)
Con `v2.7.1` desplegada en Render (API) y en Vercel (web).
- **Playwright contra staging** ([corrida](https://github.com/HerlanCh/PlataformaGIS/actions/runs/39180148362)): 8 de 8 en 27 s. La web de producción de Vercel contra la API de Render:
  - HU-01 y HU-02: otro navegador ve el reporte llegar en vivo;
  - HU-03: el aviso a menos de 150 m y el voto;
  - HU-05: 3 reportes sin conexión y exactamente 3 en la API al volver la señal (0 perdidos y 0 duplicados);
  - HU-06, HU-07 y HU-08;
  - que la app sea instalable y axe-core en la pantalla y las hojas.
- **Lighthouse CI** (en cada PR, sin las teselas de OSM): Performance ≥ 90 y Accesibilidad 100. El JS inicial pesa 149 KB comprimidos.
- **ZAP baseline** sobre `v2.7.1`: sin hallazgos altos.
- **CSP y cabeceras de seguridad** activas en la web de producción (`apps/web/vercel.json`).

### Incidente: la v2.7.0 no arrancó en Render
- **Qué pasó:** `tsup` empaqueta `web-push`, una librería CommonJS que usa `require("crypto")`. En el bundle ESM `require` no existe, y la API falló al cargar con `Dynamic require of "crypto" is not supported`.
  - Render mantuvo la v2.6.0, así que staging no se cayó.
  - La corrida E2E y el ZAP esperaron la versión nueva sin llegar a probar nada.
- **Por qué no se vio antes:** en desarrollo, en las pruebas y en la CI la API corre desde el código fuente con `tsx`; nada arrancaba el bundle construido.
- **Corrección (v2.7.1):** un `banner` en `apps/api/tsup.config.ts` crea `require` con `createRequire(import.meta.url)`.
- **Prevención:** la CI tiene un paso nuevo, «Arranque del bundle de la API» (`tools/arranque/api.mjs`). Arranca el bundle sin variables de entorno y exige que llegue a validar la configuración. Contra el bundle roto falla con el mismo error que Render.

### Fase 8 cerrada
Se cumplen los tres criterios de salida del roadmap: las historias del frontend aprobadas en Playwright contra staging, 0 reportes perdidos sin conexión y el presupuesto de Lighthouse.

### Pendiente para fases siguientes
- **Entrega real de un aviso push en un teléfono:** la prueba automática simula solo el servicio push del navegador. Probarlo a mano en Android e iPhone instalado.
- **Bot de Telegram:** descartado por el ADR-004 (ver la entrada «Fase 9 descartada»).

## [2026-10-19] — Incidente: el mapa en blanco desde la segunda visita

- **Qué pasó:** en la web de producción, el mapa se veía en la primera visita y quedaba en gris a partir de la segunda. Las teselas fallaban con `net::ERR_FAILED`.
- **Causa:** cuando el service worker ya controla la página, intercepta las teselas de OpenStreetMap para guardarlas en caché y las pide con `fetch()`. Esas peticiones se rigen por `connect-src` de la CSP, no por `img-src`, y `apps/web/vercel.json` no incluía `https://tile.openstreetmap.org` en `connect-src`.
- **Por qué no se vio antes:** Playwright y Lighthouse abren cada página en un contexto nuevo, donde el service worker aún no controla la página, y en desarrollo no hay CSP.
- **Corrección:** se añadió el origen de las teselas a `connect-src`. La prueba `apps/web/src/csp.test.ts` exige ese origen en `img-src` y en `connect-src`.
- **Hallazgo al verificar en producción:** la caché `teselas-osm` quedaba vacía. Leaflet pide las teselas con `<img>` sin CORS, el service worker recibe respuestas opacas (estado 0) y Workbox solo guarda las de estado 200. El mapa no se veía sin conexión. Se añadió `CacheableResponsePlugin` con los estados 0 y 200; la prueba está en `apps/web/src/services/teselas.test.ts`.

## [2026-10-19] — Fase 9 descartada: canal Telegram

### Qué se hizo
- **ADR-004** (`docs/adr/ADR-004.md`): HU-09 y RF-14 quedan fuera de alcance, RF-13 se cumple solo por Web Push y Telegraf sale del stack.
- **Documentos ajustados:**
  - `ROADMAP.md`: Fase 9 marcada como descartada, con su plan original como referencia; sin el bot en el diagrama, el stack ni la Fase 12;
  - `srs.md`: RF-14 y HU-09 marcados fuera de alcance, RF-13 solo Web Push, sin la interfaz de Telegram;
  - `trazabilidad.md`, `riesgos.md` (RSK-05 materializado y cerrado; RSK-08 sin el canal alterno), `diccionario-datos.md`, nota en el ADR-002 y `CLAUDE.md`.
- **Código:** se eliminó el esqueleto vacío de `apps/bot` y `tools/modules/sync-modules.mjs` ya no lo busca.

### Decisiones
- **Motivo:** Telegram tiene poco uso en La Paz y El Alto (riesgo RSK-05) y la PWA ya cubre HU-01 a HU-08 con avisos Web Push en staging.
- **Reversible sin migraciones:** se conservan la columna `usuarios.id_telegram` y el puerto `EnviadorDeNotificaciones`. Un canal futuro (Telegram o WhatsApp) sería un adaptador nuevo en la raíz de composición, con su propio ADR.

### Siguiente
- Fase 10: moderación, datos abiertos e IA.

## [2026-10-20] — Fase 10: moderación, datos abiertos e IA

### Qué se hizo
La fase se entregó en cinco PR, cada uno con su release:

| PR | Versión | Contenido |
| :-- | :-- | :-- |
| #36 | v2.8.0 | Descripción privada del reporte (`PATCH /v1/reportes/:id/descripcion`) y el paso «Añadir detalle» en la PWA |
| #37 | v2.9.0 | Módulo `classifier`: reglas (enlaces, spam, datos personales, frecuencia del autor, texto repetitivo y longitud anormal), clasificación asíncrona tras el outbox y `ClasificadorConRespaldo` |
| #38 | v2.10.0 | Cola de moderación, «mantener», pantalla `/moderacion` y `pnpm moderador:ascender` |
| #39 | v2.11.0 | Módulo `open-data`, portal `/datos-abiertos`, CSV con licencia CC BY 4.0 y `pnpm datos-abiertos:cargar` |
| Este | — | Exportación del conjunto etiquetado, evaluación del clasificador y cierre de la fase |

### Decisiones
- **Descripción en lugar de fotos:** los reportes no tenían texto y el clasificador lo necesita. La descripción es opcional y privada: solo la leen el clasificador y los moderadores, y las pruebas RNF-14 la tratan como campo prohibido en toda respuesta pública. No se admiten fotos, por la regla ética.
- **ADR-005:** los datos abiertos van en una tabla propia, alimentada por eventos y anonimizada al escribir, con portal en la PWA. Reemplaza la vista materializada y Metabase, que no cabe en el plan gratuito; el ADR-003 tampoco admitía otra lectura de `reportes`.
- **El rol de moderador se asigna por script** (`pnpm moderador:ascender`), sin ruta HTTP. La PWA renueva el token al abrir `/moderacion` para tomar el rol nuevo.
- **La evaluación no ajusta las reglas a la partición de prueba**, para no sesgar la comparación con el modelo de la Fase 13.

### Evaluación del clasificador
Con el conjunto sintético de 200 ejemplos, sobre la partición de prueba de 67:
- precisión del 100 %;
- exhaustividad del 73,7 %.

Los falsos negativos muestran lo que las reglas no ven:
- plurales («Préstamos»);
- texto sin sentido que no se repite;
- nombres de personas.

Ese es el caso para el modelo de IA de la Fase 13, que se adopta solo si supera esta medición con datos reales del piloto. Informe completo en `docs/clasificador/evaluacion.md`.

### Verificación
- Cada PR pasó la CI: compuertas de calidad, SonarCloud y Vercel. Las compuertas incluyen pruebas con PostGIS, cobertura, lint, typecheck, dependency-cruiser y duplicación (menor al 1,2 %).
- Se probó a mano en local, con navegador y servidor reales:
  - un reporte con «GRATIS», un enlace y un celular quedó marcado en la cola y el rechazo dejó el reporte `RECHAZADO` y su auditoría;
  - la carga del histórico de 3000 reportes sintéticos dio 2496 filas y 0 al repetirla.
- En producción (Render y Vercel) responden `/moderacion`, `/datos-abiertos`, `GET /v1/moderacion/cola` (401 sin token) y `GET /v1/datos-abiertos/resumen`.

### Pendiente
- Ejecutar una vez `pnpm datos-abiertos:cargar` contra Neon para publicar el histórico de staging. Hasta entonces, el portal solo muestra los reportes que terminen desde la v2.11.0.
- Dar el rol a la primera persona moderadora con `pnpm moderador:ascender <idUsuario>` contra Neon.
- Fase 13: modelo de IA (FastAPI y `HttpClassifier`) entrenado con `pnpm clasificador:exportar`, y evaluado con `pnpm clasificador:evaluar` sobre la misma partición.

## [2026-10-23] — Fase 11: verificación integral de calidad

### Qué se hizo
Se midió cada RNF de ISO/IEC 25010 sobre el sistema completo y se corrigieron los defectos encontrados. El alcance
estuvo congelado: solo correcciones. La fase se entregó en seis PR:

| PR | Versión | Contenido |
| :-- | :-- | :-- |
| #41 | v2.12.1 | `503` en `problem+json` con la base caída (prueba 3.1) |
| #42 | — | `pnpm fiabilidad:reinicio` y prueba Playwright de corte de red durante el envío (pruebas 3.2 y 3.3) |
| #43 | — | Respaldo diario cifrado de staging con restauración de prueba (prueba 4, RNF-07) |
| #44 | — | Escenario k6 completo, curva de capacidad, difusión con 500 clientes y consultas con 100.000 reportes (pruebas 1 y 2) |
| #45 | v2.12.2 | SSRF en el endpoint de Web Push, ZAP completo, `pnpm audit` y revisión del OWASP Top 10 (prueba 6) |
| #46 y este | — | Informe de calidad, trazabilidad, materiales de usabilidad y cierre |

### Resultados
- **13 de 14 RNF cumplen.** RNF-05 (disponibilidad) se mide durante el piloto.
- Valores destacados:
  - API: p95 de 19 ms en local con 100.000 reportes y 261 ms en staging;
  - difusión con 500 clientes: p95 de 708 ms en staging;
  - consulta espacial más lenta: p95 de 42 ms;
  - JS inicial de la PWA: 152 KB;
  - cobertura: 100 / 99,3 / 95,9 %;
  - 0 vulnerabilidades en dependencias de producción y 0 hallazgos altos en ZAP.
- **Defectos encontrados y corregidos, con prueba primero:**
  1. `500` en lugar de `503` con la base caída;
  2. SSRF ciego por el `endpoint` de Web Push;
  3. dos dependencias de desarrollo con vulnerabilidades altas.
- **Defectos críticos o altos abiertos:** 0.
- Informe completo en `docs/informe-calidad.md`.

### Decisiones
- **100.000 reportes en local, no en staging:** cargar datos sintéticos en staging ensuciaría el mapa público y los
  datos abiertos. Staging se mide con sus datos reales.
- **ZAP completo también contra la API local:** en staging, el firewall de Render bloquea con HTML 403 parte de los
  ataques de inyección antes de que lleguen a la API.
- **Límite de capacidad documentado:** con unas 170 solicitudes/s el proceso se satura por el pool de 5 conexiones
  (RSK-02), sin errores. Con unas 100 solicitudes/s el p95 es de 39 ms.
- **Usabilidad como desviación aceptada:** no hubo sesiones con personas reales en esta fase. La prueba se hará en el
  piloto (Fase 13) con el guion de `docs/usabilidad/`. No se registraron datos que no se midieron.

### Pendiente
- Prueba de usabilidad con 5 personas reales al inicio del piloto (Fase 13).
- Siguiente: Fase 12, transición a producción.

## [2026-10-24] — Fase 12: transición a producción

### Qué se hizo
El sistema quedó en producción, separado de staging, desplegado solo por el pipeline, con respaldo diario y
monitoreo. La fase se entregó en estos PR:

| PR | Versión | Contenido |
| :-- | :-- | :-- |
| #48 | — | Workflow `Produccion` con aprobación manual, servicio de producción en `render.yaml`, CSP por entorno y compuerta de migraciones compatibles |
| #51 | v2.13.0 | `pnpm humo`, usuario de humo excluido de avisos, datos abiertos y reputación, y workflow `Administracion` |
| #52 | v2.13.1 | `CORS_ORIGIN` en el paso de migraciones (el primer despliegue falló ahí, antes de tocar la base) |
| #53 | — | Respaldo diario y restauración de prueba también de producción (`produccion-respaldo`) |
| #54 | v2.14.0 | `/privacidad`, `/terminos` y `docs/runbook.md` |
| #55 | v2.15.0 | Errores a GlitchTip (`packages/errores-remotos`), claves VAPID de producción y zod 4.6.7 / undici 8.12.2 por dos avisos altos |
| este | — | Cierre de la fase |

### Entorno de producción
- **Web:** `plataforma-gis-produccion.vercel.app` (proyecto de Vercel sin repositorio conectado).
- **API:** `plataforma-gis-api-produccion.onrender.com` (Blueprint **GIS**, `autoDeploy: false`).
- **Base:** proyecto `plataforma-gis-produccion` de Neon.
- **Secretos:** en los environments `produccion` (con revisor) y `produccion-respaldo` (sin revisor).
- **Monitoreo:** UptimeRobot sobre la API y la web, y GlitchTip (proyectos `api` y `web`).

### Resultados
- **Despliegues de producción**, todos por el pipeline: v2.13.0 (primer despliegue), v2.13.1, v2.14.0, v2.13.1
  (reversión) y v2.15.0. La prueba de humo pasó 6/6 en cada uno, salvo en el primero (abajo).
- **Ensayo de reversión** siguiendo el runbook, de v2.14.0 a v2.13.1: unos 4 minutos desde la aprobación.
  - `/health` volvió al commit anterior;
  - `/privacidad` pasó a 404, porque la web también volvió a la versión anterior;
  - la prueba de humo pasó.
  - Después se volvió a desplegar la última versión.
- **Respaldo de producción:** restaurado en una base vacía con los mismos conteos (22 tablas).
- **Datos abiertos de producción:** siguen en 0 tras varias pruebas de humo, así que la exclusión funciona.
- **GlitchTip:** recibió un error enviado con el código real, con las coordenadas ya reemplazadas por
  `<coordenada>`.
- **JS inicial de la PWA:** 153,0 KB. El reporte de errores suma 0,9 KB; las pantallas legales se cargan aparte.

### Decisiones
- **Sin SDK de Sentry:** el SDK suma dependencias y peso, y mete OpenTelemetry en el bundle de la API.
  `packages/errores-remotos` habla el mismo protocolo y filtra cada campo.
- **Usuario de humo:** se rechaza su reporte en lugar de borrarlo, porque no existe una ruta para borrar. La
  exclusión vive en la raíz de composición, sin tocar módulos (ADR-001).
- **Migraciones en el pipeline y no al arrancar:** la versión anterior sigue sirviendo sobre el esquema nuevo, y
  revertir la API no exige revertir la base.
- **`produccion-respaldo`:** el respaldo diario no debe esperar la aprobación que exige el despliegue.
- **El enlace a privacidad y términos va en los créditos del mapa:** a 360 px la cabecera no admite otro botón.

### Problemas encontrados
1. **Primer despliegue (v2.13.0):** falló en «Migraciones» porque `db:migrate` exige `CORS_ORIGIN`. Se corrigió en
   el workflow (#52), con una prueba que exige las variables obligatorias del paso.
2. **Primera prueba de humo:** falló a propósito en «registro»: el usuario de humo solo puede crearse con la API
   arriba. Se preparó con `Administracion` y la siguiente versión pasó.
3. **Avisos altos publicados durante la fase** (zod y undici): la auditoría de la CI los detectó en el PR #55 y se
   corrigieron allí.
4. **Una ejecución de `Produccion` sin aprobar bloquea la siguiente** (mismo grupo de concurrencia). Quedó anotado
   en el runbook.

### Pendiente
- **Rotar las claves que se pegaron en el chat** durante la configuración: `DATABASE_URL` de Neon de producción,
  `RENDER_API_KEY` y el token de Vercel. El runbook explica cómo.
- **Cabecera del moderador a 360 px:** con el botón de moderación probablemente desborda, igual que con un ícono
  más. Es anterior a esta fase.
- **RNF-05** (disponibilidad ≥ 95 %) y la prueba de usabilidad se miden en el piloto.
- Siguiente: Fase 13, validación en piloto y mantenimiento.

## [2026-10-24] — Fase 13 (en curso): preparación del piloto y mantenimiento

Se construyó todo lo que el piloto necesita. **La fase sigue abierta:** su criterio de salida exige datos de personas
reales durante semanas, y ninguno se registra antes de medirlo.

| PR | Contenido |
| :-- | :-- |
| #59 (v2.16.0) | Incidentes de fuente oficial publicados por un moderador (HU-13, ADR-006) |
| #60 (v2.17.0) | Módulo `metrics`: métricas de uso sin datos personales, ruta de moderador y `pnpm piloto:metricas` |
| #61 | Matriz de marco lógico propuesta, protocolo, guía de instalación, encuesta de impacto, plantillas y `pnpm piloto:analizar` |
| este | Proceso de mantenimiento ISO/IEC 14764: plantillas de incidencia y de PR, y revisión mensual |

### Decisiones
- **Fuente oficial por moderador:** Tránsito, la ABC y Mi Teleférico no tienen API abierta. Una sola columna
  `fuente_oficial`; el origen se deduce de ella. `ReporteCreado.v2`, y los consumidores aceptan también la v1 que
  quede en el outbox.
- **Lo oficial no toca la reputación de quien lo publica**, pero sí la de los votantes; no pasa por el clasificador ni
  por la deduplicación.
- **Actividad sin identidad:** HMAC del día y el usuario. Las huellas se borran al empezar el día siguiente. La sal se
  deriva de `JWT_SECRET` si no hay `METRICAS_SAL`, para no exigir otro secreto en producción.
- **Matriz de marco lógico propuesta por el asistente** (la del documento del proyecto no estaba en el repositorio).
  La aprueban el autor y el tutor antes del piloto.
- **Fechas ISO 8601 con zona en las planillas:** `Date.parse` aceptaba «3/11/2026» como 11 de marzo sin avisar.

### Problemas encontrados
1. **E2E de `main` en rojo desde el 23/10** (anterior a esta fase): el usuario de humo de staging no es moderador. Falta
   correr `Administracion` → `preparar-usuario-de-humo` en staging y poner `HUMO_ID_USUARIO` en el servicio de
   staging de Render.
2. **Reporte privado de vulnerabilidades desactivado** en GitHub: la plantilla de incidencias lo enlaza; hay que
   activarlo en *Settings → Security*.

### Pendiente
- Aprobar la matriz de marco lógico y ejecutar el piloto según `docs/piloto/protocolo.md`.
- Al cierre: análisis, clasificador con IA (Fase 10, paso 3), `docs/informe-validacion.md` y criterio de salida.

## [2026-11-22] — Mantenimiento correctivo: suspensión de Render por consumo de la base

### Qué pasó
- Las dos APIs de Render respondían *Service Suspended*. No eran las horas (552,7 de 750): se agotaron los **5 GB de
  ancho de banda** del mes, casi todo tráfico iniciado por la API (5,7 GB; las respuestas HTTP sumaban 8 MB). Neon
  marcaba 140 CU-h entre ambos proyectos desde el 1 de noviembre.
- Causa: tres cosas consultaban la base más seguido que los 5 min que Neon necesita para suspender su cómputo: el
  despachador del outbox (cada 250 ms), la caducidad (cada minuto) y `/health` (en cada ping de UptimeRobot). Con la
  base despierta las 24 h, el piloto habría agotado las 100 CU-h de Neon hacia el día 17.

### Decisiones
- **Despachador con aviso:** `agregarASalida` avisa en el proceso y el despachador hace una pasada enseguida; si no
  encuentra nada (el aviso puede llegar antes del COMMIT), repite a los 50, 200, 1000 y 3000 ms. Los reintentos se
  programan para su hora y el sondeo queda como respaldo de 6 h. Supone una sola instancia de la API, como en el
  plan gratuito.
- **Caducidad por fecha:** la tarea corre al arrancar y en la caducidad más próxima (`proximaCaducidad` en el
  repositorio de `reports`); un reporte creado, confirmado o extendido que vence antes la adelanta. Respaldo de 6 h.
  El mapa ya filtraba los vencidos en la consulta, así que nadie ve un reporte caducado mientras tanto.
- **`/health` liviano y `/health/base` completo:** Render y UptimeRobot no despiertan la base; la prueba de humo sí la
  comprueba.
- Se descartó crear otra cuenta de Render: no ataca la causa y cambia URLs y secretos.

### Pendiente
- Las APIs vuelven el 1 de diciembre. Desplegar esta corrección antes.
- Pausar el monitor de UptimeRobot hasta una semana antes del ensayo general del piloto.

## [2026-11-23] — Fase 13: instrumentos de evaluación (ADR-007)

### Qué se hizo
- **ADR-007 aprobado por el autor** (sin tutor asignado).
- **PR #71, registro:** evento interno `EnvioDuplicadoRegistrado.v1` (sin autor, con `publicLocation`) en la misma
  unidad de trabajo que `ReporteDuplicadoDetectado.v1`; módulo `evaluation` (`FEATURE_EVALUATION`) con envíos,
  transiciones y votos sin datos personales; `GET /v1/evaluacion/estado` y paso «evaluación» en la prueba de humo.
  HU-14 y RF-19 en el SRS.
- **PR #73, vistas:** reconstrucción de la vista procesada y la base en un instante; instantáneas inmutables (un
  disparador impide modificarlas). Una prueba con el flujo real de producción compara la reconstrucción con la consulta
  del mapa en 8 instantes.
- **PR #74, herramientas:** tarea cronometrada con secuencias contrabalanceadas, etiquetado ciego con kappa de Cohen y
  verificación con sorteo semanal; pantalla `/evaluacion` bajo demanda (JS inicial 153,7 KB) con el mismo mapa en un
  modo de evaluación.
- **PR del análisis:** `pnpm piloto:exportar`, `pnpm piloto:analizar` (indicadores de beneficio y de costo de H1a a
  H1d), `tools/piloto/contraste.R` y `pnpm piloto:sensibilidad` (27 combinaciones). Una prueba de equivalencia exige
  que el simulador, con los parámetros del SRS, dé lo mismo que los casos de uso reales.

### Decisiones
- **Análisis en TypeScript** (`apps/api/src/evaluacion/`), no en `tools/piloto/analizar.mjs`: la sensibilidad
  recalcula los mismos indicadores y la raíz de composición es la única que puede usar las reglas de `reports` y
  `verification`.
- **R por Docker** (`rocker/r-ver:4.4.2`): la versión queda fijada sin instalar R en la máquina del autor.
- **Exportación con horas ISO:** `db.execute` entrega las horas como texto de PostgreSQL; la consulta las formatea.

### Problemas encontrados
1. Una subconsulta correlacionada del PR 2 podía quedar como `id_reporte = id_reporte` (Drizzle omite la tabla dentro
   de un `select` de una sola tabla). Se corrigió en el PR 3, con la tabla escrita a mano.
2. SonarCloud marcó un `toSorted()` sin comparador (S2871); se corrigió en el PR 3.

### Pendiente
- Preparación 4: actualizar el protocolo, la matriz de marco lógico (P-1 a P-3) y las planillas al perfil v5.
- Activar `FEATURE_EVALUATION` en el ensayo general y probar ahí los instrumentos (criterio de salida).

## [2026-11-26] — Fase 13: Preparación 4, alineación al perfil de grado v5

### Qué se hizo
- **Perfil v5 versionado como extracto:** [perfil-v5.md](perfil-v5.md) recoge las secciones que usa la plataforma
  (hipótesis, operacionalización, método, procedimiento, análisis, ética, límites y matriz de consistencia). El `.docx`
  del autor no se sube (`Tesis_*.docx` en `.gitignore`).
- **PR #76, instrumentos y análisis (v2.22.0):** clave de E1 y E2 fijada por los evaluadores antes de las sesiones
  (`PUT /v1/evaluacion/instantaneas/:id/clave`, tabla `evaluacion_claves`); avisos si E1 y E2 no cumplen 3 a 6
  incidentes y ≤ 20 % de diferencia de reportes; secuencia sorteada entre las que llevan menos sesiones. En el
  análisis: H1a en tasas, H1b y H1d por incidente único con delta de Cliff, H1c con la base ponderada por estrato, la
  diferencia de proporciones, la exhaustividad y el % no verificable, y minutos de anticipo.
- **PR de documentos:** matriz de marco lógico con H1a a H1d como P-1 a P-4 y el componente C7 (instrumentos probados,
  kappa ≥ 0,61); protocolo reescrito (una o dos zonas, segundo evaluador, calendario con ensayo general y extensión,
  verificación con las fuentes y la regla de seguridad del perfil, consentimiento sin el grupo de WhatsApp);
  aclaraciones del perfil en el ADR-007; nota en el ROADMAP; trazabilidad.

### Decisiones
- **La clave se fija antes y no se calcula después:** así lo pide el perfil (6.3) y evita que el resultado de la tarea
  dependa de etiquetas hechas después de verla. Se bloquea en cuanto empieza la primera tarea de la instantánea.
- **Los criterios de E1 y E2 avisan, no bloquean:** el investigador puede necesitar congelar otro instante; la regla
  queda en el protocolo.
- **Extracto en lugar del `.docx`:** el perfil tiene datos personales del autor y es un binario; el extracto basta para
  citar las secciones desde los documentos del repositorio.
- Aprobado por el autor: el proyecto no tiene tutor asignado.

### Problemas encontrados
1. Sin pandoc en la máquina: el texto del `.docx` se extrajo con un script de Python (zipfile + ElementTree).

### Pendiente
- Activar `FEATURE_EVALUATION` y `FEATURE_METRICS` en producción para el ensayo general (tras el regreso de Render el
  1 de diciembre) y probar ahí los instrumentos (criterio de salida).
- Elegir las zonas y al segundo evaluador antes del ensayo general.

## [2026-12-02] — Fase 13: modo de evaluación activo para el ensayo general

### Qué se hizo
- Render volvió el 1 de diciembre, pero ninguna API tenía la corrección del consumo: staging seguía en un commit del
  24 de octubre (Render no redespliega al reanudar) y producción en la v2.17.0.
- `FEATURE_EVALUATION=true` en los dos servicios de `render.yaml` y en el paso de migraciones de `produccion.yml` (la
  prueba `tools/despliegue/produccion.test.ts` exige que coincidan). `FEATURE_METRICS` ya estaba activo. Al fusionar,
  staging se redespliega con el código actual.
- Se canceló el despliegue de producción de la v2.17.1 que seguía esperando aprobación desde el 22 de noviembre.

### Decisiones
- **Horas de Render:** diciembre tiene 744 h y el plan da 750 para las dos APIs. Con UptimeRobot despertando producción
  las 24 h, staging no tendría horas y al pasarse se suspenden ambas. Se propone mantener despierta producción solo de
  6:00 a 23:00 (hora de Bolivia) con cron-job.org durante el ensayo y el piloto (~560 h con staging); queda a decisión
  del autor.

### Pendiente
- Aprobar el despliegue de producción de la versión que salga de este PR y comprobar `/health/base` y la prueba de humo.
- Confirmar en el panel de Render que `FEATURE_EVALUATION` quedó en ambos servicios y que el uso del mes volvió a cero.

## [2026-12-02] — Mejora de interfaz: panel «Cerca de ti» plegable en el teléfono

### Qué se hizo
- En el teléfono el panel ocupaba hasta el 46 % del alto y no se podía bajar, así que el mapa quedaba chico. Ahora
  tiene un asa arriba: un toque o deslizar hacia abajo pliega la lista y deja a la vista solo el título (con la
  cantidad de incidentes), «Usar mi ubicación» y «Reportar»; otro toque o deslizar hacia arriba la despliega.
- La elección se recuerda entre visitas (`localStorage`, clave `alerta-lp:panel-plegado`).
- El mapa recalcula su tamaño con un `ResizeObserver` cuando cambia de alto sin que cambie la ventana; antes quedaba
  una franja gris sin teselas.
- En escritorio (≥ 960 px) no cambia nada: el panel sigue como columna lateral y el asa no se muestra.

## [2026-12-02] — Mantenimiento correctivo: ZAP baseline falla por DOMPurify en Swagger UI

### Qué se hizo
- ZAP baseline fallaba con un hallazgo alto, «Vulnerable JS Library»: el `swagger-ui-bundle.js` que la API sirve en
  `/docs` llevaba DOMPurify 3.4.0, y retire.js marca como altas o críticas todas las versiones anteriores a la 3.4.17.
  Las fallas del 22 al 26 de noviembre eran otra cosa: con Render suspendido, staging no respondía y se agotaba la espera.
- La copia de Swagger UI que trae `@fastify/swagger-ui` se actualiza tarde (su versión 6.1.5 trae la 3.4.16). Ahora la
  API sirve la interfaz desde `swagger-ui-dist` 5.36.0 (DOMPurify 3.4.17) con la opción `baseDir` del plugin. La carpeta
  se resuelve con `import.meta.resolve` y no con `createRequire`, que choca con el que declara el banner de tsup.
- `@scarf/scarf`, la telemetría que instala `swagger-ui-dist`, queda bloqueada en `allowBuilds`.
- Prueba primero: `openapi.test.ts` exige DOMPurify 3.4.17 o superior (falló con la 3.4.0) y que `/docs` cargue todos sus
  recursos con el iniciador del plugin.
- Se registró el defecto en `docs/seguridad/owasp-top-10.md`.

## [2026-12-06] — Mejora de interfaz: marcadores con pictograma, leyenda que filtra y «Deshacer» al reportar

### Qué se hizo
- **Marcadores con pictograma (WCAG 1.4.1).** La categoría solo se distinguía por el color: con deuteranopia la roja,
  la café, la naranja y la amarilla se confunden. La estación del mapa (32 px) lleva ahora el pictograma de Lucide de su
  categoría al centro: en tinta sobre el centro blanco si está activa; en blanco o tinta, según el contraste, sobre el
  color si está confirmada. Las mismas estaciones con pictograma aparecen en el panel «Cerca de ti», las hojas, el
  detalle y la tarjeta «¿Sigue ahí?». Cada icono de Leaflet se crea una vez por combinación (categoría, estado, fuente
  oficial, marca) y lo comparten los marcadores iguales; el área táctil del marcador pasó de 28 a 44 px.
- **Transbordo con la composición del grupo.** El grupo muestra un tramo de cada línea proporcional a sus reportes, con
  el total al centro, y el lector de pantalla dice «5 incidentes agrupados: Robo 3, Jauría 2». Desde el zoom 17 (nivel
  de calle) ningún reporte se agrupa.
- **Leyenda que filtra.** Bajo la cabecera, un chip por tipo de incidente (estación con pictograma y nombre corto); un
  toque lo oculta o lo muestra, sin abrir la hoja de filtros. La franja de la red se mantiene como firma visual y sigue
  rayando las líneas ocultas.
- **«Deshacer» al reportar (HU-01).** El reporte se guarda en la cola al instante, pero se retiene 5 s con el aviso
  «Reportando el bloqueo…» y el botón «Deshacer». Deshacer lo saca de la cola sin enviarlo; si la app pasa a segundo
  plano, se envía enseguida. El envío de la cola salta los reportes retenidos. Los 2 s de HU-02 se cuentan desde que la
  API crea el reporte, así que no cambian.
- **Sin la jerga de la red en los textos.** «Línea Amarilla · se muestra 6 h» pasa a «Se muestra 6 h», el detalle ya no
  lleva «Línea X» como ayuda y el aviso push dice el nombre de la categoría. La metáfora del teleférico queda en el diseño.
- **Alto en el teléfono.** La leyenda agrega una fila a la cabecera: el mínimo del mapa baja de 42 a 38 dvh y el panel
  puede encogerse en pantallas bajas. En 390 × 844 el panel sigue entero; en 375 × 667 la página ya no se desplaza
  (antes de este cambio sobraban 39 px).
- `DESIGN.md` describe la estación con pictograma, el transbordo, la leyenda y el aviso con «Deshacer».

### Verificación
- Vitest de la web: 227 pruebas en verde, entre ellas una que compara cada pictograma con su componente de
  `lucide-react` para detectar si se desalinean al actualizar la librería.
- JS inicial: 155,1 KB comprimido (154,1 KB antes; límite 250 KB).
- Revisión visual con la API simulada en 390 × 844, 375 × 667 y 1366 × 800.

### Nota para la evaluación (ADR-007)
- El componente de mapa es el mismo en las dos vistas de la evaluación, así que el cambio de marcadores y de grupos les
  afecta por igual. Conviene que el ensayo general y el piloto usen ya esta versión, para no cambiar el instrumento a
  mitad del estudio.

## [2026-12-06] — Mejora de interfaz: conexión tolerante, mapa que no parpadea, vigencia visible y panel de escritorio

### Qué se hizo
- **Estado de conexión sin falsas alarmas (HU-02).** Un corte del socket se muestra como «Conectando…» durante 90 s
  mientras se reintenta; recién después pasa a «Sin conexión». Si el navegador avisa que se perdió la red (`offline`),
  lo dice al instante, y al volver (`online`) pasa a «Conectando…».
- **Marcadores que no se rearman.** El grupo del mapa ya no se vacía y se vuelve a llenar con cada evento: se quitan los
  reportes que se fueron, se agregan los nuevos y solo cambia el icono de los que cambiaron (`features/mapa/marcadores.ts`).
  Un reporte recién creado que llega en vivo entra una vez, escalando en 260 ms; no hay pulso ni halo, como pide
  `DESIGN.md`, y con movimiento reducido no se anima. Ni la carga inicial ni la evaluación animan.
- **Vigencia visible.** Un reporte en el último cuarto de su vigencia se dibuja al 60 %; una confirmación que la extiende
  lo vuelve a dejar fresco. Se revisa cada minuto. En la evaluación (ADR-007) no se atenúa, porque sus instantáneas son
  de otro instante.
- **Oferta de instalar a su tiempo.** La línea «Instala la app.» ya no aparece en la primera visita: espera al primer
  reporte aceptado o a una visita posterior (otra apertura tras 30 min).
- **Panel de escritorio.** Desde 960 px el panel muestra hasta 8 estaciones en lugar de 4 y deja a la vista el selector
  «Reportados en»; los tipos ya estaban a la vista en la leyenda. El reporte sigue tomando la ubicación del GPS (HU-01):
  no se agregó tocar el mapa para ubicarlo.
- La mejora de un mapa base más limpio quedó postergada.
- **Panel sin saltos al cargar.** La CI de Lighthouse bajó a 0,87 de rendimiento: sin API, el panel pasa del esqueleto
  (212 px) al mensaje de error (108 px) y el mapa crece; al crecer cambia la ventana, se vuelve a pedir y reaparece el
  esqueleto (CLS 0,116). Antes la línea «Instala la app.» disimulaba la diferencia. Ahora el mensaje de zona tranquila
  o de error ocupa lo mismo que el esqueleto y, en un teléfono bajo, la lista se desliza en vez de quedar bajo
  «Reportar» (en 375 × 667 «Reintentar» quedaba tapado). CLS 0 y rendimiento 0,91 en Lighthouse local.

### Verificación
- Vitest: 1498 pruebas en verde (las de integración se omiten sin Docker); la web suma pruebas de la gracia de conexión,
  la sincronización de marcadores, la entrada animada, `porCaducar`, el conteo de visitas y el panel de escritorio.
- Lint, tipos, dependency-cruiser y jscpd (1,06 %) en verde. JS inicial: 156,0 KB comprimido (límite 250 KB).
- Revisión visual con la API simulada en 1280 × 800 y 390 × 844.
