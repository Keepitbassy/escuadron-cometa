# Pilotaje unificado — prueba experimental

Base revisada: b39f4e4 (main), que conserva los cambios 7546f56 y d1fdc16.
No requiere cambiar server.js ni las rutas estáticas: el juego sigue en un HTML único.

## Comportamiento
- Dirección: mando activo > joystick táctil capturado > teclas de dirección > movimiento del ratón.
- Si otro dispositivo toma los ejes, el ratón queda en reposo hasta un nuevo movimiento deliberado.
- Clic, espacio/J, botón de disparo del mando y táctil se combinan como una sola petición de disparo, sin cancelar el pilotaje ni duplicar cadencia.
- Zona muerta radial; curva de potencia 0.90 en ratón y 1.35 en mando/táctil; teclado digital con vector diagonal normalizado. La inversión vertical es común.
- Ratón: radio de referencia = mitad del lado menor del viewport; dead 0.02, saturación 0.40 (ajuste de respuesta v2 tras prueba de usuario). Mando: dead 0.15, activa a 0.20 y satura a 0.95. Táctil: dead 0.06, satura a 1.
- La dirección base tiene magnitud máxima 1; la agilidad por nave, zoom, giro cerrado con inclinación, turbo y freno siguen siendo comunes.
- Láser humano estrictamente frontal incluso con enemigo fijado. Se conserva la fijación visual y la marca de equipo, cámara de blanco, misiles guiados, minas, IA de bots, daño, proyectiles y cooldown.
- Todos los clientes de una sala deben utilizar la misma versión. El servidor retransmite los vectores enviados por el cliente, por lo que no se introduce validación antitrampas en servidor.

## Pruebas automatizadas
Node >=18 (sin dependencias):

    npm test

Las pruebas usan node:test y ejecutan partes reales del HTML en un contexto VM con eventos DOM y gamepads simulados. No prueban WebGL, latencia real ni la sensación física del mando.

## Prueba manual antes de integrar

1. Lanzar `npm start` desde esta rama y abrir http://localhost:8080. Elegir una sola nave para todos los ensayos.
2. Ratón: mover a la derecha hasta giro máximo; presionar W. La nave solo debe subir; soltar W y no mover el ratón: ambos mandos de dirección quedan en cero. Moverlo nuevamente: recupera control.
3. Mando conectado: mover ratón con stick neutro, pulsar disparo y verificar que dirección no cambia. Mover stick a la izquierda: solo manda el stick; al soltarlo el ratón no reactiva una dirección anterior.
4. Disparar con clic mientras se pilota con WASD. Repetir con espacio, gamepad y touch; comprobar que no hay disparos dobles.
5. En pantalla táctil, tomar la palanca flotante con pulgar izquierdo: al centrarla debe permitir vuelo recto. Soltarla, cambiar de vista y verificar que no quedan ejes activos.
6. Activar "Invertir eje vertical": subir y bajar con los cuatro dispositivos, comprobar el mismo sentido invertido.
7. Con el mismo tipo de nave, sin turbo/freno, inclinación ni zoom, medir el tiempo de giro de 180° horizontal con mouse saturado, stick a tope, joystick táctil al límite y D mantenida. La diferencia debería quedar dentro del 5% a FPS comparables. No comparar naves con distinta agilidad.
8. En duelo con un objetivo cruzando el morro, fijar blanco y disparar con cada dispositivo. El láser sigue el morro; los misiles conservan fijación. Verificar misma cadencia y daño si ambos jugadores tienen los mismos power-ups.
9. En multijugador, usar dos clientes de esta misma rama (mando vs ratón/teclado), intercambiar dispositivos y repetir. Revisar HUD, marcas, sincronización y que no se dupliquen proyectiles. Aún requiere ejecución humana.
10. Cambiar de ventana, ocultar pestaña, redimensionar y morir mientras se mantiene clic: no debe quedar disparo ni giro del ratón atascado.

Criterio de integración: todos los automatizados pasan y ambos jugadores confirman dirección frontal, velocidad equivalente y transición sin ejes residuales. Ajustar sensibilidad tras jugar, sin cambiar el límite 1 ni otorgar ayuda exclusiva a un dispositivo.
