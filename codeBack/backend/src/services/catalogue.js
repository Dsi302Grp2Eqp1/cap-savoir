const mongoose = require('mongoose');
const { Formation } = require('../models');
const fichiers = require('./fichiers');
const ErreurApi = require('../utils/erreur-api');

const LIMITE_MAX = 50;

// Le texte saisi est cherché tel quel : les caractères spéciaux des expressions
// régulières sont échappés (sinon "(a+)+$" pourrait bloquer la requête).
function echapperRegex(texte) {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function rechercher(requete) {
  const filtre = { statut: 'PUBLIEE' };

  if (requete.titre) {
    filtre.titre = { $regex: echapperRegex(String(requete.titre)), $options: 'i' };
  }

  if (requete.categorie) {
    filtre.categories = String(requete.categorie);
  }

  if (requete.prixMin || requete.prixMax) {
    filtre.prix = {};
    if (requete.prixMin) {
      filtre.prix.$gte = Number(requete.prixMin);
    }
    if (requete.prixMax) {
      filtre.prix.$lte = Number(requete.prixMax);
    }
  }

  const page = Math.max(1, Math.floor(Number(requete.page)) || 1);
  const limite = Math.min(LIMITE_MAX, Math.max(1, Math.floor(Number(requete.limit)) || 9));
  const debut = (page - 1) * limite;

  const formations = await Formation.find(filtre)
    .select('-chapitres')
    .sort({ _id: -1 })
    .skip(debut)
    .limit(limite);

  const total = await Formation.countDocuments(filtre);

  return {
    formations,
    page,
    limite,
    total,
    totalPages: Math.ceil(total / limite),
  };
}

async function listerCategories() {
  return Formation.distinct('categories', { statut: 'PUBLIEE' });
}

// Image de couverture d'une formation publiée : seule donnée de fichier rendue publique.
async function image(formationId) {
  if (!mongoose.isValidObjectId(formationId)) {
    throw new ErreurApi(404, 'Image introuvable.');
  }
  const formation = await Formation.findOne({ _id: formationId, statut: 'PUBLIEE' })
    .select('image formateur')
    .lean();
  if (!formation?.image?.url) {
    throw new ErreurApi(404, 'Image introuvable.');
  }
  return fichiers.retrouver(formation.formateur._id, formation.image.url, 'IMAGE');
}

module.exports = { rechercher, listerCategories, image };