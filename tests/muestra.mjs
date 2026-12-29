// Expediente continuo efímero: ejercita todas las piezas y solo existe en las pruebas.
import { schema } from "../server/schema.mjs";
const media = (slot, kind, label) => ({ slot, kind, label });
export const dossier = schema.parse({
  id: "03",
  level: "Medio",
  title: "Expediente de prueba",
  category: "Investigación",
  cover: "tower",
  summary: "Falta una llave en la biblioteca. Sirve para recorrer el formato.",
  suspects: [
    {
      name: "Marta Soto",
      role: "Bibliotecaria",
      code: "MS-10",
      story: "Cerré a las ocho y dejé la llave en su gancho.",
      media: media("marta", "image", "Retrato de Marta Soto"),
    },
    {
      name: "Hugo Mena",
      role: "Guardia",
      story: "No vi a nadie entrar.",
    },
  ],
  dossier: {
    intro: [
      {
        when: "Lunes, 20:00. Biblioteca",
        text: "La biblioteca cierra. En el tablero falta una llave.",
        media: media("escena-1", "image", "Viñeta 1: el tablero vacío"),
        voice: media("voz-1", "audio", "Viñeta 1: narración"),
      },
      {
        when: "Martes, 08:10. Tu escritorio",
        text: "Llega un sobre con el registro de la noche.",
        media: media("escena-2", "image", "Viñeta 2: el sobre"),
      },
    ],
    items: [
      {
        id: "llamada",
        title: "Llamada de la mañana",
        about: "Audio",
        blocks: [
          {
            type: "media",
            media: media("llamada", "audio", "Llamada"),
            transcript: "«La llave no está. Revise el registro.»",
          },
        ],
      },
      {
        id: "registro",
        title: "Registro de puertas",
        about: "Control de acceso",
        kind: "Accesos",
        ref: "REG-02",
        note: "Tres eventos.",
        print: true,
        blocks: [
          {
            type: "table",
            search: "Busca por hora o nombre",
            columns: ["Hora", "Tarjeta", "Evento"],
            marked: [1],
            rows: [
              ["19:58", "MS-10", "Salida"],
              ["20:31", "HM-22", "Ingreso"],
              ["20:44", "HM-22", "Salida"],
            ],
          },
          {
            type: "facts",
            items: [{ name: "Tablero", text: "El gancho 4 quedó vacío." }],
          },
          {
            type: "receipt",
            title: "Café de la plaza",
            lines: ["20:10 · Un té"],
          },
          { type: "morse", title: "Cifras" },
        ],
      },
      {
        id: "plano",
        title: "Plano de la sala",
        about: "Planimetría",
        print: true,
        blocks: [
          {
            type: "plan",
            width: 400,
            height: 200,
            walls: "M10 10H390V190H10ZM200 10V190",
            zones: [
              {
                name: "Mesón",
                x: 10,
                y: 10,
                w: 190,
                h: 180,
                text: "Sin huellas.",
              },
              {
                name: "Archivo",
                x: 200,
                y: 10,
                w: 190,
                h: 180,
                text: "La ventana estaba abierta.",
              },
            ],
          },
          {
            type: "mail",
            from: "Marta Soto",
            date: "Lunes, 19:50",
            subject: "Cierre",
            text: "Dejo todo cerrado.",
          },
          {
            type: "verse",
            text: "Lo que falta en el muro\nsuena en el patio.",
            note: "Sin firma",
            initials: true,
          },
        ],
      },
    ],
    report: {
      text: "Nombra a la persona, su tarjeta y el lugar.",
      label: "Número de tarjeta",
      others: [
        {
          person: "Marta Soto",
          answers: ["MS-10"],
          error: "Marta salió a las 19:58.",
        },
      ],
      point: {
        label: "Lugar",
        answers: [["gancho", "4"]],
        error: "Falta precisar el lugar.",
      },
      person: "Hugo Mena",
      answers: ["HM-22"],
      error: "El registro no sostiene esa acusación.",
      ending: {
        tone: "trap",
        status: "Informe recibido.",
        lines: ["TRAMPA-SECRETA. Nadie de la biblioteca te contrató."],
        note: "Queda un archivo de audio sin abrir.",
        label: "Final 1 / 2",
        doc: "plano",
      },
    },
    station: { name: "PC-7", address: "Equipo 7", clock: "21:00:00" },
    systems: [
      {
        id: "audio",
        title: "Diagnóstico de audio",
        after: "informe",
        waiting: "Todavía no se habilita.",
        text: "Escribe la clave de sesión.",
        label: "Clave de sesión",
        button: "Montar archivo",
        answers: ["PATIO4"],
        error: "Clave rechazada.",
        content: {
          audio: {
            media: media("residual", "audio", "RESIDUAL.wav"),
            normal: "No se entiende.",
            reverse: "«Busca el nodo NODO-7.»",
          },
        },
      },
      {
        id: "camaras",
        title: "Cámaras IP",
        after: "audio",
        station: true,
        text: "Escribe el nodo.",
        label: "Nodo remoto",
        button: "Conectar",
        answers: ["NODO-7"],
        error: "El nodo no responde.",
        content: {
          cameras: [
            {
              name: "CAM-01",
              media: media("cam-1", "video", "Cámara 1"),
              morse: true,
            },
            {
              name: "CAM-02",
              media: media("cam-2", "video", "Cámara 2"),
              scene: { type: "knocks", value: "482" },
            },
            {
              name: "CAM-03",
              media: media("cam-3", "video", "Cámara 3"),
              scene: { type: "sign", text: "PATIO", small: "Puerta 2" },
            },
          ],
        },
      },
      {
        id: "remoto",
        title: "Escritorio remoto",
        after: "camaras",
        station: true,
        wait: 10,
        text: "Escribe el PIN.",
        label: "PIN",
        button: "Entrar",
        digits: 3,
        tries: 3,
        answers: ["482"],
        error: "PIN incorrecto.",
        content: {
          apps: [
            {
              name: "Mensajes",
              blocks: [
                {
                  type: "chat",
                  messages: [
                    { from: "20:50", text: "Está en el patio.", alert: true },
                  ],
                },
                {
                  type: "facts",
                  items: [
                    {
                      name: "Entrega",
                      text: "Alameda 100",
                      send: "Alameda 100, Santiago",
                    },
                  ],
                },
              ],
            },
          ],
          dispatch: {
            name: "Central",
            text: "Escribe la dirección.",
            label: "Dirección",
            button: "Enviar",
            answers: [["alameda", "100"]],
            error: "No encontraron nada.",
            ending: {
              tone: "truth",
              status: "Llave recuperada.",
              lines: ["VERDAD-SECRETA. Estaba bajo la fuente del patio."],
              label: "Final verdadero 2 / 2",
            },
          },
        },
      },
    ],
    hints: [
      { when: [], label: "Comienzo", text: "Lee el registro." },
      {
        when: [["doc:registro", "doc:plano"]],
        label: "El registro",
        text: "Mira la hora de las 20:31.",
        direct: "PISTA-SECRETA. Acusa a Hugo Mena.",
      },
      {
        when: [["informe"]],
        label: "Después del informe",
        text: "Abre el audio.",
        direct: "CLAVE-SECRETA. Es el patio con un cuatro.",
      },
    ],
  },
});
