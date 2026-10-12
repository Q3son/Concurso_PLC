# 9. Optimización: piezas por minuto

El 15 % de la nota mide la **eficiencia de ciclo**. Esta sección resume qué limita la producción en
la celda real (Factory I/O + CODESYS), qué se hizo para aprovecharla y los números medidos.

## 9.1 Resultado medido en planta

Corrida continua en Factory I/O con CODESYS Control Win desde planta vacía, sin intervención:

| Tiempo | Productos | Ocupación MC1 / MC2 |
|---|---|---|
| 5 min | 14 | 90 % / 80 % |
| 10 min | 32 | 95 % / 87 % |
| 20,4 min | **67** (16 tapas azules, 17 tapas verdes, 17 bases azules, 17 bases verdes) | **96 % / 90 %** |

- Ritmo sostenido en régimen: **≈ 3,4 productos/min**; las dos máquinas trabajan casi a la par.
- Cero detenciones y cero errores de segregación; la regla de alternancia reparte los cuatro tipos por igual.
- El indicador "productos por minuto, último minuto" oscila porque los productos salen en ráfagas;
  el dato válido es el promedio largo de la tabla.

Evolución durante el desarrollo (misma escena):

| Versión | Ritmo sostenido | Cambio principal |
|---|---|---|
| Inicial | se detenía a los 10-15 min | piezas pegadas y conteos desfasados |
| Una pieza por tramo | ≈ 2,6 productos/min | M3 y ramas de a una pieza; descuento automático de piezas fantasma |
| Retardo de parada en ramas + salidas temporizadas | ≈ 3,0 productos/min | el crudo siguiente espera junto a la bahía |
| **Alimentación alterna MC1/MC2 con dos crudos en M3** | **≈ 3,4 productos/min** | las dos máquinas reciben pieza casi a la vez: una cola por tiempos, sin sensores extra |

## 9.2 Dónde está el cuello de botella

La regla del jurado alterna tapas y bases para cada color, así que **la mitad de las piezas va a cada
centro de mecanizado**. MC1 (tapa ≈ 6 s de mecanizado más carga y descarga del robot) es más lento
que MC2 (base ≈ 3 s), por lo que **MC1 limita la celda**: su ocupación es la más alta. Los tiempos de
mecanizado y del robot son fijos en Factory I/O, así que la única palanca es que MC1 nunca espere pieza.

## 9.3 Qué hace el programa para no perder ciclo

| Medida | Parámetro | Efecto |
|---|---|---|
| Alimentación alterna por máquina | `xAltFeed`, `xSmartFeed` | se elige el color cuyo destino es la máquina contraria a la última: MC1, MC2, MC1... La alternancia por color del jurado no cambia, solo el orden de entrada |
| Dos crudos en M3 separados por tiempo | `iMainCapacity = 2`, `tMergeGap = 2,25 s` | el sorter entrega uno a cada máquina casi seguidos; con menos de ~2,2 s la visión los confunde (alarma 11) |
| Una pieza por rama y bahía con retención | `iBranchCapacity = 1`, `xBayHold` | el robot nunca encuentra dos piezas juntas (se le caían) |
| Retardo a la orden de parar de M4/M5 | `tBranchStopDelay = 33 s` | el crudo que el sorter acaba de entregar sube completo a la rama y queda cerca de la bahía: el robot espera menos |
| La rama marcha mientras el sorter le entrega | `axFeeding` en `FB_WheelSorter` | ninguna pieza queda atascada en la boca de la rama |
| Salidas mientras la máquina trabaja y 10 s después | `tOutRun = 10 s` | ningún producto queda detenido en M6–M9; vacías se detienen (ahorro de energía) |
| Descuento automático de piezas fantasma | `tBranchLost = 13 s`, `tMainLost = 20 s` | un conteo desfasado se corrige solo en vez de bloquear la celda; no se muestra como alarma porque no requiere acción del operador (ISA-18.2), se activa con `xWarnLost` |
| Seguimiento sincronizado al arrancar | arranque desde IDLE o Play de Factory I/O | el primer crudo sale apenas se pulsa Start |

## 9.4 Lo que se probó y se descartó

- **Cola de dos piezas por máquina:** S8/S9 están dentro de la bahía, así que la segunda pieza no
  tenía dónde esperar y entraba a la bahía ocupada. Requiere un sensor de espera antes de la bahía;
  con MC1 ya cerca del 90 % la ganancia esperada es pequeña.
- **M4/M5 siempre en marcha:** evitaba atascos pero perdía la parada en la bahía; el retardo de 20 s
  logra lo mismo conservando el ahorro de energía.

> Repartir más piezas a MC2 (la máquina rápida) subiría la producción, pero la observación del
> jurado fija la alternancia por color. Se respeta la regla y se exprime el ritmo de MC1.
