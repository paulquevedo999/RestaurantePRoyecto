self.addEventListener("fetch", (event) => {

  const request = event.request;
  const url = new URL(request.url);

  // No interceptar las llamadas al backend.
  if (url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Controlar únicamente la navegación.
  if (request.mode !== "navigate") {
    return;
  }

  event.respondWith(
    fetch(request).catch(() => {
      return new Response(
        `
        <!DOCTYPE html>
        <html lang="es">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport"
                  content="width=device-width, initial-scale=1">
            <title>QSoft - Sin conexión</title>
          </head>
          <body style="
            font-family: Arial;
            text-align: center;
            padding: 50px 20px;
            background: #f1f5f9;
            color: #142234;
          ">
            <h1>QSoft</h1>
            <h2>Sin conexión a Internet</h2>
            <p>Comprueba tu conexión para continuar.</p>
            <button onclick="location.reload()">
              Volver a intentar
            </button>
          </body>
        </html>
        `,
        {
          status: 503,
          headers: {
            "Content-Type": "text/html; charset=UTF-8"
          }
        }
      );
    })
  );
});