import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {welcomeGreetings,featuredGreetings,additionalGreetings} from '../lib/welcome-greetings.mjs';

test('featured native-script greetings prioritise common Indian languages and English', () => {
  assert.deepEqual(featuredGreetings.map(g=>g.lang), ['en','ta','hi','ml','te','kn']);
  assert.equal(featuredGreetings[1].text,'வணக்கம்');
  assert.equal(featuredGreetings[2].text,'नमस्ते');
});
test('greetings have unique valid language tags and no missing display labels', () => {
  assert.equal(welcomeGreetings.length,40);
  assert.equal(new Set(welcomeGreetings.map(g=>g.lang)).size,welcomeGreetings.length);
  assert.deepEqual([...featuredGreetings,...additionalGreetings],welcomeGreetings);
  for(const g of welcomeGreetings) {
    assert.ok(g.name.trim() && g.text.trim());
    assert.doesNotThrow(()=>Intl.getCanonicalLocales(g.lang));
  }
});
test('welcome is placed outside the scrollable chat just before the existing composer', () => {
  const page=readFileSync('app/page.tsx','utf8');
  assert.match(page, /<LanguageWelcome\/>\s*<form onSubmit=/);
  assert.match(page, /aria-describedby="mio-language-help" dir="auto"/);
  assert.match(page, /placeholder="Describe your dream trip in your own language/);
});
test('native-script text has language and direction markup without selecting a language or injecting messages', () => {
  const ui=readFileSync('app/components/LanguageWelcome.tsx','utf8');
  assert.match(ui, /Chat with Mio in your preferred language/);
  assert.match(ui, /<bdi lang=\{g.lang\} dir="auto">\{g.text\}<\/bdi>/);
  assert.match(ui, /<details className="mio-language-more">/);
  assert.doesNotMatch(ui, /setInterval|setTimeout|onClick|fetch\(|setMessage/);
});
test('welcome region cannot squeeze chat and extra greetings are bounded', () => {
  const css=readFileSync('app/editorial-escape.css','utf8');
  assert.match(css, /conversation>\.mio-language-welcome\s*\{\s*flex:0 0 auto/);
  assert.match(css, /\.mio-language-more ul\s*\{[^}]*max-height:165px;\s*overflow:auto/);
});
