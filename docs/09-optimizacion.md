# 9. Optimización: piezas por minuto

El 15 % de la nota mide la **eficiencia de ciclo**. Esta sección resume qué limita la producción en
la celda real (Factory I/O + CODESYS), qué se hizo para aprovecharla y los números medidos.

## 9.1 Resultado medido en planta

Corrida continua en Factory I/O con CODESYS Control Win, sin intervención del operador:

| Inicio | Fin | Duración | Productos terminados | Ritmo sostenido |
|---|---|---|---|---|
| 21:45:36 | 22:18:19 | ~33 min | **100** (24 tapas azules, 26 tapas verdes, 25 bases azules, 25 bases verdes) | **≈ 3,0 productos/min** |

- Ocupación medida: **MC1 89 %**, MC2 81 % (tablero web, `GVL_HMI.rUtilMC1/2`).
- Cero detenciones, cero errores de segregación; la regla de alternancia reparte los cuatro tipos por igual.
- El indicador "productos por minuto, último minuto" del tablero oscila entre 2 y 5 porque los
  productos salen en ráfagas; el dato válido es el promedio largo de la tabla.

Evolución durante el desarrollo (misma escena):

| Versión | Ritmo sostenido | Cambio principal |
|---|---|---|
| Inicial | se detenía a los 10-15 min | piezas pegadas y conteos desfasados |
| Una pieza por tramo | ≈ 2,6 productos/min | M3 y ramas de a una pieza; descuento automático de piezas fantasma |
| **Retardo de parada en ramas 20 s + salidas temporizadas** | **≈ 3,0 productos/min** | el crudo siguiente espera junto a la bahía; M8/M9 nunca dejan producto detenido |

## 9.2 Dónde está el cuello de botella

La regla del jurado alterna tapas y bases para cada color, así que **la mitad de las piezas va a cada
centro de mecanizado**. MC1 (tapa ≈ 6 s de mecanizado más carga y descarga del robot) es más lento
que MC2 (base ≈ 3 s), por lo que **MC1 limita la celda**: su ocupación es la más alta. Los tiempos de
mecanizado y del robot son fijos en Factory I/O, así que la única palanca es que MC1 nunca espere pieza.

## 9.3 Qué hace el programa para no perder ciclo

| Medida | Parámetro | Efecto |
|---|---|---|
| M3 lleva una pieza a la vez | `iMainCapacity = 1` | cada crudo pasa solo por la visión: lectura y desvío siempre correctos |
| Una pieza por rama y bahía con retención | `iBranchCapacity = 1`, `xBayHold` | el robot nunca encuentra dos piezas juntas (se le caían) |
| Retardo a la orden de parar de M4/M5 | `tBranchStopDelay = 20 s` | el crudo que el sorter acaba de entregar sube completo a la rama y queda cerca de la bahía: el robot espera menos |
| La rama marcha mientras el sorter le entrega | `axFeeding` en `FB_WheelSorter` | ninguna pieza queda atascada en la boca de la rama |
| Salidas con marcha temporizada tras cada producto | `tOutRun = 10 s` | ningún producto queda detenido en M6–M9; vacías se detienen (ahorro de energía) |
| Descuento automático de piezas fantasma | `tBranchLost = 13 s`, `tMainLost = 20 s` | un conteo desfasado se corrige solo (aviso 25) en vez de bloquear la celda |
| Seguimiento sincronizado al arrancar | arranque desde IDLE o Play de Factory I/O | el primer crudo sale apenas se pulsa Start |

## 9.4 Lo que se probó y se descartó

- **Cola de dos piezas por máquina:** S8/S9 están dentro de la bahía, así que la segunda pieza no
  tenía dónde esperar y entraba a la bahía ocupada. Requiere un sensor de espera antes de la bahía;
  con MC1 ya cerca del 90 % la ganancia esperada es pequeña.
- **M4/M5 siempre en marcha:** evitaba atascos pero perdía la parada en la bahía; el retardo de 20 s
  logra lo mismo conservando el ahorro de energía.

> Repartir más piezas a MC2 (la máquina rápida) subiría la producción, pero la observación del
> jurado fija la alternancia por color. Se respeta la regla y se exprime el ritmo de MC1.
