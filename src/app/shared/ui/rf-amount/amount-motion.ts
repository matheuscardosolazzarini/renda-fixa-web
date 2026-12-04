/** Como o número sobe: duração em milissegundos e a curva (`progress` de 0 a 1 vira o quanto do caminho já andou). */
export interface AmountMotion {
  durationMs: number;
  ease: (progress: number) => number;
}

const BEZIER = /^cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/;
const DURATION = /^(\d*\.?\d+)(ms|s)$/;
const BISECTION_STEPS = 24;

function linear(progress: number): number {
  return progress;
}

/** Uma coordenada da Bézier cúbica de `(0,0)` a `(1,1)` com os pontos de controle `first` e `second`. */
function coordinate(t: number, first: number, second: number): number {
  const rest = 1 - t;
  return 3 * rest * rest * t * first + 3 * rest * t * t * second + t * t * t;
}

/** Curva `cubic-bezier(x1, y1, x2, y2)` do CSS: acha o `t` cujo `x` é o progresso (bisseção) e devolve o `y`. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): (progress: number) => number {
  return (progress) => {
    let low = 0;
    let high = 1;
    for (let step = 0; step < BISECTION_STEPS; step += 1) {
      const middle = (low + high) / 2;
      if (coordinate(middle, x1, x2) < progress) {
        low = middle;
      } else {
        high = middle;
      }
    }
    return coordinate((low + high) / 2, y1, y2);
  };
}

function parseEase(text: string): (progress: number) => number {
  const found = BEZIER.exec(text.trim());
  if (!found) {
    return linear;
  }
  const [x1 = Number.NaN, y1 = Number.NaN, x2 = Number.NaN, y2 = Number.NaN] = found.slice(1).map(Number);
  // No CSS o `x` de cada ponto de controle fica entre 0 e 1; fora disso a curva deixa de ser uma função do tempo.
  const valid = [x1, y1, x2, y2].every(Number.isFinite) && x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1;
  return valid ? cubicBezier(x1, y1, x2, y2) : linear;
}

function parseDuration(text: string): number | null {
  const found = DURATION.exec(text.trim());
  const amount = Number(found?.[1]);
  if (!found || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  return found[2] === 's' ? amount * 1000 : amount;
}

/**
 * Lê `--duration-data` e `--ease-out` do elemento (a fonte é o token, não uma constante daqui). Sem duração legível
 * devolve `null`, e o número aparece já no valor final.
 */
export function readAmountMotion(view: Window, element: Element): AmountMotion | null {
  const style = view.getComputedStyle(element);
  const durationMs = parseDuration(style.getPropertyValue('--duration-data'));
  if (durationMs === null) {
    return null;
  }
  return { durationMs, ease: parseEase(style.getPropertyValue('--ease-out')) };
}
