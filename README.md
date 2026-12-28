# MiClik App

**English summary.** MiClik App is the client mobile app of MiClik Préstamos, a personal-loan company with three branches in Argentina. A verified client can see active credits, installments and due dates, start a payment by bank transfer or cash at a branch, and use Club MiClik points. The production source stays private because it handles real financial data. This public repo is a showcase: screenshots, three code samples, and the architecture write-up. Stack: Expo, React Native, TypeScript, Supabase (Postgres, Auth, RLS, Edge Functions). I am the developer in charge of the systems area.

App móvil de clientes de **MiClik Préstamos**, financiera de créditos personales con tres sucursales. Este repositorio es una **muestra pública**: capturas, tres fragmentos de código y la documentación de arquitectura. El código de producción es privado porque opera con datos financieros reales.

## En 30 segundos

| | |
|---|---|
| **Qué es** | App para que un cliente vea sus créditos, pague cuotas y use sus puntos, sin pasar por el mostrador para cada consulta. |
| **Problema** | El estado de la deuda, los vencimientos y el aviso de pago vivían en la sucursal, por teléfono o en planillas. Además, conocer un DNI no puede alcanzar para ver los créditos de otra persona. |
| **Solución** | App Expo + React Native. La identidad se verifica antes de mostrar deuda. Los créditos se piden a una Edge Function que resuelve el DNI desde la sesión. Los puntos se acreditan en el servidor a partir de los pagos. |
| **Mi rol** | Desarrollador full stack. Quedé a cargo del área de sistemas de MiClik y construyo los sistemas de punta a punta. |
| **Impacto** | Ver [Impacto](#impacto). Los números reales van en los placeholders: este repo no los trae. |

## El problema antes

Un cliente con un préstamo activo necesitaba saber cuánto debía, qué cuota vencía y cómo avisar un pago. Esa información estaba en el sistema interno de la financiera. Para consultarla, el camino habitual era la sucursal o una llamada.

Había tres problemas concretos:

1. **Consulta cara para el cliente y para la oficina.** Cada "¿cuánto debo?" o "¿ya se acreditó mi pago?" ocupaba tiempo de mostrador.
2. **Pago difícil de cerrar a distancia.** Transferir o pagar en efectivo requiere un comprobante y una sucursal. Sin un flujo guiado, el cliente no sabía a quién mandarlo.
3. **Identidad débil.** Si la app trataba el DNI como llave, cualquiera que conociera ese número podía intentar ver créditos ajenos. En una financiera eso es un problema de datos personales, no solo de UX.

## La solución

La app separa dos cosas:

- **Cuenta.** Cualquier persona puede registrarse.
- **Vinculación.** Recién cuando la identidad queda verificada, la app muestra créditos, cuotas y puntos de esa persona.

Con la identidad verificada, el cliente:

- Ve deuda total, cuotas vencidas y el próximo vencimiento.
- Abre cada préstamo, con cuotas, montos y fechas.
- Inicia un pago por transferencia o en efectivo, y avisa a la sucursal por WhatsApp.
- Suma y consulta Puntos MiClik, con historial y canje.
- Completa un tutorial de onboarding la primera vez.

El detalle del pipeline está en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Arquitectura

```mermaid
flowchart LR
  Cliente["Cliente en el celular"]
  App["App MiClik\nExpo + React Native"]
  Cache["Cache local\nmemoria + AsyncStorage"]
  Auth["Supabase Auth"]
  Fn["Edge Functions\ncreditos y sincronizar-puntos"]
  DB["Postgres\nschema appclientes + RLS"]
  Core["Sistema de créditos\nde la financiera"]
  Portal["Portal interno\nNext.js"]
  Wsp["WhatsApp de la sucursal"]

  Cliente --> App
  App --> Cache
  App --> Auth
  App --> Fn
  App --> DB
  Fn --> Core
  Fn --> DB
  Portal --> DB
  App --> Wsp
```

La app **no consulta el sistema de créditos con un DNI escrito por el cliente**. Pide los datos a una Edge Function. Esa función lee el JWT, obtiene el DNI del perfil vinculado y recién entonces consulta el sistema de créditos. Un visitante sin vincular recibe la app vacía.

Los puntos no se calculan en el teléfono. La función `sincronizar-puntos` lee los créditos, deriva eventos (cuota paga, cuota anticipada, crédito nuevo, fin de crédito) y acredita en Postgres con una operación idempotente.

## Pipeline de datos

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as App
  participant S as Supabase Auth
  participant F as Edge Function creditos
  participant K as Sistema de créditos
  participant P as Edge Function sincronizar-puntos
  participant D as Postgres appclientes

  C->>A: Abre la app
  A->>S: Restaura sesión JWT
  A->>A: Lee cache local si sigue vigente
  A->>F: Pide créditos con el JWT
  F->>F: Resuelve el DNI del perfil vinculado
  F->>K: Consulta créditos y sucursal
  K-->>F: Préstamos y cuotas
  F-->>A: JSON de créditos
  A->>A: Mapea estados y guarda cache
  A->>P: Sincroniza puntos
  P->>K: Lee créditos del mismo perfil
  P->>D: Acredita eventos nuevos
  D-->>A: Saldo, nivel e historial
```

Pago de una cuota:

```mermaid
flowchart TD
  Ver["Cliente ve cuotas vencidas o pendientes"]
  Elegir["Elige transferencia o efectivo"]
  Transf["Copia el alias y transfiere"]
  Efectivo["Busca la sucursal más cercana"]
  Aviso["Envía comprobante o aviso por WhatsApp"]
  Vuelve["La app vuelve al frente"]
  Refresh["Refresca créditos y puntos"]

  Ver --> Elegir
  Elegir --> Transf
  Elegir --> Efectivo
  Transf --> Aviso
  Efectivo --> Aviso
  Aviso --> Vuelve
  Vuelve --> Refresh
```

## Stack

![Expo](https://img.shields.io/badge/Expo-54-000020?style=flat-square&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-0.81-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_Postgres_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-443E38?style=flat-square)

| Capa | Tecnología |
|---|---|
| App | Expo 54, React Native 0.81, Expo Router 6, TypeScript, Zustand |
| Sesión | Supabase Auth, JWT persistido, SecureStore para la sesión local |
| Datos de la app | Postgres en Supabase, schema `appclientes`, RLS, RPC |
| Backend de créditos y puntos | Edge Functions |
| Cache local | Memoria + AsyncStorage, TTL de 60 segundos |
| Dispositivo | Cámara para el código del DNI, ubicación opcional, notificaciones push |
| Pago | Transferencia o efectivo, aviso por WhatsApp |

## Funcionalidades

Lo que muestran las capturas de este repo:

- Inicio con deuda total, préstamos activos, cuotas vencidas y próximo vencimiento.
- Listado de préstamos con estado, progreso de cuotas, pago y cancelación de deuda.
- Puntos: saldo, historial, canje, y reglas visibles para ganarlos.
- Predicciones del Prode, visibles en la pantalla de inicio.
- Tutorial guiado sobre las pestañas Inicio, Créditos, Mis Puntos y Perfil.

Lo que también forma parte de la app en producción, y esta muestra no publica como código:

- Registro abierto, con créditos ocultos hasta verificar la identidad.
- Club MiClik: niveles, beneficios, ruleta y tickets.
- Ficha declarada por el cliente, para adelantar datos antes de ir a la sucursal.
- Aviso a la sucursal más cercana, con ubicación opcional.

## Capturas

Las capturas son de la app real. Conviene leerlas como demo de interfaz: muestran montos y un nombre de pila.

<p float="left">
  <img src="screenshots/inicio.jpeg" width="240" alt="Inicio: deuda total, próximo vencimiento y Prode" />
  <img src="screenshots/prestamos.jpeg" width="240" alt="Créditos: préstamos, cuotas y acciones de pago" />
  <img src="screenshots/puntos.jpeg" width="240" alt="Mis Puntos: saldo, historial y canje" />
</p>

| Captura | Qué muestra |
|---|---|
| [`screenshots/inicio.jpeg`](screenshots/inicio.jpeg) | Resumen del día: deuda, vencimiento y acceso al Prode. |
| [`screenshots/prestamos.jpeg`](screenshots/prestamos.jpeg) | Préstamos activos y finalizados, con cuotas y botones de pago. |
| [`screenshots/puntos.jpeg`](screenshots/puntos.jpeg) | Saldo de puntos, historial, canje y cómo se ganan. |

## Decisiones técnicas

**El DNI no viaja como parámetro de consulta.** La función de créditos toma la identidad del JWT. Así un cliente no puede pedir los créditos de otro DNI cambiando un parámetro.

**La consulta al sistema de créditos queda en el servidor.** La app publicada no lleva la URL interna de esa integración. El teléfono habla con Supabase.

**Cache de 60 segundos en dos capas.** [`samples/cache.ts`](samples/cache.ts) evita repetir la misma lectura al navegar entre pantallas. El TTL corto prioriza ver un pago reciente sobre ahorrar todas las llamadas.

**Refresh al volver de un flujo externo.** [`samples/useRefreshOnReturn.ts`](samples/useRefreshOnReturn.ts) dispara una recarga cuando la app vuelve al frente después de un pago o un aviso. El flag se arma solo para ese flujo, así un cambio de app cualquiera no recarga de más.

**Puntos derivados, no tipeados.** El servidor traduce créditos y pagos a eventos. La acreditación es idempotente: volver a sincronizar no duplica puntos.

**Onboarding con spotlight medido en pantalla.** [`samples/TutorialOverlay.tsx`](samples/TutorialOverlay.tsx) recorta el overlay alrededor del elemento real y ubica el tooltip según el espacio disponible.

**Trade-off del pago.** El cobro no se acredita solo dentro de la app. El cliente transfiere o paga en sucursal y manda el comprobante por WhatsApp. Eso reutiliza el circuito que la financiera ya opera, a cambio de un paso manual de confirmación.

## Seguridad

- El código de producción es privado. Esta muestra no incluye claves, URLs internas ni datos de clientes.
- La app usa la clave anónima de Supabase. La clave de servicio vive solo en el servidor.
- RLS en el schema de la app: un usuario autenticado lee sus propias filas.
- Los créditos y la sincronización de puntos exigen sesión y perfil vinculado.
- La sesión local y el JWT se validan juntos al abrir la app. Si el JWT ya no sirve, la app vuelve al login.
- Cámara y ubicación son permisos opcionales. La ubicación se usa para la sucursal más cercana.
- El cliente puede eliminar su cuenta desde Perfil.

## Impacto

La app le da al cliente una consulta propia de su deuda y un camino guiado para pagar y avisar. A la oficina le saca consultas repetidas de saldo y vencimiento. Los números de uso y de tiempo ahorrado no están en este repositorio.

| Métrica | Valor |
|---|---|
| Horas ahorradas por semana en consultas de saldo y vencimientos | <!-- TODO Valentín: horas ahorradas por semana --> |
| Clientes que usan la app | <!-- TODO Valentín: clientes activos en la app --> |
| Consultas o visitas a sucursal evitadas por mes | <!-- TODO Valentín: consultas o visitas evitadas por mes --> |
| Pagos avisados desde la app por mes | <!-- TODO Valentín: pagos avisados desde la app por mes --> |
| Tiempo hasta ver el saldo, antes y ahora | <!-- TODO Valentín: tiempo de consulta antes y ahora --> |

## Código de muestra

Tres archivos sin lógica de negocio ni datos de clientes:

- [`samples/useRefreshOnReturn.ts`](samples/useRefreshOnReturn.ts): detecta el regreso desde un flujo externo y dispara el refresh.
- [`samples/cache.ts`](samples/cache.ts): cache en memoria y AsyncStorage, con TTL e invalidación.
- [`samples/TutorialOverlay.tsx`](samples/TutorialOverlay.tsx): spotlight del tutorial y posición del tooltip.

## Ecosistema MiClik

Esta muestra cubre la app móvil. En el mismo trabajo de sistemas también entran, en repos privados:

- Portal de clientes y portal interno en Next.js + Supabase.
- Flujo de crédito online con verificación de identidad (Didit), firma electrónica, videollamada y desembolso.
- Agente de IA con tool calling, RAG sobre documentación interna y text-to-SQL de solo lectura sobre SQL Server y PostgreSQL.
- Costo de LLM contenido en alrededor de US$ 2 a 16 por mes, con prompt caching, límites diarios por usuario y selección de modelo.

## Contacto

Valentín Fiaccola, La Plata, Argentina.  
[LinkedIn](https://www.linkedin.com/in/valentin-gonzalo-fiaccola-b0ab92369/)
