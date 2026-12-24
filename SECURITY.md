# Política de seguridad

## Cómo avisar de una vulnerabilidad

No abras una issue pública. Usa el [formulario privado de GitHub](https://github.com/n3brrr/RitualKiller/security/advisories/new) (pestaña **Security** → **Report a vulnerability**).

Incluye qué ocurre, cómo reproducirlo y qué permite hacer.

## Versiones con soporte

Solo la rama `master`, que es la desplegada.

## Qué no es una vulnerabilidad

La URL de Supabase y la clave _publishable_ (o _anon_) van en el navegador por diseño. La autorización la imponen las políticas RLS y las funciones de la base de datos: si con esa clave puedes leer o escribir algo que no deberías, eso sí queremos saberlo.

Qué se protege y con qué defensas: [`docs/SECURITY.md`](docs/SECURITY.md).
