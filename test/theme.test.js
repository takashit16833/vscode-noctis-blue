'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const palette = require('../palette/colors.json');
const { withAlpha, buildTheme } = require('../scripts/theme');
const pkg = require('../package.json');

const opaque = buildTheme(palette, false);
const transparent = buildTheme(palette, true);

test('alpha variants are derived from palette colors', () => {
  assert.equal(opaque.colors['editor.findMatchBackground'],
    withAlpha(palette.gold, '55'));
  assert.equal(opaque.colors['scrollbarSlider.background'],
    withAlpha(palette.foreground, '40'));
  assert.equal(opaque.colors['minimapSlider.background'],
    withAlpha(palette.foreground, '20'));
});

test('editor selection and occurrence highlights retain contrast in all four themes', () => {
  for (const variant of ['classic', 'one-dark']) {
    const occurrence = variant === 'one-dark' ? palette.oneDark.function : palette.muted;
    const writeOccurrence = variant === 'one-dark' ? palette.oneDark.function : palette.light;
    for (const transparent of [false, true]) {
      const { colors } = buildTheme(palette, transparent, variant);
      assert.equal(colors['editor.selectionBackground'], withAlpha(palette.editorSelection, 'B3'));
      assert.equal(colors['editor.inactiveSelectionBackground'], withAlpha(palette.editorSelection, '66'));
      assert.equal(colors['editor.selectionForeground'], undefined);
      for (const role of ['selectionHighlight', 'wordHighlight', 'wordHighlightText']) {
        assert.equal(colors['editor.' + role + 'Background'], withAlpha(occurrence, '26'));
        assert.equal(colors['editor.' + role + 'Border'], occurrence);
      }
      assert.equal(colors['editor.wordHighlightStrongBackground'], withAlpha(occurrence, '40'));
      assert.equal(colors['editor.wordHighlightStrongBorder'], writeOccurrence);
    }
  }
});

test('sidebar uses the Obsidian background without changing other surfaces', () => {
  assert.equal(palette.sidebar, '#010114');
  assert.equal(opaque.colors['sideBar.background'], palette.sidebar);
  assert.equal(transparent.colors['sideBar.background'], palette.sidebar + '00');
  assert.equal(opaque.colors['editor.background'], palette.background);
  assert.equal(opaque.colors['panel.background'], palette.panel);
});

test('transparent variant changes only workbench surfaces and declared translucent details', () => {
  const detailColors = {
    'editor.lineHighlightBackground': withAlpha(palette.line, '80'),
    'editor.inactiveLineHighlightBackground': withAlpha(palette.line, '66'),
    'list.activeSelectionBackground': withAlpha(palette.focus, 'B3'),
    'list.inactiveSelectionBackground': withAlpha(palette.match, '99'),
    'list.focusBackground': withAlpha(palette.focus, 'B3'),
    'list.inactiveFocusBackground': withAlpha(palette.match, '99'),
    'input.background': withAlpha(palette.backgroundDeep, '80'),
    'dropdown.background': withAlpha(palette.backgroundDeep, 'BF'),
    'agentsChatInput.background': withAlpha(palette.panel, '80'),
    'list.hoverBackground': withAlpha(palette.hover, 'A6'),
    'modernTab.hoverBackground': withAlpha(palette.hover, 'A6'),
    'tab.hoverBackground': withAlpha(palette.focus, 'A6'),
    'tab.activeBackground': withAlpha(palette.background, '80'),
    'tab.inactiveBackground': withAlpha(palette.backgroundDeep, '80'),
    'editorSuggestWidget.background': withAlpha(palette.panel, 'A6'),
    'editorSuggestWidget.selectedBackground': withAlpha(palette.focus, 'B3'),
    'editorStickyScrollHover.background': withAlpha(palette.focus, 'A6'),
    'textCodeBlock.background': withAlpha(palette.markdownCodeBlockBackground, 'BF')
  };

  const changed = [...new Set([
    ...Object.keys(opaque.colors),
    ...Object.keys(transparent.colors)
  ])].filter(key => opaque.colors[key] !== transparent.colors[key]);

  for (const key of changed) {
    if (Object.hasOwn(detailColors, key)) {
      assert.equal(transparent.colors[key], detailColors[key], key);
      continue;
    }
    assert.equal(transparent.colors[key], opaque.colors[key] + '00', key);
  }

  for (const [key, value] of Object.entries(detailColors)) {
    assert.equal(transparent.colors[key], value, key);
  }

  assert.deepEqual(opaque.tokenColors, transparent.tokenColors);
  assert.deepEqual(opaque.semanticTokenColors, transparent.semanticTokenColors);
  assert.equal(opaque.colors['editor.lineHighlightBackground'], palette.line);
  assert.equal(opaque.colors['input.background'], palette.backgroundDeep);
  assert.equal(opaque.colors['agentsChatInput.background'], undefined);
});

test('tab background colors stay distinct without bypassing modern tab fallbacks', () => {
  assert.equal(opaque.colors['tab.activeBackground'], palette.background);
  assert.equal(opaque.colors['tab.inactiveBackground'], palette.backgroundDeep);
  assert.equal(transparent.colors['tab.activeBackground'], palette.background + '80');
  assert.equal(transparent.colors['tab.inactiveBackground'], palette.backgroundDeep + '80');
  assert.equal(transparent.colors['modernEditorTab.activeBackground'], undefined);
  assert.equal(transparent.colors['modernEditorTab.inactiveBackground'], undefined);
});

test('palette white aliases fg-pale while editor text keeps the base blue', () => {
  assert.equal(palette.white, palette.pale);
  assert.equal(opaque.colors['editor.foreground'], palette.foreground);
  assert.equal(transparent.colors['editor.foreground'], palette.foreground);
  assert.equal(opaque.colors['textCodeBlock.background'], palette.markdownCodeBlockBackground);
  assert.equal(transparent.colors['textCodeBlock.background'],
    withAlpha(palette.markdownCodeBlockBackground, 'BF'));
});

test('functions use the base blue and types use the subdued purple', () => {
  for (const theme of [opaque, transparent]) {
    const functions = theme.tokenColors.find(rule => rule.name === 'Functions');
    const types = theme.tokenColors.find(rule => rule.name === 'Types');
    assert.equal(functions.settings.foreground, palette.foreground);
    assert.equal(types.settings.foreground, palette.type);
    for (const role of ['function', 'method']) {
      assert.equal(theme.semanticTokenColors[role], palette.foreground, role);
    }
    for (const role of ['namespace', 'type', 'class', 'enum',
      'interface', 'struct', 'typeParameter']) {
      assert.equal(theme.semanticTokenColors[role], palette.type, role);
    }
  }
});

test('JSON property names use the base editor blue without changing global property semantics', () => {
  const jsonRule = opaque.tokenColors.find(rule => rule.name === 'JSON properties');
  assert.ok(jsonRule);
  assert.deepEqual(jsonRule.scope, [
    'support.type.property-name.json',
    'support.type.property-name.json.comments',
    'support.type.property-name.json.lines'
  ]);
  assert.equal(jsonRule.settings.foreground, palette.foreground);
  assert.equal(opaque.semanticTokenColors.property, palette.pale);
});

test('colors are valid and cursor / errors use palette pink', () => {
  assert.equal(opaque.colors['editorCursor.foreground'], palette.cursor);
  assert.equal(opaque.colors['editorError.foreground'], palette.cursor);
  for (const theme of [opaque, transparent]) {
    for (const [key, value] of Object.entries(theme.colors)) {
      assert.match(value, /^#[0-9a-f]{6}([0-9a-f]{2})?$/i, key);
    }
  }
});

test('all contributed theme files match generator', () => {
  for (const contribution of pkg.contributes.themes) {
    const theme = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '..', contribution.path), 'utf8')
    );
    assert.equal(theme.name, contribution.label);
    assert.deepEqual(
      theme,
      buildTheme(palette, contribution.label.endsWith('Transparent'),
        contribution.label.includes('One Dark') ? 'one-dark' : 'classic')
    );
  }
});

test('One Dark variants keep pale as foreground, blue caret, and One Dark syntax roles', () => {
  const normal = buildTheme(palette, false, 'one-dark');
  const translucent = buildTheme(palette, true, 'one-dark');
  assert.equal(normal.name, 'Noctis Blue One Dark');
  assert.equal(translucent.name, 'Noctis Blue One Dark Transparent');
  assert.equal(normal.colors['editor.background'], '#161C28');
  assert.equal(normal.colors['editor.foreground'], palette.pale);
  assert.equal(normal.colors['editorCursor.foreground'], palette.oneDark.function);
  assert.equal(translucent.colors['editorCursor.foreground'], palette.oneDark.function);
  assert.equal(normal.colors['terminalCursor.foreground'], palette.oneDark.function);
  assert.equal(normal.colors['editorBracketMatch.border'], palette.oneDark.function);
  assert.equal(normal.colors['editor.findMatchBorder'], palette.oneDark.function);
  assert.equal(normal.colors['editor.findMatchBackground'],
    withAlpha(palette.oneDark.function, '3D'));
  assert.equal(normal.colors['editor.findMatchHighlightBackground'],
    withAlpha(palette.oneDark.function, '3D'));
  assert.equal(normal.colors.focusBorder, palette.oneDark.function);
  assert.equal(normal.colors['terminal.ansiBlue'], palette.oneDark.function);
  assert.equal(normal.colors['terminal.ansiRed'], palette.cursor);
  assert.equal(normal.colors['editorError.foreground'], palette.cursor);
  assert.equal(normal.colors['sideBar.background'], palette.oneDark.sidebar);
  assert.equal(translucent.colors['editor.background'], '#161C2800');
  assert.equal(translucent.colors['panel.background'], palette.oneDark.panel + '00');
  assert.deepEqual(normal.tokenColors, translucent.tokenColors);
  assert.deepEqual(normal.semanticTokenColors, translucent.semanticTokenColors);
  for (const [name, expected] of [
    ['Strings', palette.green], ['Keywords', palette.typeBright],
    ['Functions', palette.oneDark.function], ['Constants', palette.orange],
    ['HTML tags', palette.cursor], ['Variables', palette.cursor]
  ]) {
    assert.equal(normal.tokenColors.find(rule => rule.name === name).settings.foreground, expected);
  }
  assert.equal(normal.semanticTokenColors.string, palette.green);
  assert.equal(normal.semanticTokenColors.keyword, palette.typeBright);
  assert.equal(normal.semanticTokenColors.variable, palette.cursor);
  assert.equal(normal.semanticTokenColors.parameter, palette.pale);
  assert.equal(normal.semanticTokenColors['property:json'], palette.cursor);
  assert.equal(normal.semanticTokenColors.class, palette.gold);
  assert.equal(normal.semanticTokenColors.property, palette.pale);
  for (const value of Object.values(normal.colors)) {
    assert.match(value, /^#[0-9a-f]{6}([0-9a-f]{2})?$/i);
  }
});
