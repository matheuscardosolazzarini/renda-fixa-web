import { DefaultUrlSerializer } from '@angular/router';
import { TolerantUrlSerializer } from './tolerant-url-serializer';

describe('TolerantUrlSerializer', () => {
  const serializer = new TolerantUrlSerializer();

  it('lê uma URL bem formada como o serializador do Angular lê', () => {
    // Arrange
    const url = '/cdi-e-inflacao?periodo=este-ano&x=%25&y=%C3%A1#como';

    // Act
    const tolerant = serializer.parse(url);
    const standard = new DefaultUrlSerializer().parse(url);

    // Assert
    expect(serializer.serialize(tolerant)).toBe(new DefaultUrlSerializer().serialize(standard));
    expect(tolerant.queryParams).toEqual({ periodo: 'este-ano', x: '%', y: 'á' });
    expect(tolerant.fragment).toBe('como');
  });

  it.each([
    { url: '/cdi-e-inflacao?y=%', rota: 'cdi-e-inflacao', query: { y: '%' } },
    { url: '/inicio?data=2026-09-01&y=%', rota: 'inicio', query: { data: '2026-09-01', y: '%' } },
    { url: '/investimentos?y=%E0%A4%A', rota: 'investimentos', query: { y: '%E0%A4%A' } },
    // Um trecho válido (%41) colado a um inválido (%E0%A4) forma uma sequência só, que não decodifica: tudo vira texto.
    { url: '/investimentos?y=%41%E0%A4', rota: 'investimentos', query: { y: '%41%E0%A4' } },
    { url: '/sobre-o-projeto?y=50%&z=1', rota: 'sobre-o-projeto', query: { y: '50%', z: '1' } },
  ])('um % malformado na query de $url não derruba a URL: a rota fica e o texto vira valor', ({ url, rota, query }) => {
    // Arrange e Act
    const tree = serializer.parse(url);

    // Assert
    expect(tree.root.children['primary'].segments.map((segment) => segment.path)).toEqual([rota]);
    expect(tree.queryParams).toEqual(query);
  });

  it('um % malformado no caminho vira parte do nome da rota, que não existe', () => {
    // Arrange e Act
    const tree = serializer.parse('/cdi%');

    // Assert
    expect(tree.root.children['primary'].segments.map((segment) => segment.path)).toEqual(['cdi%']);
  });

  it('um % malformado no fragmento é mantido como texto', () => {
    // Arrange e Act
    const tree = serializer.parse('/#como%');

    // Assert
    expect(tree.fragment).toBe('como%');
  });

  it('mantém as sequências %XX válidas de uma URL em que só uma parte é malformada', () => {
    // Arrange e Act
    const tree = serializer.parse('/inicio?a=%C3%A1&b=%');

    // Assert
    expect(tree.queryParams).toEqual({ a: 'á', b: '%' });
  });
});
