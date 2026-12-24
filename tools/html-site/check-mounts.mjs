import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'parse5';

const [generated] = process.argv.slice(2);
const main = 'fe208cf6f21fb5ac01711875e69ef0823a0ae14e';
const paper = 'docs/paper/janus-foundational-paper-v1.0.2-es-419.pdf';
const paperUrl = `https://github.com/Janus-Governance/janus-governance-core/blob/${main}/${paper}`;
const doiLinks = [
  'https://doi.org/10.5281/zenodo.23460644',
  'https://doi.org/10.5281/zenodo.23459840',
  'https://doi.org/10.5281/zenodo.23459866'
];
const protectedPaths = [
  'docs/paper', 'docs/janus-latex-paper-protocol.md', 'CITATION.cff',
  'archive', 'core/lite/JANUS_CORE_LITE_v0.1.md', 'LICENSE', 'robots.txt', 'sitemap.xml'
];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const content = file => readFileSync(file, 'utf8');
const manifest = JSON.parse(content('site/source-manifest.json'));
const configuration = JSON.parse(content('tools/html-site/generation-contract.json'));

const stableCut = '31ebbf473550fa9dbd65f03e38add5662cb5d8a2';
const approvedCandidate = 'cb42dbfb6bf5d859ee9bcf1fe7488c2fdaee648a';
const integrationParent = '0e7029623ab5cd64bfc106ba0302f7513c66dccb';
assert.equal(git('rev-parse', '--is-shallow-repository'), 'false', 'mount checks require full history');
git('merge-base', '--is-ancestor', stableCut, 'HEAD');
assert.equal(git('rev-parse', `${stableCut}^`), approvedCandidate);
assert.equal(git('rev-parse', `${stableCut}^^`), integrationParent);
assert.equal(git('rev-parse', `${stableCut}^^^`), main);
for (const target of protectedPaths) {
  assert.equal(git('rev-parse', `HEAD:${target}`), git('rev-parse', `${main}:${target}`), target);
}
const readmePapers = markdown => {
  const match = markdown.match(/^## Papers\n([\s\S]*?)(?=\n## |\n---|$)/mu);
  assert.ok(match, 'README must contain the Papers section');
  return match[1].trim();
};
assert.equal(readmePapers(content('README.md')), readmePapers(git('show', `${main}:README.md`)));

function elements(node) {
  return [node, ...(node.childNodes ?? []).flatMap(elements)];
}

const snapshot = new Map();
const localRoutes = new Set();
for (const entry of manifest.outputs) {
  const page = elements(parse(content(path.join(generated, entry.output))));
  const attrs = node => Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
  const ids = new Set(page.map(node => attrs(node).id).filter(Boolean));
  const links = page.flatMap(node => {
    const attributes = attrs(node);
    if (node.tagName === 'a' || (node.tagName === 'link' && attributes.rel === 'canonical')) {
      assert.ok(attributes.href, `${entry.output}: missing href`);
      return [attributes.href];
    }
    if (node.tagName === 'meta' && attributes['http-equiv'] === 'refresh') {
      assert.match(attributes.content, /^0;url=.+$/u);
      return [attributes.content.slice('0;url='.length)];
    }
    return [];
  });
  snapshot.set(entry.route, { ids, links });
  localRoutes.add(entry.route);
  localRoutes.add(`/${entry.output}`);
}
for (const source of configuration.repository_source_targets) localRoutes.add(`/${source}`);
for (const href of [...doiLinks, paperUrl]) assert.ok(snapshot.get('/').links.includes(href), href);

const prefixes = ['/', '/janus-governance-core/'];
const counts = {};
for (const prefix of prefixes) {
  let checkedLinks = 0;
  for (const [route, { links }] of snapshot) {
    const from = new URL(prefix + route.slice(1), 'https://preview.invalid');
    for (const href of links) {
      if (/^(?:https:|mailto:)/u.test(href)) continue;
      assert.match(href, /^(?:\.\.?\/|#)/u, `${route}: ${href}`);
      const to = new URL(href, from);
      assert.equal(to.origin, from.origin);
      assert.ok(to.pathname.startsWith(prefix), `${href} escapes ${prefix}`);
      const target = `/${decodeURIComponent(to.pathname.slice(prefix.length))}`;
      assert.ok(localRoutes.has(target), `${from.href} -> ${to.href}`);
      if (to.hash) assert.ok(snapshot.get(target)?.ids.has(decodeURIComponent(to.hash.slice(1))), to.href);
      checkedLinks += 1;
    }
  }
  counts[prefix] = checkedLinks;
}
assert.equal(counts[prefixes[0]], counts[prefixes[1]]);
console.log(JSON.stringify({ result: 'PASS', mount_paths: counts, pages: manifest.outputs.length,
  protected_main_paths: protectedPaths, homepage_doi_links: doiLinks, homepage_pdf: paperUrl }, null, 2));
