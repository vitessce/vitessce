// ESLint flat config.
// References:
// - https://eslint.org/docs/latest/use/configure/configuration-files
// - https://typescript-eslint.io/getting-started/
import { createRequire } from 'node:module';
import { defineConfig } from 'eslint/config';
import { fixupPluginRules } from '@eslint/compat';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import cypress from 'eslint-plugin-cypress';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

// These plugins call context.getFilename(), which ESLint 10 removed.
// (eslint-plugin-react calls it to detect the React version.)
const reactPlugin = fixupPluginRules(react);
// eslint-plugin-require-extensions only exports a CommonJS entry point.
const requireExtensions = fixupPluginRules(
  createRequire(import.meta.url)('eslint-plugin-require-extensions'),
);

// Rules ported from eslint-config-airbnb (v19), which does not support flat config.
// They keep the options that airbnb used, so that the codebase's style is unchanged.
// Formatting rules come from @stylistic/eslint-plugin, except for the few that
// eslint-disable comments in the codebase refer to by their ESLint core names.
const airbnbRules = {
  // Best practices
  'array-callback-return': ['error', { allowImplicit: true }],
  'block-scoped-var': 'error',
  'class-methods-use-this': ['error', {
    exceptMethods: [
      'render', 'getInitialState', 'getDefaultProps', 'getChildContext',
      'componentWillMount', 'UNSAFE_componentWillMount', 'componentDidMount',
      'componentWillReceiveProps', 'UNSAFE_componentWillReceiveProps', 'shouldComponentUpdate',
      'componentWillUpdate', 'UNSAFE_componentWillUpdate', 'componentDidUpdate',
      'componentWillUnmount', 'componentDidCatch', 'getSnapshotBeforeUpdate',
    ],
  }],
  'consistent-return': 'error',
  curly: ['error', 'multi-line'],
  'default-case': ['error', { commentPattern: '^no default$' }],
  'dot-notation': ['error', { allowKeywords: true }],
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'guard-for-in': 'error',
  'no-alert': 'warn',
  'no-caller': 'error',
  'no-else-return': ['error', { allowElseIf: false }],
  'no-empty-function': ['error', { allow: ['arrowFunctions', 'functions', 'methods'] }],
  'no-eval': 'error',
  'no-extend-native': 'error',
  'no-extra-bind': 'error',
  'no-extra-label': 'error',
  'no-implied-eval': 'error',
  'no-iterator': 'error',
  'no-labels': ['error', { allowLoop: false, allowSwitch: false }],
  'no-lone-blocks': 'error',
  'no-loop-func': 'error',
  'no-multi-str': 'error',
  'no-new': 'error',
  'no-new-func': 'error',
  'no-new-wrappers': 'error',
  'no-octal-escape': 'error',
  'no-param-reassign': ['error', {
    props: true,
    ignorePropertyModificationsFor: [
      'acc', 'accumulator', 'e', 'ctx', 'req', 'request', 'res', 'response', '$scope', 'staticContext',
    ],
  }],
  'no-proto': 'error',
  'no-restricted-properties': ['error',
    { object: 'arguments', property: 'callee', message: 'arguments.callee is deprecated' },
    { object: 'global', property: 'isFinite', message: 'Please use Number.isFinite instead' },
    { object: 'self', property: 'isFinite', message: 'Please use Number.isFinite instead' },
    { object: 'window', property: 'isFinite', message: 'Please use Number.isFinite instead' },
    { object: 'global', property: 'isNaN', message: 'Please use Number.isNaN instead' },
    { object: 'self', property: 'isNaN', message: 'Please use Number.isNaN instead' },
    { object: 'window', property: 'isNaN', message: 'Please use Number.isNaN instead' },
    { property: '__defineGetter__', message: 'Please use Object.defineProperty instead.' },
    { property: '__defineSetter__', message: 'Please use Object.defineProperty instead.' },
    { object: 'Math', property: 'pow', message: 'Use the exponentiation operator (**) instead.' },
  ],
  'no-return-assign': ['error', 'always'],
  'no-script-url': 'error',
  'no-self-assign': ['error', { props: false }],
  'no-self-compare': 'error',
  'no-sequences': 'error',
  'no-throw-literal': 'error',
  'no-unused-expressions': ['error', {
    allowShortCircuit: false, allowTernary: false, allowTaggedTemplates: false,
  }],
  'no-useless-concat': 'error',
  'no-useless-return': 'error',
  'no-void': 'error',
  'prefer-promise-reject-errors': ['error', { allowEmptyReject: true }],
  radix: 'error',
  'vars-on-top': 'error',
  yoda: 'error',

  // Errors
  'getter-return': ['error', { allowImplicit: true }],
  'no-await-in-loop': 'error',
  'no-cond-assign': ['error', 'always'],
  'no-constant-condition': 'warn',
  'no-inner-declarations': 'error',
  'no-template-curly-in-string': 'error',
  'valid-typeof': ['error', { requireStringLiterals: true }],

  // ES6
  'arrow-body-style': ['error', 'as-needed', { requireReturnForObjectLiteral: false }],
  'no-useless-computed-key': 'error',
  'no-useless-constructor': 'error',
  'no-useless-rename': 'error',
  'no-var': 'error',
  'object-shorthand': ['error', 'always', { ignoreConstructors: false, avoidQuotes: true }],
  'prefer-arrow-callback': ['error', { allowNamedFunctions: false, allowUnboundThis: true }],
  'prefer-const': ['error', { destructuring: 'any', ignoreReadBeforeAssign: true }],
  'prefer-destructuring': ['error', {
    VariableDeclarator: { array: false, object: true },
    AssignmentExpression: { array: true, object: true },
  }, { enforceForRenamedProperties: false }],
  'prefer-numeric-literals': 'error',
  'prefer-rest-params': 'error',
  'prefer-spread': 'error',
  'prefer-template': 'error',
  'symbol-description': 'error',

  // Node
  'global-require': 'error',

  // Strict mode
  strict: ['error', 'never'],

  // Style
  camelcase: ['error', { properties: 'never', ignoreDestructuring: false }],
  'func-names': 'warn',
  'new-cap': ['error', {
    newIsCap: true,
    // ESLint 8 allowed `new x.constructor()` (by accident), and the codebase relies on it.
    newIsCapExceptions: ['constructor'],
    capIsNew: false,
    capIsNewExceptions: ['Immutable.Map', 'Immutable.Set', 'Immutable.List'],
  }],
  'no-array-constructor': 'error',
  'no-bitwise': 'error',
  'no-continue': 'error',
  'no-lonely-if': 'error',
  'no-multi-assign': 'error',
  'no-nested-ternary': 'error',
  'no-object-constructor': 'error',
  'no-restricted-syntax': ['error',
    {
      selector: 'ForInStatement',
      message: 'for..in loops iterate over the entire prototype chain, which is virtually never what you want. Use Object.{keys,values,entries}, and iterate over the resulting array.',
    },
    {
      selector: 'ForOfStatement',
      message: 'iterators/generators require regenerator-runtime, which is too heavyweight for this guide to allow them. Separately, loops should be avoided in favor of array iterations.',
    },
    {
      selector: 'LabeledStatement',
      message: 'Labels are a form of GOTO; using them makes code confusing and hard to maintain and understand.',
    },
    {
      selector: 'WithStatement',
      message: '`with` is disallowed in strict mode because it makes code impossible to predict and optimize.',
    },
  ],
  'no-underscore-dangle': ['error', {
    allow: ['__REDUX_DEVTOOLS_EXTENSION_COMPOSE__'],
    allowAfterThis: false,
    allowAfterSuper: false,
    enforceInMethodNames: true,
    allowFunctionParams: true,
  }],
  'no-unneeded-ternary': ['error', { defaultAssignment: false }],
  'one-var': ['error', 'never'],
  'operator-assignment': ['error', 'always'],
  'unicode-bom': ['error', 'never'],

  // Variables
  'no-label-var': 'error',
  'no-restricted-globals': ['error',
    'isFinite', 'isNaN', 'addEventListener', 'blur', 'close', 'closed', 'confirm',
    'defaultStatus', 'defaultstatus', 'event', 'external', 'find', 'focus', 'frameElement',
    'frames', 'history', 'innerHeight', 'innerWidth', 'length', 'location', 'locationbar',
    'menubar', 'moveBy', 'moveTo', 'name', 'onblur', 'onerror', 'onfocus', 'onload', 'onresize',
    'onunload', 'open', 'opener', 'opera', 'outerHeight', 'outerWidth', 'pageXOffset',
    'pageYOffset', 'parent', 'print', 'removeEventListener', 'resizeBy', 'resizeTo', 'screen',
    'screenLeft', 'screenTop', 'screenX', 'screenY', 'scroll', 'scrollbars', 'scrollBy',
    'scrollTo', 'scrollX', 'scrollY', 'self', 'status', 'statusbar', 'stop', 'toolbar', 'top',
  ],
  'no-shadow': 'error',
  'no-undef-init': 'error',
  'no-unused-vars': ['error', {
    vars: 'all',
    args: 'after-used',
    ignoreRestSiblings: true,
    // The default before ESLint 9.
    caughtErrors: 'none',
  }],
  'no-use-before-define': ['error', { functions: true, classes: true, variables: true }],

  // Formatting, from ESLint core: eslint-disable comments refer to these names.
  // (These rules are deprecated, and available until ESLint 11.)
  'function-paren-newline': ['error', 'consistent'],
  'implicit-arrow-linebreak': ['error', 'beside'],
  indent: ['error', 2, {
    SwitchCase: 1,
    VariableDeclarator: 1,
    outerIIFEBody: 1,
    FunctionDeclaration: { parameters: 1, body: 1 },
    FunctionExpression: { parameters: 1, body: 1 },
    CallExpression: { arguments: 1 },
    ArrayExpression: 1,
    ObjectExpression: 1,
    ImportDeclaration: 1,
    flatTernaryExpressions: false,
    // JSX is indented by react/jsx-indent.
    ignoredNodes: [
      'JSXElement', 'JSXElement > *', 'JSXAttribute', 'JSXIdentifier', 'JSXNamespacedName',
      'JSXMemberExpression', 'JSXSpreadAttribute', 'JSXExpressionContainer', 'JSXOpeningElement',
      'JSXClosingElement', 'JSXText', 'JSXEmptyExpression', 'JSXSpreadChild',
    ],
    ignoreComments: false,
  }],
  'max-len': ['error', 100, 2, {
    ignoreUrls: true,
    ignoreComments: false,
    ignoreRegExpLiterals: true,
    ignoreStrings: true,
    ignoreTemplateLiterals: true,
  }],
  'object-property-newline': ['error', { allowAllPropertiesOnSameLine: true }],
  'quote-props': ['error', 'as-needed', { keywords: false, unnecessary: true, numbers: false }],
  quotes: ['error', 'single', { avoidEscape: true }],

  // Formatting, from @stylistic/eslint-plugin.
  // array-bracket-spacing and object-curly-spacing are deprecated in favor of list-style,
  // but list-style also enforces line breaks, which the codebase does not follow.
  '@stylistic/array-bracket-spacing': ['error', 'never'],
  '@stylistic/arrow-parens': ['error', 'as-needed', { requireForBlockBody: true }],
  '@stylistic/arrow-spacing': ['error', { before: true, after: true }],
  '@stylistic/block-spacing': ['error', 'always'],
  '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: true }],
  '@stylistic/comma-dangle': ['error', {
    arrays: 'always-multiline',
    objects: 'always-multiline',
    imports: 'always-multiline',
    exports: 'always-multiline',
    functions: 'always-multiline',
    // Not checked by the ESLint core rule.
    enums: 'ignore',
    generics: 'ignore',
    tuples: 'ignore',
  }],
  '@stylistic/comma-spacing': ['error', { before: false, after: true }],
  '@stylistic/comma-style': ['error', 'last'],
  '@stylistic/computed-property-spacing': ['error', 'never'],
  '@stylistic/dot-location': ['error', 'property'],
  '@stylistic/eol-last': ['error', 'always'],
  '@stylistic/function-call-spacing': ['error', 'never'],
  '@stylistic/generator-star-spacing': ['error', { before: false, after: true }],
  '@stylistic/jsx-closing-bracket-location': ['error', 'line-aligned'],
  '@stylistic/jsx-closing-tag-location': 'error',
  '@stylistic/jsx-curly-brace-presence': ['error', { props: 'never', children: 'never' }],
  '@stylistic/jsx-curly-spacing': ['error', 'never', { allowMultiline: true }],
  '@stylistic/jsx-equals-spacing': ['error', 'never'],
  '@stylistic/jsx-first-prop-new-line': ['error', 'multiline-multiprop'],
  '@stylistic/jsx-indent-props': ['error', 2],
  '@stylistic/jsx-max-props-per-line': ['error', { maximum: 1, when: 'multiline' }],
  '@stylistic/jsx-pascal-case': ['error', { allowAllCaps: true }],
  '@stylistic/jsx-quotes': ['error', 'prefer-double'],
  '@stylistic/jsx-tag-spacing': ['error', {
    closingSlash: 'never',
    beforeSelfClosing: 'always',
    afterOpening: 'never',
    beforeClosing: 'never',
  }],
  '@stylistic/jsx-wrap-multilines': ['error', {
    declaration: 'parens-new-line',
    assignment: 'parens-new-line',
    return: 'parens-new-line',
    arrow: 'parens-new-line',
    condition: 'parens-new-line',
    logical: 'parens-new-line',
    prop: 'parens-new-line',
  }],
  '@stylistic/key-spacing': ['error', { beforeColon: false, afterColon: true }],
  '@stylistic/keyword-spacing': ['error', { before: true, after: true }],
  '@stylistic/linebreak-style': ['error', 'unix'],
  '@stylistic/lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: false }],
  '@stylistic/new-parens': 'error',
  '@stylistic/newline-per-chained-call': ['error', { ignoreChainWithDepth: 4 }],
  '@stylistic/no-confusing-arrow': ['error', { allowParens: true, onlyOneSimpleParam: false }],
  '@stylistic/no-extra-semi': 'error',
  '@stylistic/no-floating-decimal': 'error',
  '@stylistic/no-mixed-operators': ['error', {
    groups: [
      ['%', '**'], ['%', '+'], ['%', '-'], ['%', '*'], ['%', '/'],
      ['**', '+'], ['**', '-'], ['**', '*'], ['**', '/'],
      ['&', '|', '^', '~', '<<', '>>', '>>>'],
      ['==', '!=', '===', '!==', '>', '>=', '<', '<='],
      ['&&', '||'],
      ['in', 'instanceof'],
    ],
    allowSamePrecedence: false,
  }],
  '@stylistic/no-mixed-spaces-and-tabs': 'error',
  '@stylistic/no-multi-spaces': ['error', { ignoreEOLComments: false }],
  '@stylistic/no-multiple-empty-lines': ['error', { max: 2, maxEOF: 0 }],
  '@stylistic/no-tabs': 'error',
  '@stylistic/no-trailing-spaces': ['error', { skipBlankLines: false, ignoreComments: false }],
  '@stylistic/no-whitespace-before-property': 'error',
  '@stylistic/nonblock-statement-body-position': ['error', 'beside'],
  '@stylistic/object-curly-spacing': ['error', 'always'],
  '@stylistic/one-var-declaration-per-line': ['error', 'always'],
  '@stylistic/operator-linebreak': ['error', 'before', { overrides: { '=': 'none' } }],
  '@stylistic/padded-blocks': ['error', { blocks: 'never', classes: 'never', switches: 'never' }],
  '@stylistic/rest-spread-spacing': ['error', 'never'],
  '@stylistic/semi': ['error', 'always'],
  '@stylistic/semi-spacing': ['error', { before: false, after: true }],
  '@stylistic/semi-style': ['error', 'last'],
  '@stylistic/space-before-blocks': 'error',
  '@stylistic/space-before-function-paren': ['error', {
    anonymous: 'always', named: 'never', asyncArrow: 'always',
  }],
  '@stylistic/space-in-parens': ['error', 'never'],
  '@stylistic/space-infix-ops': ['error', { ignoreTypes: true }],
  '@stylistic/space-unary-ops': ['error', { words: true, nonwords: false }],
  '@stylistic/spaced-comment': ['error', 'always', {
    line: { exceptions: ['-', '+'], markers: ['=', '!'] },
    block: { exceptions: ['-', '+'], markers: ['=', '!'], balanced: true },
  }],
  '@stylistic/switch-colon-spacing': ['error', { after: true, before: false }],
  '@stylistic/template-curly-spacing': 'error',
  '@stylistic/template-tag-spacing': ['error', 'never'],
  '@stylistic/wrap-iife': ['error', 'outside', { functionPrototypeMethods: false }],
  '@stylistic/yield-star-spacing': ['error', 'after'],

  // Imports
  'import/export': 'error',
  'import/first': 'error',
  'import/named': 'error',
  'import/newline-after-import': 'error',
  'import/no-absolute-path': 'error',
  'import/no-amd': 'error',
  'import/no-cycle': ['error', { maxDepth: '∞' }],
  'import/no-dynamic-require': 'error',
  'import/no-mutable-exports': 'error',
  'import/no-named-as-default': 'error',
  'import/no-named-as-default-member': 'error',
  'import/no-named-default': 'error',
  'import/no-self-import': 'error',
  'import/no-unresolved': ['error', { commonjs: true, caseSensitive: true }],
  'import/no-useless-path-segments': 'error',
  'import/no-webpack-loader-syntax': 'error',
  'import/order': ['error', { groups: [['builtin', 'external', 'internal']] }],

  // React
  'react/button-has-type': ['error', { button: true, submit: true, reset: false }],
  'react/default-props-match-prop-types': ['error', { allowRequiredDefaults: false }],
  'react/destructuring-assignment': ['error', 'always'],
  'react/display-name': 'off',
  'react/forbid-foreign-prop-types': ['warn', { allowInPropTypes: true }],
  'react/forbid-prop-types': ['error', {
    forbid: ['any', 'array', 'object'],
    checkContextTypes: true,
    checkChildContextTypes: true,
  }],
  'react/jsx-boolean-value': ['error', 'never'],
  'react/jsx-indent': ['error', 2],
  'react/jsx-key': 'off',
  'react/jsx-no-duplicate-props': ['error', { ignoreCase: true }],
  'react/jsx-no-target-blank': ['error', { enforceDynamicLinks: 'always' }],
  'react/no-access-state-in-setstate': 'error',
  'react/no-array-index-key': 'error',
  'react/no-danger': 'warn',
  'react/no-did-update-set-state': 'error',
  'react/no-direct-mutation-state': 'off',
  'react/no-redundant-should-component-update': 'error',
  'react/no-this-in-sfc': 'error',
  'react/no-typos': 'error',
  'react/no-unused-prop-types': ['error', { customValidators: [], skipShapeProps: true }],
  'react/no-unused-state': 'error',
  'react/no-will-update-set-state': 'error',
  'react/prefer-es6-class': ['error', 'always'],
  'react/prefer-stateless-function': ['error', { ignorePureComponents: true }],
  'react/self-closing-comp': 'error',
  'react/style-prop-object': 'error',
  'react/void-dom-elements-no-children': 'error',

  // Accessibility
  'jsx-a11y/accessible-emoji': 'error',
  'jsx-a11y/alt-text': ['error', {
    elements: ['img', 'object', 'area', 'input[type="image"]'],
  }],
  'jsx-a11y/anchor-is-valid': ['error', {
    components: ['Link'],
    specialLink: ['to'],
    aspects: ['noHref', 'invalidHref', 'preferButton'],
  }],
  'jsx-a11y/lang': 'error',
  'jsx-a11y/no-autofocus': ['error', { ignoreNonDOM: true }],
  'jsx-a11y/no-interactive-element-to-noninteractive-role': ['error', {
    tr: ['none', 'presentation'],
  }],
  'jsx-a11y/no-noninteractive-element-interactions': ['error', {
    handlers: ['onClick', 'onMouseDown', 'onMouseUp', 'onKeyPress', 'onKeyDown', 'onKeyUp'],
  }],
  'jsx-a11y/no-noninteractive-element-to-interactive-role': ['error', {
    ul: ['listbox', 'menu', 'menubar', 'radiogroup', 'tablist', 'tree', 'treegrid'],
    ol: ['listbox', 'menu', 'menubar', 'radiogroup', 'tablist', 'tree', 'treegrid'],
    li: ['menuitem', 'option', 'row', 'tab', 'treeitem'],
    table: ['grid'],
    td: ['gridcell'],
  }],
  'jsx-a11y/no-noninteractive-tabindex': ['error', { tags: [], roles: ['tabpanel'] }],
  'jsx-a11y/no-static-element-interactions': ['error', {
    handlers: ['onClick', 'onMouseDown', 'onMouseUp', 'onKeyPress', 'onKeyDown', 'onKeyUp'],
  }],
};

export default defineConfig([
  js.configs.recommended,
  {
    rules: {
      // New in eslint:recommended since ESLint 8. Not enabled yet,
      // since the codebase has existing violations.
      'no-useless-assignment': 'off',
      'preserve-caught-error': 'off',
    },
  },
  { ...react.configs.flat.recommended, plugins: { react: reactPlugin } },
  jsxA11y.flatConfigs.recommended,
  cypress.configs.recommended,
  {
    linterOptions: {
      // ESLint 8 did not report unused eslint-disable comments by default.
      reportUnusedDisableDirectives: 'off',
    },
    plugins: {
      '@stylistic': stylistic,
      // Registered for all files, since eslint-disable comments in .js files refer to its rules.
      '@typescript-eslint': tsPlugin,
      // Registered under the "import" name, so that rule names
      // (including in eslint-disable comments) stay the same as with eslint-plugin-import.
      import: importX,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'require-extensions': requireExtensions,
    },
    languageOptions: {
      parser: tsParser,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    settings: {
      react: { version: 'detect' },
      'import-x/resolver': { node: { extensions: ['.js', '.jsx', '.json'] } },
      'import-x/extensions': ['.js', '.mjs', '.jsx'],
      'import-x/ignore': ['node_modules', '\\.(coffee|scss|css|less|hbs|svg|json)$'],
    },
    rules: {
      ...requireExtensions.configs.recommended.rules,
      // The rules of the v4 recommended config. (The v7 recommended config
      // also enables React Compiler rules, which the codebase does not follow yet.)
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      ...airbnbRules,

      // Project-specific rules.
      // We use "log" for messages that we intend to clean up before merging.
      // All of these others are intended to be left in the codebase.
      'no-console': ['error', { allow: ['warn', 'error', 'info', 'groupCollapsed', 'groupEnd'] }],
      'react/prop-types': 'off', // Re-enable: https://github.com/vitessce/vitessce/issues/144
      'react/react-in-jsx-scope': 'off',
      'import/no-extraneous-dependencies': ['warn', {
        devDependencies: ['**/*.test.{ts,js,jsx,tsx}', '**/*.spec.{ts,js,jsx,tsx}'],
      }],
      'react-refresh/only-export-components': ['error', { checkJS: true }],
      'import/no-duplicates': 'error',
      'jsx-a11y/label-has-associated-control': ['error', { depth: 2 }],
    },
  },
  {
    files: ['sites/docs/src/{pages,theme}/**'],
    rules: {
      'import/no-unresolved': 'off', // Allow @theme/ and @docusaurus/ imports
      'no-undef': 'off',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tsPlugin.configs['flat/recommended']],
    rules: {
      // Allow importing js/ts files without extension
      'import/no-unresolved': 'off',
      // Use real types or unknown instead of any.
      '@typescript-eslint/no-explicit-any': 'error',
      // Keep the severities of the typescript-eslint v5 recommended config.
      '@typescript-eslint/no-unused-vars': ['warn', { caughtErrors: 'none' }],
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/no-inferrable-types': 'error',
      'no-empty-function': 'off',
      '@typescript-eslint/no-empty-function': 'error',
    },
  },
]);
