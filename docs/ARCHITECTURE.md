# Arquitectura de MiClik App

Documento para quien abre el showcase y quiere ver el pipeline completo. El código de producción es privado. Acá se describe el flujo, las piezas y las decisiones, sin claves, sin URLs internas y sin datos de clientes.

## Alcance

MiClik App es el cliente móvil. Habla con Supabase. Las lecturas de créditos y la acreditación de puntos pasan por Edge Functions. El portal interno administra altas, beneficios y reglas de puntos sobre el mismo Postgres.

La app cubre consulta y aviso de pago. El otorgamiento online del crédito (KYC, firma, videollamada y desembolso) pertenece al flujo web del ecosistema, no a estas pantallas.

## Piezas

| Pieza | Responsabilidad |
|---|---|
| App Expo | Pantallas, sesión local, cache, tutorial, pago guiado |
| Supabase Auth | Cuenta, JWT, refresh de sesión |
| Postgres `appclientes` | Perfiles, vinculación, puntos, beneficios, tickets, fichas |
| RLS y RPC | Cada usuario lee lo suyo. Las escrituras sensibles pasan por funciones |
| Edge Function `creditos` | Créditos del perfil vinculado |
| Edge Function `sincronizar-puntos` | Deriva eventos desde los créditos y acredita puntos y giros |
| Edge Function `vincular-preguntas` | Camino de vinculación por preguntas, además del alta en sucursal |
| Sistema de créditos | Fuente de préstamos, cuotas y sucursal |
| Portal interno | Alta de identidad, catálogo del Club, reglas de puntos |
| WhatsApp | El cliente avisa el pago a la sucursal |

## Pipeline de consulta de créditos

```mermaid
flowchart TD
  Open["Apertura de la app"]
  Session{"JWT y sesión local válidos"}
  Login["Login"]
  Linked{"Perfil vinculado"}
  Empty["App visible, sin datos de crédito"]
  Cache{"Cache de créditos vigente"}
  ShowCache["Muestra cache"]
  Fn["Edge Function creditos"]
  Jwt["Valida JWT"]
  Dni["Obtiene el DNI con mi_dni"]
  Core["Consulta el sistema de créditos"]
  Map["Mapea estados de préstamo y cuota"]
  Save["Guarda cache 60 s"]
  UI["Inicio y Créditos"]

  Open --> Session
  Session -->|no| Login
  Session -->|sí| Linked
  Linked -->|no| Empty
  Linked -->|sí| Cache
  Cache -->|sí| ShowCache
  Cache -->|no| Fn
  ShowCache --> UI
  Fn --> Jwt --> Dni --> Core --> Map --> Save --> UI
```

Reglas de este pipeline:

1. La app pide `creditos` con el JWT. El DNI de la sesión local se usa como clave de cache.
2. La función obtiene el usuario desde el JWT y el DNI desde `mi_dni()`.
3. Si el perfil no está vinculado, la función responde sin créditos.
4. La sucursal vuelve junto con los créditos. La usa el aviso de sucursal cercana.
5. La app traduce estados del sistema de créditos a `activo`, `moroso`, `finalizado`, y cuotas `pagada`, `vencida` o `pendiente`.

## Pipeline de puntos

```mermaid
flowchart TD
  Home["Home, una vez por apertura"]
  Sync["Edge Function sincronizar-puntos"]
  Who["JWT y mi_dni"]
  Visitor["Visitante: saldo en cero"]
  Credits["Lee créditos del sistema"]
  Events["Deriva eventos desde una fecha de corte"]
  Rpc["sincronizar_movimientos, idempotente"]
  Spins["Un giro de ruleta por cuota nueva acreditada"]
  State["mi_estado_puntos"]
  Club["Saldo, nivel, historial"]

  Home --> Sync --> Who
  Who -->|sin vincular| Visitor
  Who -->|vinculado| Credits --> Events --> Rpc --> Spins --> State --> Club
```

Eventos que el servidor puede acreditar, según las reglas cargadas en Postgres:

| Evento | Qué lo dispara |
|---|---|
| `primer_ingreso` | Bienvenida, una sola vez |
| `credito_nuevo` | Crédito otorgado |
| `cuota` | Cuota paga |
| `cuota_anticipada` | Cuota paga antes del vencimiento |
| `credito_fin` | Crédito terminado de pagar |
| mora | Ajuste cuando una cuota se paga fuera de término |

Nada anterior a la fecha de corte da puntos. Un cliente con créditos viejos no entra con un saldo inflado el primer día.

Si la sincronización falla, la app lee el último estado con `mi_estado_puntos` y deja el error registrado. Un visitante y un error de `mi_dni()` se tratan distinto: el error corta con fallo, para no mostrar un Club en cero como si fuera un saldo real.

## Pipeline de pago

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as App
  participant L as Ubicación
  participant W as WhatsApp
  participant S as Sucursal

  C->>A: Toca Pagar cuotas
  A->>C: Muestra monto y concepto
  C->>A: Elige transferencia o efectivo
  alt Transferencia
    A->>C: Muestra alias y monto
    C->>A: Copia el alias y transfiere fuera de la app
  else Efectivo
    A->>L: Pide ubicación si el cliente la concede
    L-->>A: Sucursal más cercana
  end
  A->>W: Abre WhatsApp con DNI, concepto y monto
  W->>S: Comprobante o aviso
  C->>A: Vuelve a la app
  A->>A: useRefreshOnReturn recarga créditos
  A->>A: La próxima sync de puntos ve la cuota paga
```

El pago se confirma en el circuito de la sucursal. La app guía el aviso y, al volver, refresca la deuda. `useRefreshOnReturn` solo recarga si el flujo de pago dejó el flag armado.

## Identidad y sesión

Hay dos estados locales que tienen que coincidir:

- Sesión de la app en SecureStore: nombre, sucursal y si el perfil está vinculado.
- Sesión de Supabase: el JWT con el que corren las consultas.

Si el JWT venció y la sesión local sigue guardada, las consultas correrían como anónimas y RLS devolvería vacío. Al abrir la app se exigen las dos. Si falta el JWT, se vuelve al login.

La vinculación la confirma el servidor. La app consulta ese estado en el login y cuando el perfil cambia. Un alta hecha en el mostrador se refleja en la siguiente lectura, sin un paso extra del cliente.

Caminos de vinculación presentes en el backend:

- Alta en sucursal, hecha por un empleado desde el portal.
- Vinculación por preguntas, vía Edge Function.

Hasta que uno de esos caminos confirma la identidad, `puedeConsultarCreditos` devuelve falso y la app no pide créditos.

## Datos en Postgres

Schema `appclientes`, separado del schema del portal. Tablas y funciones que sostienen la app:

- Perfiles y clientes vinculados.
- Puntos: saldo, movimientos, reglas y niveles.
- Club: beneficios por nivel mínimo.
- Ruleta y tickets.
- Ficha declarada por el cliente.
- Sucursales.

El portal lee y escribe con la clave de servicio, desde el servidor. El navegador del portal no recibe esa clave. El permiso de cada herramienta interna se chequea en el portal, porque una llamada con clave de servicio no trae el usuario del empleado dentro de RLS.

## Cache y frescura

```mermaid
flowchart LR
  Read["Lectura de créditos"]
  Mem{"Memoria, menos de 60 s"}
  Disk{"AsyncStorage, menos de 60 s"}
  Net["Edge Function"]
  UI["Pantalla"]

  Read --> Mem
  Mem -->|hit| UI
  Mem -->|miss| Disk
  Disk -->|hit| UI
  Disk -->|miss| Net --> UI
```

La invalidación borra las dos capas. El refresh al volver de un pago pide los créditos de nuevo. El TTL corto es deliberado: un saldo viejo en una financiera confunde más de lo que ahorra una llamada.

## Seguridad, en concreto

| Control | Dónde vive |
|---|---|
| JWT obligatorio para créditos y puntos | Edge Functions |
| DNI tomado del perfil vinculado | `mi_dni()` |
| Lectura de filas propias | RLS |
| Acreditación de puntos | RPC llamada con clave de servicio, solo en el servidor |
| Clave anónima en la app | Variables públicas de Expo |
| Clave de servicio | Secretos del servidor |
| Sesión local | SecureStore |
| Corte si la identidad no está verificada | Capa de API de la app, antes de cada consulta |

La muestra pública no incluye el schema, las funciones ni las migraciones.

## Qué queda fuera de esta muestra

- Código de pantallas, stores y Edge Functions.
- Migraciones y tests de base.
- Builds de Play Store y configuración de EAS.
- Cualquier dato real de clientes, sucursales o pagos.
