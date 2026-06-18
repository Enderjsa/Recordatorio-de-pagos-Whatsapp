import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini client on the server securely
const geminiApiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (geminiApiKey) {
  aiClient = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
} else {
  console.warn("ADVERTENCIA: No se encontró la variable de entorno GEMINI_API_KEY. Las funciones de IA funcionarán con datos simulados.");
}

// Helper function to handle robust content generation with retry and fallback
async function generateContentWithRetry(
  params: {
    contents: any;
    config?: any;
    primaryModel?: string;
    fallbackModel?: string;
  }
) {
  const primaryModel = params.primaryModel || "gemini-flash-latest";
  const fallbackModel = params.fallbackModel || "gemini-3.1-flash-lite";
  
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  
  let lastError: any = null;
  // Try with Primary Model (with Retries)
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (!aiClient) throw new Error("GoogleGenAI client is not initialized.");
      const response = await aiClient.models.generateContent({
        model: primaryModel,
        contents: params.contents,
        config: params.config,
      });
      return response;
    } catch (error: any) {
      lastError = error;
      const isUnavailable = error.message?.includes("503") || 
                            error.message?.includes("UNAVAILABLE") || 
                            error.message?.includes("high demand") || 
                            error.status === 503;
      
      if (isUnavailable) {
        console.log(`[Gemini Attempt ${attempt} failed with 503/UNAVAILABLE for model ${primaryModel}]. Retrying in ${attempt * 1000}ms...`);
        await wait(attempt * 1000);
      } else {
        throw error;
      }
    }
  }

  // Fallback to simpler model if primary consistently fails due to heavy demand
  console.log(`[Gemini primary model ${primaryModel} failed after 3 attempts. Trying fallback model ${fallbackModel}...]`);
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      if (!aiClient) throw new Error("GoogleGenAI client is not initialized.");
      const response = await aiClient.models.generateContent({
        model: fallbackModel,
        contents: params.contents,
        config: params.config,
      });
      return response;
    } catch (error: any) {
      lastError = error;
      const isUnavailable = error.message?.includes("503") || 
                            error.message?.includes("UNAVAILABLE") || 
                            error.message?.includes("high demand") || 
                            error.status === 503;
      
      if (isUnavailable) {
        console.log(`[Gemini Fallback Attempt ${attempt} failed with 503/UNAVAILABLE for model ${fallbackModel}]. Retrying in ${attempt * 1000}ms...`);
        await wait(attempt * 1000);
      } else {
        throw error;
      }
    }
  }

  throw lastError;
}

// 1. API: Parse raw billing reports with Gemini
app.post("/api/parse-report", async (req, res) => {
  const { rawText } = req.body;

  if (!rawText || typeof rawText !== "string") {
    return res.status(400).json({ success: false, error: "El texto del reporte es obligatorio." });
  }

  if (!aiClient) {
    // Return sample parsed rows if API Key is not set, to allow the app to work gracefully
    return res.json({
      success: true,
      error: "Modo de demostración activo (Sin clave de API en el servidor). Se ha generado un reporte de prueba.",
      debtors: [
        {
          name: "Alejandro Pérez",
          phone: "+584141234567",
          monthlyDetails: [
            { month: "Abril", amount: 60 },
            { month: "Mayo", amount: 65 }
          ],
          totalPending: 125
        },
        {
          name: "María Gómez",
          phone: "+584249876543",
          monthlyDetails: [
            { month: "Mayo", amount: 65 }
          ],
          totalPending: 65
        },
        {
          name: "Carlos Rodríguez",
          phone: "+584125554433",
          monthlyDetails: [
            { month: "Marzo", amount: 50 },
            { month: "Abril", amount: 60 },
            { month: "Mayo", amount: 65 }
          ],
          totalPending: 175
        }
      ]
    });
  }

  try {
    const prompt = `
      Eres un experto en extracción de datos escolares y administrativos. Tu tarea consiste en tomar un reporte de facturación escolar desorganizado, texto plano copiado y pegado de una hoja o de un sistema administrativo antiguo, y convertirlo en una lista estructurada de representantes que tienen deudas pendientes.

      Aquí está el texto del reporte copiado por el usuario:
      --------------------------------------------------
      ${rawText}
      --------------------------------------------------

      Para cada representante detectado, debes extraer los siguientes campos de forma precisa:
      1. Su nombre completo (representante).
      2. Su número de celular/contacto para WhatsApp. Debe consistir únicamente en números con su código de país si es posible (ejemplo: +584141234567 o 584141200000 o el formato local provisto sin espacios ni guiones). Si el número carece de código de país, déjalo como está.
      3. El listado mensual de deudas: cada mes listado con su respectivo monto mensual (ej. [{"month": "Enero", "amount": 40}]).
      4. El monto total pendiente de ese representante. Si el texto no especifica un total pero tiene deudas mensuales individuales, suma tú mismo los montos de forma precisa.

      Devuelve EXCLUSIVAMENTE una respuesta JSON con el siguiente esquema:
      {
        "debtors": [
          {
            "name": "Nombre exacto o estimado del representante",
            "phone": "Solo dígitos con código de país si se deduce, ej. 584141234567",
            "monthlyDetails": [
              { "month": "Nombre del Mes", "amount": 100.25 }
            ],
            "totalPending": 100.25
          }
        ]
      }

      Asegúrate de:
      - Extraer la mayor cantidad posible de personas reales que tengan deudas.
      - Descartar encabezados del sistema, firmas o fechas generales de emisión al procesar registros individuales.
      - No incluir texto introductorio o aclaratorio en tu respuesta. El cuerpo del mensaje debe ser estrictamente un JSON válido para que se pueda parsear directamente.
    `;

    const response = await generateContentWithRetry({
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["debtors"],
          properties: {
            debtors: {
              type: Type.ARRAY,
              description: "Lista de deudores detectados y estructurados",
              items: {
                type: Type.OBJECT,
                required: ["name", "phone", "monthlyDetails", "totalPending"],
                properties: {
                  name: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  totalPending: { type: Type.NUMBER },
                  monthlyDetails: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      required: ["month", "amount"],
                      properties: {
                        month: { type: Type.STRING },
                        amount: { type: Type.NUMBER }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const parsedJson = JSON.parse(response.text || "{}");
    return res.json({
      success: true,
      debtors: parsedJson.debtors || []
    });

  } catch (error: any) {
    console.error("Error al procesar el reporte con Gemini:", error);
    return res.status(500).json({
      success: false,
      error: "Ocurrió un error al procesar el reporte mediante Inteligencia Artificial: " + (error.message || error)
    });
  }
});

// 2. API: Generate personalized message templates with Gemini
app.post("/api/generate-template", async (req, res) => {
  const { tone, schoolName, extraInstructions } = req.body;

  if (!tone || !schoolName) {
    return res.status(400).json({ success: false, error: "El tono y el nombre del colegio son obligatorios." });
  }

  if (!aiClient) {
    // Fallback templates when API key is missing
    let templateText = "";
    if (tone === "polite") {
      templateText = `Estimado(a) representante {{nombre}},\n\nLe saludamos cordialmente del colegio *${schoolName}*. Esperamos que se encuentre muy bien.\n\nLe escribimos de manera preventiva para informarle que al día de hoy registra un saldo pendiente de *${"$"}{{total_pendiente}}* correspondiente a los siguientes meses:\n{{detalle_deuda}}\n\nAgradecemos su valioso apoyo y compromiso con la educación de su representado. Para reportar su transferencia o pago, puede responder a este número.\n\nAtentamente,\n*Administración de ${schoolName}* 🏫`;
    } else if (tone === "formal") {
      templateText = `Estimado Representante {{nombre}},\n\nReciba un atento saludo de la Dirección Administrativa de la Unidad Educativa *${schoolName}*.\n\nPor medio de la presente, nos dirigimos a usted con la finalidad de recordarle el cumplimiento oportuno de sus compromisos arancelarios. Actualmente, su balance refleja deudas acumuladas por un valor total de *${"$"}{{total_pendiente}}* (Meses: {{meses_pendientes}}).\n\nPara garantizar la continuidad operativa de los servicios, le solicitamos ponerse al día a la brevedad posible.\n\nSin otro particular a qué hacer referencia,\n\nAtentamente,\n*Coordinación de Cobranzas, ${schoolName}*`;
    } else {
      templateText = `⚠️ *RECORDATORIO DE PAGO URGENTE* ⚠️\n\nEstimado representante {{nombre}},\n\nLe contactamos del colegio *${schoolName}* de forma urgente. Al revisar nuestros controles contables, observamos con preocupación que mantiene deudas pendientes de pago por un total acumulado de *${"$"}{{total_pendiente}}* correspondientes a:\n{{detalle_deuda}}\n\nLe recordamos la importancia de regularizar esta situación administrativa inmediatamente para evitar cargos por mora o suspensiones en procesos complementarios.\n\nPor favor, comuníquese con administración hoy mismo para verificar sus transferencias.\n\nDepartamento de Cobros - *${schoolName}*`;
    }

    return res.json({
      success: true,
      templateText,
      warning: "Creado usando plantillas predefinidas locales (Clave de API de Gemini ausente)."
    });
  }

  try {
    const toneDescription = {
      polite: "amigable, empático, educado y comprensivo pero claro. Enfocado en la colaboración.",
      formal: "profesional, corporativo, institucional, formal, utilizando lenguaje técnico administrativo.",
      urgent: "urgente, imperativo, claro, señalando con firmeza que el pago está muy atrasado y pidiendo acción inmediata para regularizar la situación administrativa."
    }[tone] || "profesional y equilibrado";

    const prompt = `
      Genera una plantilla de recordatorio de cobros o facturación escolar por WhatsApp para el colegio o escuela institucional llamada "${schoolName}".
      
      Debes incluir los siguientes tags o marcadores de posición obligatoriamente que luego serán reemplazados dinámicamente por la aplicación:
      - {{nombre}} : Para colocar el nombre del representante.
      - {{total_pendiente}} : Para colocar la suma total de dinero que debe.
      - {{meses_pendientes}} : Para listar los meses atrasados (ej. 'Enero, Febrero').
      - {{detalle_deuda}} : Para detallar los meses uno por uno con sus respectivos montos individuales (ej: "- Enero: $50\\n- Febrero: $50").

      Estilo y Directrices:
      - Tono: ${toneDescription}
      - El mensaje debe ser ideal para ser enviado por *WhatsApp*. Por ello, puedes utilizar formatos de WhatsApp (como poner palabras clave en *negrita* o usar emojis escolares o de advertencia adecuados).
      - Debes ser conciso pero efectivo.
      - Nombre del Colegio: "${schoolName}".
      ${extraInstructions ? `- Instrucciones adicionales del usuario: "${extraInstructions}"` : ""}

      Devuelve únicamente el texto de la plantilla generada, listo para ser copiado. No agregues comillas introductorias ni notas previas que expliquen lo que hiciste. Solo el texto del mensaje con los tags {{nombre}}, {{total_pendiente}}, {{meses_pendientes}} y {{detalle_deuda}}.
    `;

    const response = await generateContentWithRetry({
      contents: prompt,
    });

    return res.json({
      success: true,
      templateText: response.text || ""
    });

  } catch (error: any) {
    console.error("Error al generar plantilla con Gemini:", error);
    return res.status(500).json({
      success: false,
      error: "Error al generar la plantilla por IA: " + (error.message || error)
    });
  }
});


// 3. Vite static files delivery & dev mode setting
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // For local development, enable Vite dev server integration
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // For Production: serve bundled static files
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SV] Servidor escolar corriendo en puerto ${PORT}`);
  });
}

startServer();
