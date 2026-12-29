const RESERVE_NAME = /^["']?Reserva /;

/**
 * Pede a carga das fontes reserva (DESIGN.md, seção 5). O Chromium e o Safari as carregam sozinhos; o Firefox não começa a
 * carga de uma `@font-face`, nem da que é local, enquanto a fonte anterior da lista está chegando, e desenharia com a
 * do sistema. São fontes da máquina: nada vai à rede.
 */
export function loadReserveFonts(document: Document): void {
  const load = (): void => {
    document.fonts.forEach((face) => {
      if (RESERVE_NAME.test(face.family)) {
        // Falha se a máquina não tem a fonte: a lista segue para a próxima.
        face.load().catch(() => undefined);
      }
    });
  };
  load();
  // No build de produção a folha de estilos não bloqueia a página e pode chegar depois do app, com as `@font-face` nela.
  document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
    link.addEventListener('load', load, { once: true });
  });
}
