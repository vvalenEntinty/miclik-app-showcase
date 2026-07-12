# MiClik App — Showcase

App móvil para los clientes de una financiera de créditos personales. Este repo es una **muestra**, no el código fuente completo: la app maneja datos financieros reales de clientes, así que el repo de producción es privado. Acá comparto capturas reales y algunos fragmentos de código que no tocan lógica de negocio ni datos sensibles.

## Qué hace

- Ver créditos activos, cuotas y próximos vencimientos
- Pagar cuotas desde la app
- Sistema de puntos: acumulación, staking y canje por beneficios
- Onboarding guiado con tutorial interactivo paso a paso

## Mi rol

Desarrollo full stack de la app completa: React Native + backend (Supabase), diseño del flujo de puntos y del onboarding.

## Stack

Expo 54 · React Native 0.81 · Expo Router 6 · TypeScript · Supabase · Zustand · AsyncStorage / SQLite (cache local)

## Capturas

<p float="left">
  <img src="screenshots/inicio.jpeg" width="260" alt="Pantalla de inicio" />
  <img src="screenshots/prestamos.jpeg" width="260" alt="Pantalla de préstamos" />
  <img src="screenshots/puntos.jpeg" width="260" alt="Pantalla de puntos" />
</p>

## Código de muestra

Tres archivos sin lógica de negocio ni datos de clientes, elegidos para mostrar cómo escribo código:

- [`samples/useRefreshOnReturn.ts`](samples/useRefreshOnReturn.ts) — hook que detecta cuando la app vuelve del background después de un flujo externo (ej. pago en el navegador) y dispara un refresh automático.
- [`samples/cache.ts`](samples/cache.ts) — cache en dos capas (memoria + AsyncStorage) con TTL, para no repetir llamadas innecesarias a la API.
- [`samples/TutorialOverlay.tsx`](samples/TutorialOverlay.tsx) — componente del onboarding: calcula la posición de un "spotlight" dinámico sobre distintos elementos de la UI y ubica el tooltip según el espacio disponible en pantalla.

---

¿Querés ver más código o una demo en vivo? [Contactame](https://www.linkedin.com/in/valentin-gonzalo-fiaccola-b0ab92369/).
