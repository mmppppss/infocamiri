Ejemplo por Fases
========

Hagan lluvia de ideas:
---
- Red de noticias multitenant
- sistemas de bots omnicanal
- Sistema para la universidad

Elegimos la mejorcita digamos la Red de noticias

Luego un foda
---
- F: un solo codigo para todas las cuidades
- O: las noticas webs actuales solo son de cuidades principales 
- D: No tengo periodistas en cada cuidad
- A: Que me copien el negocio

Luego un ishikawa 6M
---

    PERSONAS               MAQUINAS                 METODOS
  no hay periodistas    no hay webs solo fb       publican en fb y se pierde 
     \                     \                           \
--------------------------------------------------------------------> no hay noticias locales
     /                     /                           / 
  no se verifica        nadie paga publicidad     no se toman en cuenta         
    MATERIALES             DINERO                   MEDIOS/LUGAR


Luego un manifiesto
---
*Son las reglas y objetivos de tu sistema*

NotiRed.
- Es un medio para cada pueblo o ciudad. 
- No mezclamos noticias.
- Si no está verificado en fuente local, no se publica.
- Rápido antes que bonito.
- El negocio de XX anuncia solo en XX.
- Nada de publicidad que no le sirve.
- Un solo sistema, muchas ciudades. Si mejora una, mejoran todas.

Luego modelado
---
No les recomiendo UML, Mejor C4
- 1. **CONTEXTO**: Lectores en cada pueblo cuidad, con muchas vistas podemos vender publicidad 

- 2. **CONTENEDORES**: 
  > Frontend en Vite React
  > Backend en PHP
  > Base de Datos en MySQL
  > DNS y acceso por cloudfare a traves de wildcards

- 3. **COMPONENTES**
  > Frontend: Componentes reutilizables react, Temas, Enrutador, Consumo de API, login
  > Backend: Enrutador, Conexion a la DB, Middlewares, Authenticacion
  > Base de datos: Tablas, Procediminetos, Triggers
  > DNS: registros cloudfare 

- 4. **CODIGO**
  Codigo de procesos importantes    

Una base funcional
---
Hacer los Componentes minimos para empezar a probar

Luego un MVP
---
**Producto Minimo Viable**
Hacemos las funcionalidades suficentes para que se pueda desplegar con el funcionamiento basico
Osea que ya funcione

Luego funcionalidades extra
---
Agregamos cosas que vemos que faltan en el MVP

Mejora de UI
---
Mejorar interfaz de usuario

Mejora de UX
---
Mejorar funcionamiento, tiempos, sugerencias

Servidores
---
Subida y Pruebas de que funcione el sistema
Escalado vertical y horizontal

Ciclo Ci/CD
---
Integracion continua y desarrollo continuo
Hay que programar algo que integre los cambios **automaticamente** al servidor de produccion 
Programar cambios -> poner en rama main -> subir a github -> github actions -> subida al servidor -> listo 

producción
---
El programa funcionando correctamente
