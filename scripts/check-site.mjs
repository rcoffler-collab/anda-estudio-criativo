import assert from 'node:assert/strict';
import {readFile, readdir, access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const base='https://angaestudiocriativo.netlify.app';
const {projects}=JSON.parse(await readFile(path.join(root,'content/portfolio.json'),'utf8'));
const services=JSON.parse(await readFile(path.join(root,'content/services.json'),'utf8'));
const titles=new Set();
const descriptions=new Set();
const slugs=new Set();
const categories=new Set(['livros','revistas','informativos','relatorios','apresentacoes','identidade','grafico','digital','editorial']);
for(const p of projects){
  assert.match(p.slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert(!slugs.has(p.slug),'Identificador repetido: '+p.slug);slugs.add(p.slug);
  assert(p.title && p.description && p.image && p.alt,'Projeto incompleto: '+p.slug);
  assert(categories.has(p.category),'Categoria desconhecida: '+p.slug);
  assert(['mockup','pageflip','pdf'].includes(p.presentation),'Tipo de apresentação desconhecido: '+p.slug);
  if(['pdf','pageflip'].includes(p.presentation))assert(p.pdf?.endsWith('.pdf'),'PDF ausente: '+p.slug);
  assert(!/exemplo|substitua/i.test(p.title+' '+p.description),'Projeto de exemplo publicado');
  for(const asset of [p.image,p.pdf,...(p.gallery||[])].filter(Boolean)){
    assert(asset.startsWith('/assets/'),'Arquivo fora da pasta de imagens/publicações');
    await access(path.join(root,asset));
  }
  if(p.sourceUrl)assert(new URL(p.sourceUrl).protocol==='https:');
}
const files=(await readdir(root)).filter(file=>file.endsWith('.html')&&file!=='google5d6deb66bebef778.html');
for(const file of files){
  const html=await readFile(path.join(root,file),'utf8');
  const title=html.match(/<title>(.*?)<\/title>/)?.[1];
  const description=html.match(/name="description" content="([^"]+)"/)?.[1];
  assert(title && !titles.has(title),'Título ausente ou repetido em '+file);titles.add(title);
  assert(description && !descriptions.has(description),'Descrição ausente ou repetida em '+file);descriptions.add(description);
  assert.equal((html.match(/<h1\b/g)||[]).length,1,'H1 em '+file);
  assert(html.includes('id="conteudo"'),'Destino do atalho em '+file);
  assert(html.includes('rel="canonical" href="'+base),'URL canônico em '+file);
  for(const match of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs))JSON.parse(match[1]);
  for(const match of html.matchAll(/(?:href|src)="(\/[^"?#]*)(?:[?#][^"]*)?"/g)){
    const route=match[1];
    let target=route==='/'?'index.html':route.slice(1);
    if(!path.extname(target))target+='.html';
    await access(path.join(root,target)).catch(()=>assert.fail('Link interno quebrado em '+file+': '+route));
  }
}
const portfolio=await readFile(path.join(root,'portfolio.html'),'utf8');
assert.equal((portfolio.match(/<article class="project /g)||[]).length,projects.length,'Galeria deve estar em HTML, sem depender de JavaScript');
for(const p of projects)assert(portfolio.includes('id="projeto-'+p.slug+'"'));
for(const category of new Set(projects.map(p=>p.category)))assert(portfolio.includes('data-filter="'+category+'"'),'Categoria sem filtro: '+category);
for(const p of projects.filter(p=>p.presentation==='pdf')){
  const card=portfolio.split('id="projeto-'+p.slug+'"')[1]?.split('</article>')[0];
  assert(card.includes('href="'+p.pdf+'"'),'PDF sem link: '+p.slug);
  assert(!card.includes('data-open-flip'),'PDF direto não deve carregar PageFlip: '+p.slug);
}
const sitemap=await readFile(path.join(root,'sitemap.xml'),'utf8');
const locations=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.equal(new Set(locations).size,locations.length);
assert.equal(locations.length,5+services.length);
for(const location of locations){
  const route=new URL(location).pathname;
  const html=await readFile(path.join(root,route==='/'?'index.html':route.slice(1)+'.html'),'utf8');
  assert(html.includes('rel="canonical" href="'+location+'"'),'Canonical diferente do sitemap: '+location);
  assert(!html.includes('content="noindex'));
}
const contact=await readFile(path.join(root,'contato.html'),'utf8');
assert(contact.includes('data-netlify="true"')&&contact.includes('name="form-name" value="contato-anga"'));
assert((await readFile(path.join(root,'admin/config.yml'),'utf8')).includes('file: "content/portfolio.json"'));
assert((await readFile(path.join(root,'netlify.toml'),'utf8')).includes('command = "node scripts/build-site.mjs"'));
console.log(`Verificados: ${locations.length} URLs no sitemap, ${projects.length} projetos, metadados, dados estruturados, arquivos e links internos.`);

