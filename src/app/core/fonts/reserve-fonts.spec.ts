import { loadReserveFonts } from './reserve-fonts';

interface FakeFace {
  readonly family: string;
  readonly load: ReturnType<typeof vi.fn>;
}

function face(family: string, load = vi.fn(() => Promise.resolve())): FakeFace {
  return { family, load };
}

/** Uma página com estas fontes (o jsdom não tem `document.fonts`) e uma folha de estilos. */
function pageWith(faces: FakeFace[]): { page: Document; sheet: HTMLLinkElement } {
  const page = document.implementation.createHTMLDocument();
  const sheet = page.createElement('link');
  sheet.rel = 'stylesheet';
  page.head.append(sheet);
  Object.defineProperty(page, 'fonts', { value: faces });
  return { page, sheet };
}

describe('loadReserveFonts', () => {
  it('pede a carga só das reservas, com ou sem aspas no nome (T-482)', () => {
    // Arrange
    const app = face('Inter');
    const quoted = face('"Reserva Inter Arial"');
    const plain = face('Reserva Space Grotesk Arial');

    // Act
    loadReserveFonts(pageWith([app, quoted, plain]).page);

    // Assert
    expect(app.load).not.toHaveBeenCalled();
    expect(quoted.load).toHaveBeenCalledOnce();
    expect(plain.load).toHaveBeenCalledOnce();
  });

  it('se a folha de estilos chega depois do app, pede quando ela chega (T-482)', () => {
    // Arrange
    const faces: FakeFace[] = [];
    const { page, sheet } = pageWith(faces);
    loadReserveFonts(page);
    const late = face('Reserva Inter Arial');
    faces.push(late);

    // Act
    sheet.dispatchEvent(new Event('load'));

    // Assert
    expect(late.load).toHaveBeenCalledOnce();
  });

  it('a reserva que não existe na máquina não vira erro (T-482)', async () => {
    // Arrange
    const load = vi.fn(() => Promise.reject(new DOMException('sem a fonte', 'NetworkError')));

    // Act
    loadReserveFonts(pageWith([face('Reserva Inter Roboto', load)]).page);

    // Assert: uma promessa rejeitada sem tratamento derrubaria a execução dos testes
    await expect(load.mock.results[0].value).rejects.toThrow('sem a fonte');
  });
});
