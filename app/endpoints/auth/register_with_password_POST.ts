import superjson from "superjson";

// El registro con contraseña está cerrado: el panel solo es para el dueño,
// que entra con "Continuar con Google". Así nadie puede crear una cuenta con
// el correo de otra persona.
export async function handle(_request: Request) {
  return new Response(
    superjson.stringify({ message: "El registro con contraseña no está disponible." }),
    { status: 403, headers: { "Content-Type": "application/json" } },
  );
}

