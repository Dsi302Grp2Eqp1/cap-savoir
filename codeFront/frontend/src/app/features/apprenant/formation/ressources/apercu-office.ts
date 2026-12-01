import { unzipSync, strFromU8 } from 'fflate';

export interface PageDocument {
  titre: string;
  paragraphes: string[];
}

function lireXml(texte: string): Document {
  if (/<!DOCTYPE|<!ENTITY/i.test(texte))
    throw new Error('Le document contient une déclaration XML non prise en charge.');
  const document = new DOMParser().parseFromString(texte, 'application/xml');
  if (document.getElementsByTagName('parsererror').length)
    throw new Error('Le document XML est invalide.');
  return document;
}

function paragraphes(element: Document | Element, espace: string): string[] {
  return Array.from(element.getElementsByTagNameNS(espace, '*'))
    .filter((noeud) => ['p', 'h'].includes(noeud.localName))
    .map((noeud) => noeud.textContent?.trim() || '')
    .filter(Boolean);
}

function lireRtf(octets: Uint8Array): PageDocument[] {
  let texte = new TextDecoder('windows-1252').decode(octets);
  texte = texte
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\s*\}/g, '')
    .replace(/\\u(-?\d+)\??/g, (_, code) => String.fromCharCode((Number(code) + 65536) % 65536))
    .replace(/\\'([a-f0-9]{2})/gi, (_, code) =>
      new TextDecoder('windows-1252').decode(Uint8Array.of(parseInt(code, 16))),
    )
    .replace(/\\(?:par|line)\b\s?/g, '\n')
    .replace(/\\tab\b\s?/g, '\t')
    .replace(/\\[a-z]+-?\d*\s?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\\([\\{}])/g, '$1');
  return [
    {
      titre: 'Document',
      paragraphes: texte
        .split(/\r?\n/)
        .map((ligne) => ligne.trim())
        .filter(Boolean),
    },
  ];
}

// Aperçu textuel uniquement : aucun HTML issu du document n'est exécuté, aucun
// fichier n'est envoyé à un lecteur tiers. La mise en page reste dans l'original.
export function creerApercu(octets: Uint8Array, nom: string): PageDocument[] {
  let pages: PageDocument[];
  if (nom.toLowerCase().endsWith('.rtf')) {
    if (octets.length > 1024 * 1024)
      throw new Error('Ce RTF est trop volumineux pour l’aperçu. Téléchargez l’original.');
    pages = lireRtf(octets);
  } else {
    let taille = 0;
    let nombre = 0;
    const fichiers = unzipSync(octets, {
      filter: (fichier) => {
        const utile =
          /^(word\/document\.xml|content\.xml|ppt\/slides\/slide\d+\.xml|ppt\/presentation\.xml|ppt\/_rels\/presentation\.xml\.rels)$/.test(
            fichier.name,
          );
        if (!utile) return false;
        taille += fichier.originalSize;
        nombre++;
        if (taille > 10 * 1024 * 1024 || nombre > 203)
          throw new Error('Document trop complexe pour l’aperçu. Téléchargez l’original.');
        return true;
      },
    });
    const xml = (cle: string) => lireXml(strFromU8(fichiers[cle]));
    if (fichiers['word/document.xml']) {
      pages = [
        {
          titre: 'Document',
          paragraphes: paragraphes(
            xml('word/document.xml'),
            'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
          ),
        },
      ];
    } else if (fichiers['content.xml']) {
      const contenu = xml('content.xml');
      const diapositives = Array.from(
        contenu.getElementsByTagNameNS('urn:oasis:names:tc:opendocument:xmlns:drawing:1.0', 'page'),
      );
      const elements = diapositives.length ? diapositives : [contenu];
      pages = elements.map((page, index) => ({
        titre: diapositives.length ? `Diapositive ${index + 1}` : 'Document',
        paragraphes: paragraphes(page, 'urn:oasis:names:tc:opendocument:xmlns:text:1.0'),
      }));
    } else {
      let cles = Object.keys(fichiers)
        .filter((cle) => /^ppt\/slides\/slide\d+\.xml$/.test(cle))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      if (fichiers['ppt/presentation.xml'] && fichiers['ppt/_rels/presentation.xml.rels']) {
        const relations = new Map(
          Array.from(
            xml('ppt/_rels/presentation.xml.rels').getElementsByTagName('Relationship'),
          ).map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]),
        );
        const ordre = Array.from(
          xml('ppt/presentation.xml').getElementsByTagNameNS(
            'http://schemas.openxmlformats.org/presentationml/2006/main',
            'sldId',
          ),
        )
          .map((s) =>
            relations.get(
              s.getAttributeNS(
                'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
                'id',
              ),
            ),
          )
          .filter((cible): cible is string => !!cible && /^slides\/slide\d+\.xml$/.test(cible))
          .map((cible) => `ppt/${cible}`);
        if (ordre.length && ordre.every((cle) => fichiers[cle])) cles = ordre;
      }
      pages = cles.map((cle, index) => ({
        titre: `Diapositive ${index + 1}`,
        paragraphes: paragraphes(xml(cle), 'http://schemas.openxmlformats.org/drawingml/2006/main'),
      }));
    }
  }
  if (!pages.length)
    throw new Error('Aperçu indisponible pour ce document. Téléchargez l’original.');
  if (pages.reduce((total, page) => total + page.paragraphes.join('').length, 0) > 200000)
    throw new Error('Trop de texte pour l’aperçu. Téléchargez l’original.');
  return pages;
}
