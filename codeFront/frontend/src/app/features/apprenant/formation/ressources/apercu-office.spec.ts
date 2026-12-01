import { zipSync, strToU8 } from 'fflate';
import { creerApercu } from './apercu-office';

const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const dessin = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const texteOdf = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0';
function archive(fichiers: Record<string, string>) {
  return zipSync(
    Object.fromEntries(Object.entries(fichiers).map(([nom, texte]) => [nom, strToU8(texte)])),
  );
}

describe('US21 : aperçus textuels privés des documents et présentations', () => {
  it('lit le texte DOCX en gardant les paragraphes et les caractères accentués', () => {
    const fichier = archive({
      'word/document.xml': `<w:document xmlns:w="${word}"><w:body><w:p><w:r><w:t>Été &amp; cours</w:t></w:r></w:p><w:p><w:r><w:t>Suite</w:t></w:r></w:p></w:body></w:document>`,
    });
    expect(creerApercu(fichier, 'cours.docx')[0].paragraphes).toEqual(['Été & cours', 'Suite']);
  });
  it('lit les diapositives PPTX dans l’ordre du document', () => {
    const fichier = archive({
      'ppt/slides/slide1.xml': `<a:p xmlns:a="${dessin}"><a:r><a:t>Deuxième</a:t></a:r></a:p>`,
      'ppt/slides/slide2.xml': `<a:p xmlns:a="${dessin}"><a:r><a:t>Première</a:t></a:r></a:p>`,
      'ppt/presentation.xml':
        '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId r:id="rId2"/><p:sldId r:id="rId1"/></p:sldIdLst></p:presentation>',
      'ppt/_rels/presentation.xml.rels':
        '<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/><Relationship Id="rId2" Target="slides/slide2.xml"/></Relationships>',
    });
    expect(creerApercu(fichier, 'cours.pptx').map((page) => page.paragraphes[0])).toEqual([
      'Première',
      'Deuxième',
    ]);
  });
  it('lit les paragraphes ODT et les pages ODP', () => {
    const fichier = archive({
      'content.xml': `<document xmlns:text="${texteOdf}"><text:h>Titre</text:h><text:p>Contenu</text:p></document>`,
    });
    expect(creerApercu(fichier, 'cours.odt')[0].paragraphes).toEqual(['Titre', 'Contenu']);
    const presentation = archive({
      'content.xml': `<document xmlns:text="${texteOdf}" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"><draw:page><text:p>Première page</text:p></draw:page><draw:page><text:p>Deuxième page</text:p></draw:page></document>`,
    });
    expect(creerApercu(presentation, 'cours.odp').map((page) => page.paragraphes[0])).toEqual([
      'Première page',
      'Deuxième page',
    ]);
  });
  it('produit un aperçu RTF simple avec retours à la ligne et Unicode', () => {
    const fichier = strToU8('{\\rtf1\\ansi Bonjour\\par A bient\\u244?t}');
    expect(creerApercu(fichier, 'cours.rtf')[0].paragraphes).toEqual(['Bonjour', 'A bientôt']);
  });
  it('refuse le XML invalide, les entités et les aperçus trop volumineux', () => {
    for (const xml of ['<document>', '<!DOCTYPE doc [<!ENTITY x "texte">]><doc/>']) {
      expect(() => creerApercu(archive({ 'word/document.xml': xml }), 'cours.docx')).toThrow();
    }
    const tropLong = `<w:document xmlns:w="${word}"><w:p><w:r><w:t>${'a'.repeat(200001)}</w:t></w:r></w:p></w:document>`;
    expect(() => creerApercu(archive({ 'word/document.xml': tropLong }), 'cours.docx')).toThrow(
      'Trop de texte',
    );
    const pages = Object.fromEntries(
      Array.from({ length: 204 }, (_, index) => [`ppt/slides/slide${index + 1}.xml`, '<slide/>']),
    );
    expect(() => creerApercu(archive(pages), 'cours.pptx')).toThrow('trop complexe');
  });
});
