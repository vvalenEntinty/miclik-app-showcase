import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * Llama a `onReturn` cuando la app vuelve al foreground y `armado.current === true`.
 * El caller debe setear `armado.current = true` cuando inicia un flujo externo (ej: pago en navegador)
 * y `armado.current = false` se setea automáticamente al disparar el callback.
 */
export function useRefreshOnReturn(onReturn: () => void) {
  const armado = useRef(false);
  const onReturnRef = useRef(onReturn);
  onReturnRef.current = onReturn;

  useEffect(() => {
    let prev: AppStateStatus = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (prev !== 'active' && next === 'active' && armado.current) {
        armado.current = false;
        onReturnRef.current();
      }
      prev = next;
    });
    return () => sub.remove();
  }, []);

  return armado;
}
