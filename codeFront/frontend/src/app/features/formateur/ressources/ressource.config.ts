import { TypeRessource } from './models/ressource.model';
export const TYPES_RESSOURCES: TypeRessource[] = [
  'VIDEO',
  'PDF',
  'DOCUMENT',
  'TEXTE',
  'IMAGE',
  'PRESENTATION',
];
export const LIBELLES_RESSOURCES: Record<TypeRessource, string> = {
  VIDEO: 'Vidéo',
  PDF: 'PDF',
  DOCUMENT: 'Document',
  TEXTE: 'Texte',
  IMAGE: 'Image',
  PRESENTATION: 'Présentation',
};
export const FORMATS_RESSOURCES: Record<TypeRessource, string> = {
  VIDEO: '.mp4,.webm,.mov',
  PDF: '.pdf',
  DOCUMENT: '.docx,.odt,.rtf',
  TEXTE: '.txt',
  IMAGE: '.jpg,.jpeg,.png,.webp,.gif',
  PRESENTATION: '.pptx,.odp',
};

export const MIME_RESSOURCES: Record<TypeRessource, string[]> = {
  VIDEO: ['video/mp4', 'video/webm', 'video/quicktime'],
  PDF: ['application/pdf'],
  DOCUMENT: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.oasis.opendocument.text',
    'application/rtf',
    'text/rtf',
    'application/x-rtf',
  ],
  TEXTE: ['text/plain'],
  IMAGE: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  PRESENTATION: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.oasis.opendocument.presentation',
  ],
};

export const ACCEPT_RESSOURCES = Object.fromEntries(
  TYPES_RESSOURCES.map((type) => [
    type,
    [FORMATS_RESSOURCES[type], ...MIME_RESSOURCES[type]].join(','),
  ]),
) as Record<TypeRessource, string>;

// Contrôle rapide pour le formulaire ; le serveur vérifie toujours le contenu
// réel. Certains navigateurs ne fournissent aucun MIME : on garde l'extension.
export function erreurFichier(fichier: File, type: TypeRessource): string | null {
  if (fichier.size === 0 || fichier.size > 50 * 1024 * 1024) {
    return 'Choisissez un fichier non vide de 50 Mo maximum.';
  }
  const extension = fichier.name.slice(fichier.name.lastIndexOf('.')).toLowerCase();
  const mime = fichier.type.toLowerCase();
  if (
    !FORMATS_RESSOURCES[type].split(',').includes(extension) ||
    (mime && mime !== 'application/octet-stream' && !MIME_RESSOURCES[type].includes(mime))
  ) {
    return `Format incompatible avec ${LIBELLES_RESSOURCES[type]} (${FORMATS_RESSOURCES[type]}).`;
  }
  return null;
}
