import { useEffect, useState, type ReactNode } from "react";
import { getConfig, type Config } from "./service";
import { Button, Modal } from "./ui/base";

export type LegalPage = "terminos" | "privacidad";
export const legalTitles = {
  terminos: "Términos y condiciones",
  privacidad: "Política de privacidad",
};
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="stack gap-3">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
function Seller({ c }: { c?: Config }) {
  return c?.business ? (
    <p>
      {c.business} · RUT {c.rut} · {c.address} · {c.contact}
    </p>
  ) : (
    <p>Los datos del vendedor se publicarán aquí antes de abrir la tienda.</p>
  );
}
function Terms({ c }: { c?: Config }) {
  return (
    <>
      <Part title="1. Quiénes somos">
        <Seller c={c} />
        <p>
          Black Cypher ofrece casos de investigación de ficción. Los personajes,
          lugares y hechos son inventados. Los casos incluyen temas policiales y
          de suspenso.
        </p>
      </Part>
      <Part title="2. Tu cuenta">
        <p>
          Debes tener al menos 14 años para crear una cuenta. Para comprar debes
          ser mayor de 18 años o contar con la autorización de tu madre, padre o
          tutor. Cuida tu contraseña y entrega datos verdaderos.
        </p>
        <p>
          Puedes borrar tu cuenta cuando quieras desde Mi Cuenta. Al hacerlo
          pierdes el acceso a los casos comprados.
        </p>
      </Part>
      <Part title="3. Productos y precios">
        <p>
          Vendemos acceso digital a un caso y sobres físicos con material
          impreso y un código para abrir el caso en la app. Cada código sirve
          una vez. Los precios están en pesos chilenos e incluyen impuestos. El
          costo de despacho y el total aparecen antes de pagar.
        </p>
        <p>
          Las promociones rigen en las fechas publicadas, no se acumulan y se
          aplica la más conveniente para ti.
        </p>
      </Part>
      <Part title="4. Pago">
        <p>
          Los pagos se hacen en Webpay Plus, de Transbank. No vemos ni guardamos
          los datos de tu tarjeta. La compra se confirma cuando Transbank
          autoriza el pago.
        </p>
      </Part>
      <Part title="5. Entrega">
        <p>
          El acceso digital se activa al aprobarse el pago. El sobre se envía a
          la dirección que indiques. Puedes revisar el estado en Mi Cuenta.
        </p>
      </Part>
      <Part title="6. Cambios, retracto y garantía">
        <p>
          Puedes arrepentirte de la compra de un sobre dentro de los 10 días
          siguientes a recibirlo, si lo devuelves completo, en buen estado y sin
          usar el código. Escríbenos para coordinarlo.
        </p>
        <p>
          El acceso digital se entrega de inmediato. Por eso, salvo que la ley
          disponga otra cosa, no admite retracto una vez activado.
        </p>
        <p>
          Si un producto llega con fallas o el contenido no funciona, se aplican
          los derechos de garantía de la Ley 19.496 sobre protección de los
          derechos de los consumidores. Nada en estos términos los limita.
        </p>
      </Part>
      <Part title="7. Uso permitido">
        <p>
          El acceso es personal. No puedes revender el contenido, publicar las
          soluciones ni intentar vulnerar el servicio. Podemos suspender una
          cuenta que incumpla estas reglas, previo aviso cuando sea posible.
        </p>
      </Part>
      <Part title="8. Cambios y ley aplicable">
        <p>
          Si cambiamos estos términos de forma importante, te pediremos
          aceptarlos de nuevo. Se aplican las leyes de Chile y puedes acudir al
          SERNAC o a los tribunales de tu domicilio.
        </p>
      </Part>
    </>
  );
}
function Privacy({ c }: { c?: Config }) {
  return (
    <>
      <Part title="1. Responsable">
        <Seller c={c} />
      </Part>
      <Part title="2. Qué datos usamos">
        <p>
          Nombre de usuario, correo, contraseña cifrada de forma irreversible,
          código de investigador, amistades, notas compartidas, compras y la
          fecha en que aceptaste estos documentos. Si pides un sobre, también tu
          nombre, teléfono y dirección de despacho.
        </p>
        <p>
          Si entras con Google, recibimos tu nombre, correo e identificador de
          Google. No accedemos a tu contraseña ni a tus archivos.
        </p>
        <p>
          Guardamos en tu cuenta tu avance, los apuntes de tu libreta y las
          pistas que consultas, para que puedas seguir desde otro equipo. Se
          borran al reiniciar el caso o al eliminar tu cuenta. En los casos de
          formato clásico, el avance y las notas personales quedan solo en tu
          dispositivo. No usamos publicidad ni rastreadores de terceros. Usamos
          una cookie necesaria para mantener tu sesión.
        </p>
      </Part>
      <Part title="3. Para qué los usamos">
        <p>
          Para darte acceso, procesar compras, despachar sobres, avisarte sobre
          tus pedidos, proteger el servicio y cumplir obligaciones legales. Solo
          enviamos novedades si las aceptas, y puedes dejarlas en cualquier
          momento desde Mi Cuenta o desde el mismo correo.
        </p>
      </Part>
      <Part title="4. Con quién los compartimos">
        <p>
          Con quienes nos prestan servicios: Transbank para los pagos, Google si
          eliges ese ingreso, Resend para enviar correos, el proveedor de
          alojamiento y la empresa de despacho. Algunos pueden tratar datos
          fuera de Chile. No vendemos tus datos.
        </p>
      </Part>
      <Part title="5. Cuánto tiempo">
        <p>
          Mientras tengas tu cuenta. Al borrarla eliminamos tu perfil, amistades
          y notas. Conservamos los registros de compra durante el plazo que
          exigen las normas tributarias y de consumo.
        </p>
      </Part>
      <Part title="6. Tus derechos">
        <p>
          Puedes pedir acceso, rectificación, supresión, oposición, portabilidad
          o bloqueo de tus datos, según las leyes 19.628 y 21.719.{" "}
          {c?.contact
            ? "Escríbenos a " + c.contact + "."
            : "El correo de contacto aparecerá aquí."}{" "}
          Si no quedas conforme, puedes reclamar ante la autoridad de protección
          de datos.
        </p>
      </Part>
      <Part title="7. Menores de edad">
        <p>
          El servicio no está dirigido a menores de 14 años. Si crees que uno
          creó una cuenta, escríbenos y la eliminaremos.
        </p>
      </Part>
    </>
  );
}
export function Legal({ page }: { page: LegalPage }) {
  const [c, set] = useState<Config>();
  useEffect(() => {
    getConfig().then(set, () => {});
  }, []);
  return (
    <article className="stack legal">
      <small>Versión 1 · Diciembre de 2026</small>
      {page === "terminos" ? <Terms c={c} /> : <Privacy c={c} />}
    </article>
  );
}
export function LegalLinks() {
  const [page, open] = useState<LegalPage>();
  return (
    <>
      {(["terminos", "privacidad"] as const).map((x) => (
        <Button key={x} className="link" onClick={() => open(x)}>
          {x === "terminos" ? "Términos" : "Privacidad"}
        </Button>
      ))}
      {page && (
        <Modal title={legalTitles[page]} close={() => open(undefined)}>
          <Legal page={page} />
        </Modal>
      )}
    </>
  );
}
