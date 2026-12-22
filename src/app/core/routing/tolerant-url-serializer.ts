import { DefaultUrlSerializer, type UrlTree } from '@angular/router';

/** Uma sequência `%XX`, uma ou mais seguidas, ou um `%` solto. */
const PERCENT_RUN = /(?:%[0-9a-fA-F]{2})+|%/g;

/**
 * O trecho decodificado (`%41` e `%C3%A1` sim; `%` e `%E0%A4` não, que dão `null`). Devolve o texto, e não só "decodifica ou
 * não", porque o minificador do build apaga uma chamada a `decodeURIComponent` cujo resultado ninguém usa, e com ela o
 * `try`: o teste passava no Vitest e falhava no navegador.
 */
function decode(run: string): string | null {
  try {
    return decodeURIComponent(run);
  } catch {
    return null;
  }
}

/** Troca por `%25` o `%` de cada trecho que não decodifica, deixando o resto da URL como veio. */
function escapeMalformedPercents(url: string): string {
  return url.replace(PERCENT_RUN, (run) => (decode(run) === null ? run.replaceAll('%', '%25') : run));
}

/**
 * O serializador de URL do app. O do Angular lança `URIError` num `%` que não decodifica (`/cdi-e-inflacao?y=%`, um link
 * cortado ao meio), e o Router, ao pegar o erro, avisa no console (NG04018) e manda a pessoa para `/`, a Apresentação,
 * sem a tela que ela pediu (QA-W5-B03, antes QA-W3-02). Aqui o `%` malformado vale como o texto `%`: a rota pedida abre
 * e o parâmetro estranho segue como valor que nenhuma tela entende (e cada tela já ignora o que não conhece); no
 * caminho, vira parte do nome de uma rota que não existe, e a pessoa cai na página não encontrada, na rota que digitou
 * (a barra mostra `/cdi%25`). As sequências `%XX` seguidas são decodificadas juntas (`%E0%A4` só faz sentido em
 * par com o resto), então um trecho válido colado a um inválido (`%41%E0%A4`) também vira texto. Qualquer outra URL
 * inválida continua com o tratamento do Angular.
 */
export class TolerantUrlSerializer extends DefaultUrlSerializer {
  override parse(url: string): UrlTree {
    try {
      return super.parse(url);
    } catch (error) {
      if (!(error instanceof URIError)) {
        throw error;
      }
      return super.parse(escapeMalformedPercents(url));
    }
  }
}
