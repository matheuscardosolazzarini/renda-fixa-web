// Regra local do Stylelint (DESIGN.md, seção 9): todo `:hover` fica dentro de `@media (hover: hover)`. Na tela de toque o
// navegador guarda o `:hover` depois que o dedo sai, e o estado fica preso (QA-W2-05). Só usa a API do próprio Stylelint.
import stylelint from 'stylelint';

export const ruleName = 'rende/hover-in-media';

const messages = stylelint.utils.ruleMessages(ruleName, {
  rejected: (selector) => `"${selector}" precisa ficar em @media (hover: hover): no toque, o hover fica preso.`,
});

/** Toda alternativa da media query (as separadas por vírgula) pede um ponteiro que passa por cima. */
function needsHover(params) {
  return params.split(',').every((query) => /\(\s*hover\s*:\s*hover\s*\)/.test(query) && !/\b(?:not|or)\b/.test(query));
}

function isInHoverMedia(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && parent.name === 'media' && needsHover(parent.params)) return true;
  }
  return false;
}

const rule = (enabled) => (root, result) => {
  if (!enabled) return;
  root.walkRules(/:hover(?![\w-])/, (node) => {
    if (isInHoverMedia(node)) return;
    stylelint.utils.report({
      ruleName,
      result,
      node,
      message: messages.rejected(node.selector),
      word: ':hover',
    });
  });
};
rule.ruleName = ruleName;
rule.messages = messages;

export default stylelint.createPlugin(ruleName, rule);
