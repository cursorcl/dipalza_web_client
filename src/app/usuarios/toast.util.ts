import Swal from 'sweetalert2';

export function mostrarErrorToast(mensaje: string): void {
  Swal.fire({
    toast: true,
    position: 'top-end',
    icon: 'error',
    title: mensaje,
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true
  });
}

export function mostrarAvisoToast(mensaje: string): void {
  Swal.fire({
    toast: true,
    position: 'top-end',
    icon: 'warning',
    title: mensaje,
    showConfirmButton: false,
    timer: 5000,
    timerProgressBar: true
  });
}

export function mostrarExitoToast(mensaje: string): void {
  Swal.fire({
    toast: true,
    position: 'top-end',
    icon: 'success',
    title: mensaje,
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true
  });
}

/** Mensaje de error del backend (`error.message`) o, si no viene, el texto de respaldo. */
export function mensajeError(err: unknown, respaldo: string): string {
  return (err as { error?: { message?: string } } | null | undefined)?.error?.message || respaldo;
}
