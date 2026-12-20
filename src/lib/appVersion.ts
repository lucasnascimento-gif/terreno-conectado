/**
 * Versão do build exibida ao usuário em dois pontos FIXOS:
 *  - tela de LOGIN (LoginScreen, antes de qualquer autenticação)
 *  - rodapé da sidebar (AppSidebar)
 *
 * É uma constante MANUAL: o package.json é protegido e a versão bumpa sozinha
 * no commit, mas essa bumpagem não chega ao bundle em tempo de build — por isso
 * o texto é mantido aqui e atualizado a cada release.
 *
 * Use-a para diagnosticar em 10 segundos qual build a página carregou:
 * se a tela mostrar uma versão anterior a esta, o navegador está com cache
 * do HTML antigo ou o site publicado ainda não foi republicado.
 */
export const APP_VERSION = 'v0.0.94'
