# Cubo por voz

Un cubo de Rubik 3x3 en 3D que se maneja hablando y se gira con la mano delante de la cámara.

### [Abrir el cubo](https://ospain.github.io/audio_rubik/)

![El cubo a mitad de una permutación T](captura.png)

## Cómo se usa

1. Abre el enlace en **Chrome** o **Edge**, mejor en un ordenador.
2. Pulsa **Hablar al cubo** y permite usar el micrófono.
3. Di una orden, por ejemplo «mezclar» o «R U R prima U prima».

No hace falta instalar nada ni tener cuenta.

| Quiero… | Digo… |
|---|---|
| Mover una cara | «R», «U prima», «F dos», «M» |
| Hacer una secuencia | «sexy move», «sune», «permutación T», «OLL 21» |
| Mezclar | «mezclar» |
| Cronometrar una resolución | «cronometrar» |
| Corregir | «deshacer» |
| Girar el cubo con la mano | «activa la cámara» |

La cara que tienes delante es siempre F, y el resto de letras se cuentan desde ella. La lista completa está en el botón **Qué puedo decir**. También puedes escribir las órdenes.

Para girar el cubo con la mano, junta el pulgar y el índice, o cierra el puño, y muévela. Ábrela para soltarlo.

## Privacidad

- **Voz:** la reconoce tu navegador, que envía el audio a su propio servicio mientras el micrófono está activo. Necesita internet.
- **Cámara:** la imagen se analiza en tu equipo y no se envía a ningún sitio.
- **Tiempos:** se guardan solo en tu navegador.

## Usarlo sin la página web

En Windows, descarga el proyecto con **Code > Download ZIP**, descomprímelo y haz doble clic en `Abrir cubo.cmd`. Deja abierta la ventana negra mientras juegas.

## In English

A 3D Rubik's cube you control with your voice and turn with your hand. The interface is in Spanish. Open the link above in Chrome or Edge, press **Hablar al cubo**, allow the microphone and say moves such as "R", "U prima" or "permutación T". To speak English ("R prime", "T perm"), open **Qué puedo decir** and change the language at the bottom to *Inglés*.

## Hecho con

[Three.js](https://threejs.org) (MIT), [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0) y la tipografía [Rubik](https://fonts.google.com/specimen/Rubik) (OFL). Sus licencias están en `lib`.
