# Product Requirements Document - RedAlimento

**Autor:** gcs
**Fecha:** 2026-03-18

## Resumen Ejecutivo

RedAlimento es un ecosistema comunitario diseñado para erradicar el desperdicio alimentario local al conectar comercios con excedentes directamente con vecinos y organizaciones sociales. La plataforma facilita la redistribución eficiente mediante una red de voluntarios, asegurando que los nutrientes fluyan hacia donde más se necesitan de forma transparente y segura. El objetivo es transformar un residuo logístico en un activo social, fortaleciendo la solidaridad de barrio y garantizando que ningún alimento se pierda mientras haya una necesidad insatisfecha.

### Qué hace especial a RedAlimento

Lo que diferencia a RedAlimento es su enfoque en la **confianza radical y la fricción mínima**. Mediante el protocolo "Trust Mycelial" (validación por código QR), garantizamos la integridad ética de cada lote. El sistema "Digital Aroma" permite a los comercios publicar excedentes con un solo clic, mientras que la gamificación "Waggle Dance" otorga reconocimiento social a los voluntarios, convirtiendo la logística de barrio en un movimiento comunitario visible y gratificante.

## Clasificación del Proyecto

- **Tipo de Proyecto:** Aplicación Móvil / Web App (Híbrida PWA)
- **Dominio:** Social / Logística de Proximidad
- **Complejidad:** Media (Tiempo Real, Geolocalización, Validación QR)
- **Contexto:** Greenfield (Nuevo desarrollo)

## Filosofía de Diseño (Biomímesis)

RedAlimento se inspira en sistemas biológicos para resolver problemas logísticos urbanos:

- **Red Micelial:** Las ONGs y asociaciones actúan como una red inteligente que detecta la necesidad y canaliza los nutrientes (comida).
- **Polinizadores:** Los voluntarios son vecinos que aprovechan sus rutas habituales para "polinizar" el barrio con excedentes.
- **Rastro de Feromonas:** El sistema utiliza notificaciones de intensidad variable según la urgencia de caducidad del alimento.

## Criterios de Éxito

### Éxito del Usuario

- **Donante:** Publicación en <30 segundos; percepción de utilidad social.
- **Voluntario:** Identificación de lotes cercanos en <1 min; obtención de reconocimiento "Waggle Dance".
- **Beneficiario:** Recepción de alimentos seguros mediante validación QR.

### Éxito del Proyecto (Métricas)

- **Impacto Social:** Incrementar semanalmente los Kg de comida salvada.
- **Adopción:** Lograr al menos un "Barrio Activo" (5 comercios, 10 voluntarios, 2 ONGs) en el primer mes.
- **Retención:** >80% de los comercios repiten la donación tras la primera experiencia.

## User Journeys (Historias de Usuario)

### Paco el Panadero (Donante)

- **Situación:** 19:30h, 15 barras de pan sobrantes. Paco quiere cerrar y no tirar comida.
- **Acción:** Publica en un clic usando su plantilla "Pan Diario".
- **Resultado:** Recibe aviso de que Lucía lo ha reclamado. Paco entrega el pan y cierra con orgullo.

### Lucía la Vecina (Voluntaria)

- **Situación:** Lucía pasea a su perro a las 20:00h. Quiere ayudar sin horarios fijos.
- **Acción:** Ve el lote de Paco en el mapa a 200m y lo reclama para la "ONG Sol".
- **Resultado:** Entrega el pan, escanea el QR y gana puntos de "Polinizadora".

### Asociación Vecinal Sol (Receptor)

- **Situación:** Preparan cenas sociales y necesitan pan fresco.
- **Acción:** Muestran su QR único a Lucía al recibir el lote.
- **Resultado:** El ciclo se cierra de forma transparente y el pan llega a la mesa.

## Alcance del Proyecto (Roadmap)

### Fase 1: MVP (El Ciclo Vital)

- Registro de roles (Comercio, Voluntario, ONG).
- Mapa interactivo y geolocalización en tiempo real.
- Flujo de Publicar-Reclamar-Validar (QR Handshake).
- Notificaciones PWA de cercanía.

### Fase 2: Crecimiento (El Barrio Activo)

- **Waggle Dance:** Sistema de gamificación e insignias sociales.
- **Digital Aroma:** Plantillas de publicación inteligente.
- **Impact Dashboard:** Estadísticas detalladas de impacto para usuarios.

### Fase 3: Visión (Ecosistema Total)

- **Bio-Logística IA:** Optimización predictiva de rutas.
- **Escalabilidad:** Herramientas para nuevas comunidades autónomas.

## Requisitos Funcionales (Contrato de Capacidad)

### Gestión de Usuarios y Roles

- **FR1:** Registro con roles diferenciados y validación de email.
- **FR2:** Perfiles con direcciones protegidas y horarios de servicio.
- **FR3:** Visualización de historial de impacto y reputación.

### Publicación y Descubrimiento

- **FR4:** Publicación de lotes con fotos, peso, alérgenos y urgencia.
- **FR5:** Visualización cartográfica (Mapa) de lotes en tiempo real.
- **FR6:** Filtros dinámicos por radio de distancia y categoría.
- **FR7:** Ocultación automática de lotes expirados.

### Logística y Validación

- **FR8:** Reclamación exclusiva de lotes (cambio de estado a "En Camino").
- **FR9:** Notificaciones push/in-app inmediatas tras cambios de estado.
- **FR10:** Generación y escaneo de QR dinámico para cierre de ciclo.
- **FR11:** Sistema de detección automática de "Lotes Perdidos" para control de fraude.

### Social y Gobernanza

- **FR12:** Panel de métricas de impacto (Kg, CO2).
- **FR13:** Firma digital de descargo de responsabilidad legal.
- **FR14:** Privacidad granular de la ubicación exacta (solo tras reclamación).

## Requisitos No-Funcionales (Calidad)

### Rendimiento y Escalabilidad

- **Velocidad:** Mapa cargado en <2s; notificaciones en <5s.
- **Concurrencia:** Soporte para 10.000 usuarios simultáneos en horas pico.

### Seguridad y Privacidad

- **Cumplimiento:** GDPR / LOPDGDD (España); datos encriptados (TLS 1.2+).
- **Integridad:** Tokens OTP en el QR para evitar duplicados.

### Accesibilidad y Disponibilidad

- **Inclusión:** Estándar WCAG 2.1 Nivel AA; interfaz de alta visibilidad.
- **Uptime:** 99,9% de disponibilidad (crítico en franjas 19h-22h).

### Integración Técnica

- **PWA:** Instalable, offline-first (Service Workers), Web Push API.
- **Maps:** Integración con Google Maps / Leaflet para geocodificación.